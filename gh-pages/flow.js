const HOP_MS = 700;
const SAMPLE_EVERY = 14;

const svg = document.querySelector('svg.swimlane');
const scroller = document.querySelector('.swimlane-scroll');
const beats = [...document.querySelectorAll('.beat')];
const cards = new Map([...svg.querySelectorAll('.card')].map((card) => [card.dataset.card, card]));
const edges = [...svg.querySelectorAll('.edge')];
const vignettes = [...svg.querySelectorAll('.vignette')];
const ticks = [...svg.querySelectorAll('.rail-tick')];
const token = svg.querySelector('.token');
const road = svg.querySelector('.road');
const sideRoads = [...document.querySelectorAll('.side-roads a')];
const stepStatus = document.querySelector('.step-status');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const idsOf = (value) => (value ? value.split(' ') : []);
const beatIndexOf = (id) => beats.findIndex((beat) => beat.id === id);
const stepBeats = beats.filter((beat) => idsOf(beat.dataset.cards).length === 1);
const beatOfCard = new Map(stepBeats.map((beat) => [beat.dataset.cards, beats.indexOf(beat)]));

const roadPositions = (() => {
  const positions = new Map();
  let travelled = 0;
  [...svg.querySelectorAll('.edge.forward')].forEach((edge) => {
    if (!positions.has(edge.dataset.from)) positions.set(edge.dataset.from, travelled);
    travelled += edge.querySelector('path').getTotalLength();
    positions.set(edge.dataset.to, travelled);
  });
  return positions;
})();

let current = 0;

const roadPoint = (length) => {
  const point = road.getPointAtLength(length);
  return `translate(${point.x}px, ${point.y}px)`;
};

const placeToken = (cardId) => {
  const to = roadPositions.get(cardId);
  const target = roadPoint(to);
  const wasVisible = token.classList.contains('visible');
  const from = token.dataset.card ? roadPositions.get(token.dataset.card) : null;
  token.dataset.card = cardId;
  token.classList.add('visible');
  if (wasVisible && from !== null && from !== to && !reducedMotion.matches && token.animate) {
    const samples = Math.max(2, Math.ceil(Math.abs(to - from) / SAMPLE_EVERY));
    const frames = Array.from({ length: samples + 1 }, (_, i) => ({ transform: roadPoint(from + ((to - from) * i) / samples) }));
    token.animate(frames, { duration: HOP_MS, easing: 'ease-in-out' });
  }
  token.style.transform = target;
};

const bringIntoView = (shapes) => {
  const wrap = scroller.getBoundingClientRect();
  const boxes = shapes.map((shape) => shape.getBoundingClientRect());
  const start = Math.min(...boxes.map((box) => box.left));
  const end = Math.max(...boxes.map((box) => box.right));
  const left = scroller.scrollLeft + (start + end) / 2 - (wrap.left + wrap.width / 2);
  scroller.scrollTo({ left, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
};

const hideToken = () => {
  token.classList.remove('visible');
  delete token.dataset.card;
};

const render = ({ updateUrl = true } = {}) => {
  const beat = beats[current];
  const active = new Set(idsOf(beat.dataset.cards));
  const edgeIds = beat.dataset.edges ? new Set(idsOf(beat.dataset.edges)) : null;
  const single = active.size === 1 ? [...active][0] : null;
  const near = new Set();

  svg.classList.toggle('focus', active.size > 0);
  svg.classList.toggle('solo', single !== null);
  edges.forEach((edge) => {
    const extra = edge.classList.contains('extra');
    const on = edgeIds
      ? edgeIds.has(edge.dataset.edge)
      : single !== null && (edge.dataset.from === single || (!extra && edge.dataset.to === single));
    edge.classList.toggle('active', on);
    if (on) {
      near.add(edge.dataset.from);
      near.add(edge.dataset.to);
    }
  });
  cards.forEach((card, id) => {
    card.classList.toggle('active', active.has(id));
    card.classList.toggle('near', near.has(id));
    card.setAttribute('aria-pressed', String(active.has(id)));
  });
  ticks.forEach((tick) => tick.classList.toggle('active', active.has(tick.dataset.card)));
  sideRoads.forEach((link) => {
    if (link.hash === `#${beat.id}`) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
  const vignetteIds = new Set(idsOf(beat.dataset.vignettes));
  const shown = vignettes.filter((vignette) => vignette.dataset.card === single || vignetteIds.has(vignette.dataset.vignette));
  vignettes.forEach((vignette) => vignette.classList.toggle('active', shown.includes(vignette)));
  if (single) placeToken(single);
  else hideToken();

  beats.forEach((other) => {
    other.hidden = other !== beat;
  });
  stepStatus.textContent = beat.querySelector('h2').textContent;
  if (updateUrl) history.replaceState(null, '', `#${beat.id}`);
  const inView = [...(single ? [cards.get(single).querySelector('.disc')] : []), ...shown];
  if (inView.length > 0) bringIntoView(inView);
};

const show = (index) => {
  current = index;
  if (document.startViewTransition && !reducedMotion.matches) document.startViewTransition(() => render());
  else render();
};

cards.forEach((card, id) => {
  const toggle = () => show(current === beatOfCard.get(id) ? 0 : beatOfCard.get(id));
  card.addEventListener('click', toggle);
  card.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    toggle();
  });
});

const showHash = () => {
  const index = beatIndexOf(decodeURIComponent(location.hash.slice(1)));
  if (index === -1) return false;
  show(index);
  return true;
};

addEventListener('hashchange', () => {
  if (showHash()) document.querySelector('.beats').scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth' });
});
if (!showHash()) render({ updateUrl: false });
