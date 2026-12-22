import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parts, referencePages, site } from './chapters.mjs';
import { renderFlowDiagram } from './flow.mjs';
import { MAP_HEIGHT, MAP_WIDTH, durinDoor, hobbitDoor, mapStops, renderMapArt, statusRoad } from './home.mjs';

const sourceDir = fileURLToPath(new URL('.', import.meta.url));
const fontsDir = join(sourceDir, '..', 'assets', 'fonts');

const IMAGE_TYPES = { '.gif': 'image/gif', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

const escapeHtml = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export const numberedChapters = () =>
  parts.flatMap((part, partIndex) => part.chapters.map((chapter) => ({ ...chapter, partNumber: partIndex + 1 })))
    .map((chapter, index) => ({ ...chapter, number: index + 1 }));

const inlineImages = async (html) => {
  const names = [...new Set([...html.matchAll(/src="images\/([^"]+)"/g)].map(([, name]) => name))];
  const dataUris = await Promise.all(
    names.map(async (name) => {
      const type = IMAGE_TYPES[extname(name)];
      if (!type) throw new Error(`Unknown image type: images/${name}`);
      const bytes = await readFile(join(sourceDir, 'images', name));
      return [name, `data:${type};base64,${bytes.toString('base64')}`];
    }),
  );
  return dataUris.reduce((page, [name, uri]) => page.replaceAll(`src="images/${name}"`, `src="${uri}"`), html);
};

const COLOR_SCHEME_SCRIPT = `try{document.querySelector('meta[name="color-scheme"]').content=localStorage.getItem('color-scheme')??'dark'}catch{}`;

const colorSchemeToggle = `<button type="button" class="color-scheme-toggle">
      <span class="to-light"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg><span class="visually-hidden">Switch to light mode</span></span>
      <span class="to-dark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg><span class="visually-hidden">Switch to dark mode</span></span>
    </button>`;

const pageTitle = (title) => (title === site.title ? site.title : `${title} · ${site.title}`);

const layout = ({ title, current, body, scripts = [] }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<script>${COLOR_SCHEME_SCRIPT}</script>
<meta name="theme-color" content="#1F1812">
<title>${escapeHtml(pageTitle(title))}</title>
<style>body{visibility:hidden}</style>
<link rel="stylesheet" href="style.css">
<script src="site.js" defer></script>
${scripts.map((script) => `<script src="${script}" defer></script>\n`).join('')}</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <a class="home" href="index.html"${current === 'index' ? ' aria-current="page"' : ''}>${escapeHtml(site.title)}</a>
  <nav aria-label="Reference">
${referencePages.map((page) => `    <a href="${page.slug}.html"${current === page.slug ? ' aria-current="page"' : ''}>${escapeHtml(page.title)}</a>`).join('\n')}
  </nav>
  ${colorSchemeToggle}
</header>
${body}
<footer class="site-footer">
  <p>Fonts: <a href="https://fonts.google.com/specimen/Cinzel">Cinzel</a> by Natanael Gama, and <a href="https://fonts.google.com/specimen/EB+Garamond">EB Garamond</a> by Georg Duffner and Octavio Pardo, under the SIL Open Font License 1.1.</p>
  <p>Built from <code>gh-pages/</code> in <a href="${site.repository}">kiss-my-code/lotr-lore-poc</a>.</p>
</footer>
</body>
</html>
`;

const BOARD = [
  { status: 'To Do', who: 'Assigned Engineer', kind: 'person' },
  { status: 'Peer review', who: 'Coach', kind: 'agent' },
  { status: 'Building', who: 'Build lead', kind: 'agent' },
  { status: 'Merged', who: 'Releaser', kind: 'agent' },
  { status: 'On Production', who: 'Releaser', kind: 'agent' },
  { status: 'Done', who: 'Dispatcher', kind: 'dispatcher' },
];

const heroStatusRoad = () => {
  const { viewBox, line } = statusRoad(BOARD.length);
  return `<div class="status-road" aria-hidden="true">
  <svg class="status-line" viewBox="${viewBox}" preserveAspectRatio="none" focusable="false"><path d="${line}"/></svg>
${BOARD.map(({ status, who, kind }, index) => `  <div class="waypoint ${index % 2 === 0 ? 'above' : 'below'}${index === 0 ? ' start' : ''}" style="--c: ${index}"><span class="dot"></span><span class="waypoint-text"><span class="waypoint-status">${status}</span><span class="who ${kind}">${who}</span></span></div>`).join('\n')}
  <i class="status-ring"></i>
</div>`;
};

const MAP_EDGE = 12;

const percentOf = (value, total) => Math.round((value / total) * 10000) / 100;

const edgeOf = (left) => {
  if (left < MAP_EDGE) return ' data-edge="start"';
  if (left > 100 - MAP_EDGE) return ' data-edge="end"';
  return '';
};

const stop = (chapter) => {
  const featured = chapter.layout === 'flow';
  const left = percentOf(chapter.place.x, MAP_WIDTH);
  const top = percentOf(chapter.place.y, MAP_HEIGHT);
  const preview = featured
    ? '<span class="mini-road" aria-hidden="true"><b></b></span>'
    : '';
  return `    <li class="stop${featured ? ' featured' : ''}${chapter.place.above ? ' above' : ''}" style="--x: ${left}%; --y: ${top}%; --n: ${chapter.number - 1}"${edgeOf(left)}><a href="${chapter.slug}.html"><span class="medallion">${chapter.number}</span><span class="title">${escapeHtml(chapter.title)}</span><span class="lore"><span class="promise">${escapeHtml(chapter.promise)}</span><span class="progress" data-progress="${chapter.slug}" hidden></span></span>${preview}</a></li>`;
};

const door = ({ href, art, audience, title, promise }) =>
  `  <a class="door" href="${href}">${art}<span class="door-text"><span class="audience">${escapeHtml(audience)}</span><span class="title">${escapeHtml(title)}</span><span class="promise">${escapeHtml(promise)}</span></span></a>`;

const middleX = (stops) => (stops[0].place.x + stops.at(-1).place.x) / 2;

const homePage = (chapters) => {
  const places = mapStops(chapters.length);
  const stopsByPart = Map.groupBy(chapters.map((chapter, index) => ({ ...chapter, place: places[index] })), (chapter) => chapter.partNumber);
  const partStops = parts.map((_, index) => stopsByPart.get(index + 1));
  const partSections = parts.map((part, index) => {
    const partNumber = index + 1;
    return `<section class="part" aria-labelledby="part-${partNumber}">
  <h2 id="part-${partNumber}" style="--x: ${percentOf(middleX(partStops[index]), MAP_WIDTH)}%"><span class="part-number">Part ${partNumber}</span> ${escapeHtml(part.title)}</h2>
  <ol class="road">
${partStops[index].map(stop).join('\n')}
  </ol>
</section>`;
  });
  const notes = parts.flatMap((part, index) => (part.note ? [`<p class="note">Part ${index + 1}: ${escapeHtml(part.note)}</p>`] : []));
  const referenceCards = referencePages
    .map((page) => `    <li><a href="${page.slug}.html"><span class="title">${escapeHtml(page.title)}</span><span class="promise">${escapeHtml(page.description)}</span></a></li>`)
    .join('\n');
  const journey = chapters.find((chapter) => chapter.layout === 'flow');
  const setUp = partStops[1];
  const doors = [
    { href: `${journey.slug}.html`, art: hobbitDoor, audience: 'For everyone', title: 'Watch the journey', promise: 'One real ticket, from its plan to every user' },
    { href: `${setUp[0].slug}.html`, art: durinDoor, audience: 'For developers', title: 'Build your own', promise: `${setUp.length} chapters, mostly in your browser` },
  ];
  return layout({
    title: site.title,
    current: 'index',
    body: `<main id="main" class="home-page">
<header class="hero">
  <p class="eyebrow">${escapeHtml(site.eyebrow)}</p>
  <h1>${escapeHtml(site.title)}</h1>
  <p class="tagline">${escapeHtml(site.tagline)}</p>
${heroStatusRoad()}
  <nav class="doors" aria-label="Start here">
${doors.map(door).join('\n')}
  </nav>
</header>
<div class="map">
${renderMapArt({ stops: places })}
${partSections.join('\n')}
</div>
${notes.join('\n')}
<section class="reference" aria-labelledby="reference">
  <h2 id="reference">Reference</h2>
  <ul class="reference-list">
${referenceCards}
  </ul>
</section>
</main>`,
  });
};

const pagerLink = (chapter, direction) =>
  chapter
    ? `<a class="${direction}" href="${chapter.slug}.html">${direction === 'next' ? '<span class="seal" aria-hidden="true"></span>' : ''}<span class="text"><span class="label">${direction === 'previous' ? 'Previous' : 'Next'}</span><span class="title">${chapter.number}. ${escapeHtml(chapter.title)}</span></span></a>`
    : '';

const chapterHead = (chapter) => {
  const part = parts[chapter.partNumber - 1];
  return `<header class="chapter-head">
  <p class="eyebrow">Part ${chapter.partNumber}: ${escapeHtml(part.title)}</p>
  <p class="chapter-number" aria-hidden="true">${chapter.number}</p>
  <h1><span class="visually-hidden">Chapter ${chapter.number}: </span>${escapeHtml(chapter.title)}</h1>
  <p class="promise">${escapeHtml(chapter.promise)}</p>
</header>`;
};

const pager = (previous, next) => `<nav class="pager" aria-label="Chapters">
${[pagerLink(previous, 'previous'), pagerLink(next, 'next')].filter(Boolean).map((link) => `  ${link}`).join('\n')}
</nav>`;

const flowPage = (chapter, fragment) =>
  layout({
    title: chapter.title,
    current: chapter.slug,
    scripts: ['flow.js'],
    body: `<main id="main" class="chapter flow-page">
${chapterHead(chapter)}
<div class="swimlane-scroll">
${renderFlowDiagram()}
</div>
<p class="visually-hidden step-status" aria-live="polite"></p>
<p class="side-roads">When things go wrong <a href="#stuck">A stuck ticket</a> <a href="#rollback">Rollback paths</a></p>
<section class="beats" aria-label="Step details">
${fragment.trim()}
</section>
</main>`,
  });

const chapterPage = (chapter, previous, next, fragment) => {
  if (chapter.layout === 'flow') return flowPage(chapter, fragment);
  return layout({
    title: chapter.title,
    current: chapter.slug,
    body: `<main id="main" class="chapter" data-chapter="${chapter.slug}">
<div class="chapter-road" aria-hidden="true"></div>
${chapterHead(chapter)}
${fragment.trim()}
${pager(previous, next)}
</main>`,
  });
};

const referencePage = (page, fragment) =>
  layout({ title: page.title, current: page.slug, body: `<main id="main" class="reference-page">\n${fragment.trim()}\n</main>` });

const readFragment = (folder, slug) => readFile(join(sourceDir, folder, `${slug}.html`), 'utf8');

export const renderSite = async () => {
  const chapters = numberedChapters();
  const chapterPages = await Promise.all(
    chapters.map(async (chapter, index) => [
      `${chapter.slug}.html`,
      chapterPage(chapter, chapters[index - 1], chapters[index + 1], await readFragment('chapters', chapter.slug)),
    ]),
  );
  const references = await Promise.all(
    referencePages.map(async (page) => [`${page.slug}.html`, referencePage(page, await readFragment('reference', page.slug))]),
  );
  const pages = [['index.html', homePage(chapters)], ...chapterPages, ...references];
  return new Map(await Promise.all(pages.map(async ([name, html]) => [name, await inlineImages(html)])));
};

export const buildSite = async (outDir) => {
  const pages = await renderSite();
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  await Promise.all([
    ...[...pages].map(([name, html]) => writeFile(join(outDir, name), html)),
    cp(join(sourceDir, 'style.css'), join(outDir, 'style.css')),
    cp(join(sourceDir, 'site.js'), join(outDir, 'site.js')),
    cp(join(sourceDir, 'flow.js'), join(outDir, 'flow.js')),
    cp(fontsDir, join(outDir, 'fonts'), { recursive: true }),
  ]);
  return pages;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2];
  if (!outDir) throw new Error('Usage: node gh-pages/build.mjs <output folder>');
  await buildSite(outDir);
}
