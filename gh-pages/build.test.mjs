import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildSite, numberedChapters } from './build.mjs';
import { flowCards, flowEdges, flowVignetteIds } from './flow.mjs';

const chaptersDir = fileURLToPath(new URL('chapters', import.meta.url));

const hrefsOf = (html) => [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => href);
const idsOf = (html) => [...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
const isExternal = (href) => /^(https?:|mailto:)/.test(href);

const MESSAGE_LINE = /^\s*\w+\s*-{1,2}>>[+-]?\s*\w+\s*:/;

describe('the docs site', () => {
  let outDir;
  let pages;

  before(async () => {
    outDir = await mkdtemp(join(tmpdir(), 'gh-pages-'));
    pages = await buildSite(outDir);
  });

  test('every chapter in the list has a fragment, and every fragment is in the list', async () => {
    const fragments = (await readdir(chaptersDir)).filter((name) => name.endsWith('.html')).map((name) => name.slice(0, -5));
    const listed = numberedChapters().map((chapter) => chapter.slug);

    assert.deepEqual([...fragments].sort(), [...listed].sort());
  });

  test('every internal link points to a file, and to an id that exists on that page', async () => {
    const files = new Set(await readdir(outDir));
    const idsByPage = new Map([...pages].map(([name, html]) => [name, new Set(idsOf(html))]));
    const broken = [...pages].flatMap(([name, html]) =>
      hrefsOf(html)
        .filter((href) => !isExternal(href))
        .filter((href) => {
          const [file, anchor] = href.split('#');
          const target = file === '' ? name : file;
          if (anchor === undefined) return !files.has(target);
          return !idsByPage.has(target) || !idsByPage.get(target).has(anchor);
        })
        .map((href) => `${name} -> ${href}`),
    );

    assert.deepEqual(broken, []);
  });

  test('no page repeats an id', () => {
    const repeated = [...pages].flatMap(([name, html]) =>
      idsOf(html)
        .filter((id, index, ids) => ids.indexOf(id) !== index)
        .map((id) => `${name}#${id}`),
    );

    assert.deepEqual(repeated, []);
  });

  test('every page hides its body until the stylesheet shows it', async () => {
    const css = await readFile(join(outDir, 'style.css'), 'utf8');
    const notHidden = [...pages].filter(([, html]) => !html.includes('<style>body{visibility:hidden}</style>')).map(([name]) => name);

    assert.deepEqual(notHidden, []);
    assert.match(css, /^body \{[^}]*visibility: visible;/m);
  });

  test('Previous and Next chain every chapter from the first to the last, and the journey page has none', () => {
    const chapters = numberedChapters();

    chapters.forEach((chapter, index) => {
      const html = pages.get(`${chapter.slug}.html`);
      const previous = chapter.layout === 'flow' ? undefined : chapters[index - 1];
      const next = chapter.layout === 'flow' ? undefined : chapters[index + 1];

      assert.equal(html.includes('class="previous"'), previous !== undefined, `${chapter.slug} previous`);
      assert.equal(html.includes('class="next"'), next !== undefined, `${chapter.slug} next`);
      if (previous) assert.match(html, new RegExp(`class="previous" href="${previous.slug}\\.html"`));
      if (next) assert.match(html, new RegExp(`class="next" href="${next.slug}\\.html"`));
    });
  });

  test('every clickable Mermaid diagram has one detail per step', () => {
    const mismatches = [...pages].flatMap(([name, html]) =>
      [...html.matchAll(/data-diagram="(\w+)"><pre class="mermaid">([\s\S]*?)<\/pre>/g)]
        .map(([, key, source]) => ({
          key,
          steps: source.split('\n').filter((line) => MESSAGE_LINE.test(line)).length,
          details: [...html.matchAll(new RegExp(`<template data-diagram="${key}"`, 'g'))].length,
        }))
        .filter(({ steps, details }) => steps !== details)
        .map(({ key, steps, details }) => `${name} ${key}: ${steps} steps, ${details} details`),
    );

    assert.deepEqual(mismatches, []);
  });

  test('images are inside the pages, so the password protects them', async () => {
    const files = await readdir(outDir, { recursive: true });

    assert.deepEqual(files.filter((file) => /\.(gif|jpe?g|png|webp)$/.test(file)), []);
    assert.deepEqual([...pages].filter(([, html]) => html.includes('src="images/')).map(([name]) => name), []);
  });

  describe('the journey page', () => {
    const journey = () => pages.get(`${numberedChapters().find((chapter) => chapter.layout === 'flow').slug}.html`);
    const beatsOf = (html) =>
      [...html.matchAll(/<article class="beat" id="([^"]+)" data-cards="([^"]*)"(?: data-vignettes="([^"]*)")?(?: data-edges="([^"]*)")?/g)]
        .map(([, id, cards, vignettes, edges]) => ({ id, cards: cards.split(' ').filter(Boolean), vignettes: vignettes?.split(' ') ?? [], edges: edges?.split(' ') ?? [] }));

    test('every card in the lanes opens exactly one step', () => {
      const steps = beatsOf(journey()).filter((beat) => beat.cards.length === 1).map((beat) => beat.cards[0]);

      assert.deepEqual([...steps].sort(), flowCards.map((card) => card.id).sort());
    });

    test('steps only name cards, vignettes and edges that are drawn', () => {
      const cards = new Set(flowCards.map((card) => card.id));
      const vignettes = new Set(flowVignetteIds);
      const edges = new Set(flowEdges().map((edge) => edge.id));
      const unknown = beatsOf(journey()).flatMap((beat) => [
        ...beat.cards.filter((id) => !cards.has(id)).map((id) => `${beat.id}: card ${id}`),
        ...beat.vignettes.filter((id) => !vignettes.has(id)).map((id) => `${beat.id}: vignette ${id}`),
        ...beat.edges.filter((id) => !edges.has(id)).map((id) => `${beat.id}: edge ${id}`),
      ]);

      assert.deepEqual(unknown, []);
    });

    test('only the first step shows before the script runs', () => {
      const [first, ...others] = [...journey().matchAll(/<article class="beat"[^>]*>/g)].map(([tag]) => tag);

      assert.doesNotMatch(first, / hidden/);
      assert.deepEqual(others.filter((tag) => !tag.endsWith(' hidden>')), []);
    });

    test('every step has one short gist, and its set-up links come after the scroll', () => {
      const panels = journey().split('<article class="beat"').slice(1);
      const wrong = panels.flatMap((panel) => {
        const id = panel.match(/id="([^"]+)"/)[1];
        const gists = [...panel.matchAll(/<p class="gist">([^<]*)<\/p>/g)].map(([, text]) => text);
        const words = gists[0]?.split(/\s+/).filter(Boolean).length ?? 0;
        const scroll = panel.indexOf('<details class="scroll">');
        const setUp = panel.indexOf('<p class="set-up">');
        return [
          ...(gists.length === 1 && words <= 30 ? [] : [`${id}: ${gists.length} gists, ${words} words`]),
          ...(setUp === -1 || scroll < setUp ? [] : [`${id}: set-up before the scroll`]),
        ];
      });

      assert.deepEqual(wrong, []);
    });
  });

  describe('the home page', () => {
    const home = () => pages.get('index.html');

    test('the map has one stop for every chapter, and no two stops share a place', () => {
      const stops = [...home().matchAll(/<li class="stop[^"]*" style="--x: ([\d.]+)%; --y: ([\d.]+)%[^"]*"[^>]*><a href="([^"]+)"/g)]
        .map(([, x, y, href]) => ({ x, y, href }));

      assert.deepEqual(stops.map((stop) => stop.href).sort(), numberedChapters().map((chapter) => `${chapter.slug}.html`).sort());
      assert.equal(new Set(stops.map((stop) => `${stop.x} ${stop.y}`)).size, stops.length);
    });

    test('the two doors open the journey and the first chapter of Part 2', () => {
      const chapters = numberedChapters();
      const journey = chapters.find((chapter) => chapter.layout === 'flow');
      const firstSetUp = chapters.find((chapter) => chapter.partNumber === 2);
      const doors = [...home().matchAll(/<a class="door" href="([^"]+)"/g)].map(([, href]) => href);

      assert.deepEqual(doors, [`${journey.slug}.html`, `${firstSetUp.slug}.html`]);
    });
  });

  test('every page starts dark, and reads the saved color scheme before the stylesheet', () => {
    const wrong = [...pages]
      .filter(([, html]) => {
        const meta = html.indexOf('<meta name="color-scheme" content="dark">');
        const script = html.indexOf('localStorage.getItem(\'color-scheme\')');
        const stylesheet = html.indexOf('<link rel="stylesheet"');
        return meta === -1 || !(meta < script && script < stylesheet);
      })
      .map(([name]) => name);

    assert.deepEqual(wrong, []);
  });

  describe('the chapters', () => {
    const WHERE = new Set(['browser', 'terminal', 'editor']);
    const MAX_GIST_WORDS = 30;
    const MAX_DO_WORDS = 14;

    const fragments = async () => {
      const names = (await readdir(chaptersDir)).filter((name) => name.endsWith('.html'));
      return Promise.all(names.map(async (name) => [name, await readFile(join(chaptersDir, name), 'utf8')]));
    };

    const stepsOf = (html) =>
      html
        .split('<section')
        .filter((section) => section.startsWith(' class="your-turn"'))
        .flatMap((section) => [...section.matchAll(/<ol class="steps">([\s\S]*?)<\/ol>/g)])
        .flatMap(([, list]) => list.replace(/<ul[\s\S]*?<\/ul>/g, '').split('<li').slice(1));

    test('every step of a "Your turn" list says where it happens, then what to do', async () => {
      const wrong = (await fragments()).flatMap(([name, html]) =>
        stepsOf(html)
          .map((step, index) => ({ step, number: index + 1 }))
          .filter(({ step }) => !WHERE.has(step.match(/^ data-where="([^"]*)">\s*<p class="do">/)?.[1]) || step.split('<p class="do">').length !== 2)
          .map(({ number }) => `${name} step ${number}`),
      );

      assert.deepEqual(wrong, []);
    });

    test('no first line of a step is longer than 14 words', async () => {
      const tooLong = (await fragments()).flatMap(([name, html]) =>
        [...html.matchAll(/<p class="do">([\s\S]*?)<\/p>/g)]
          .map(([, line]) => line.replace(/<[^>]+>/g, '').split(/\s+/).filter(Boolean).length)
          .filter((words) => words > MAX_DO_WORDS)
          .map((words) => `${name}: ${words} words`),
      );

      assert.deepEqual(tooLong, []);
    });

    test('no gist is longer than 30 words', async () => {
      const tooLong = (await fragments()).flatMap(([name, html]) =>
        [...html.matchAll(/<p class="gist">([\s\S]*?)<\/p>/g)]
          .map(([, gist]) => gist.replace(/<[^>]+>/g, '').split(/\s+/).filter(Boolean).length)
          .filter((words) => words > MAX_GIST_WORDS)
          .map((words) => `${name}: ${words} words`),
      );

      assert.deepEqual(tooLong, []);
    });

    test('every door of the accounts chapter opens exactly one section, and the stylesheet shows it', async () => {
      const html = await readFile(join(chaptersDir, 'accounts-and-keys.html'), 'utf8');
      const css = await readFile(fileURLToPath(new URL('style.css', import.meta.url)), 'utf8');
      const doors = [...html.matchAll(/<label class="door-key" data-provider="([^"]*)"><input type="radio" name="provider" value="([^"]*)"/g)];
      const sections = [...html.matchAll(/<section[^>]* data-provider="([^"]*)"/g)].map(([, provider]) => provider);

      assert.deepEqual(doors.map(([, provider]) => provider), doors.map(([, , value]) => value));
      assert.deepEqual(doors.map(([, provider]) => provider).sort(), [...sections].sort());
      assert.deepEqual(sections.filter((provider) => !css.includes(`.keyring:has(input[value="${provider}"]:checked) > [data-provider="${provider}"]`)), []);
    });

    test('every agent in agentic-flow has exactly one card in the fellowship, and no card has no agent', async () => {
      const agentNames = (await readdir(fileURLToPath(new URL('../agentic-flow/agents', import.meta.url))))
        .filter((name) => name.endsWith('.md'))
        .map((name) => name.slice(0, -3));
      const html = await readFile(join(chaptersDir, 'the-agents.html'), 'utf8');
      const cards = [...html.matchAll(/<label class="fellow" data-agent="([^"]*)"/g)].map(([, agent]) => agent);

      assert.deepEqual([...cards].sort(), [...agentNames].sort());
    });
  });
});
