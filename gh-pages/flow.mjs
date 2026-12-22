const X0 = 230;
const STEP = 132;
const WIDTH = 2360;
const HEIGHT = 900;
const SKY_TOP = 50;
const STREAM_Y = 836;
const WAYPOINT_R = 29;
const LABEL_GAP = 20;
const TITLE_LINE = 42;
const WHO_LINE = 30;
const WHO_GAP = 10;
const WHO_MAX_CHARS = 17;

export const flowCards = [
  { id: 'scope', lane: 'human', title: ['Scope and', 'plan'], who: 'Assigned Engineer' },
  { id: 'revise', lane: 'agent', title: ['Revise plan'], who: 'Coach' },
  { id: 'build', lane: 'agent', title: ['Build'], who: 'Build lead and Builder' },
  { id: 'agent-review', lane: 'agent', title: ['Agent', 'review'], who: 'Reviewer, Adversarial QA and PR gates' },
  { id: 'prove', lane: 'agent', title: ['Prove'], who: 'Adversarial QA' },
  { id: 'risk', lane: 'agent', title: ['Risk', 'classifier'], who: 'Risk classifier' },
  { id: 'review', lane: 'human', title: ['Review'], who: 'Assigned Engineer' },
  { id: 'merge', lane: 'human', title: ['Merge'], who: 'Assigned Engineer' },
  { id: 'store', lane: 'agent', title: ['Store', 'review'], who: 'Releaser' },
  { id: 'brief', lane: 'agent', title: ['Brief CS'], who: 'Releaser' },
  { id: 'go', lane: 'human', title: ['Go for', 'release'], who: 'Assigned Engineer' },
  { id: 'gradual', lane: 'agent', title: ['Gradual', 'release'], who: 'Releaser' },
  { id: 'measure', lane: 'agent', title: ['Measure'], who: 'Releaser' },
  { id: 'full', lane: 'agent', title: ['Full', 'release'], who: 'Releaser and Dispatcher' },
  { id: 'cleanup', lane: 'agent', title: ['Clean up', 'flag'], who: 'Dispatcher', ink: 'dispatcher' },
  { id: 'watch', lane: 'hybrid', title: ['Watch and', 'maintain'], who: 'Owning team' },
];

const SPOTS = {
  scope: { y: 250, label: 'above', who: 'below' },
  revise: { y: 560, label: 'below', who: 'below' },
  build: { y: 520, label: 'below', who: 'above' },
  'agent-review': { y: 570, label: 'below', who: 'below' },
  prove: { y: 530, label: 'above', who: 'above' },
  risk: { y: 570, label: 'below', who: 'below' },
  review: { y: 250, label: 'above', who: 'below' },
  merge: { y: 390, label: 'right', who: 'above' },
  store: { y: 540, label: 'below', who: 'below' },
  brief: { y: 575, label: 'below', who: 'below' },
  go: { y: 250, label: 'above', who: 'below', r: 36 },
  gradual: { y: 560, label: 'below', who: 'below' },
  measure: { y: 520, label: 'above', who: 'above' },
  full: { y: 565, label: 'above', who: 'above' },
  cleanup: { y: 545, label: 'below', who: 'below' },
  watch: { y: 390, label: 'above', who: 'above' },
};

const HILLS = [
  { at: 'scope', top: 120, half: 330 },
  { at: 'review', top: 110, half: 330 },
  { at: 'go', top: 110, half: 330 },
  { at: 'merge', top: 300, half: 230 },
  { at: 'watch', top: 290, half: 250 },
];

const escapeXml = (text) => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const tag = (name, attrs = {}, children = '') => {
  const attributes = Object.entries(attrs)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => ` ${key}="${escapeXml(value)}"`)
    .join('');
  return `<${name}${attributes}>${children}</${name}>`;
};

const textTag = (attrs, text) => tag('text', attrs, escapeXml(text));

const wrap = (text, maxChars) =>
  text.split(' ').reduce((lines, word) => {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= maxChars) return [...lines.slice(0, -1), `${last} ${word}`];
    return [...lines, word];
  }, []);

const layout = () => {
  const index = new Map(flowCards.map((card, i) => [card.id, i]));
  const x = (id) => X0 + STEP * index.get(id);
  const y = (id) => SPOTS[id].y;
  const r = (id) => SPOTS[id].r ?? WAYPOINT_R;
  const at = (id, dx, dy) => `${x(id) + dx} ${y(id) + dy}`;
  return { x, y, r, at };
};

const backToScope = (L) =>
  `${L.x('scope') + 310} 104 ${L.x('scope') + 100} 100 S${L.x('scope') - 210} 190 ${L.at('scope', -33, -6)}`;

const extraEdgesOf = (L) => [
  { id: 'questions', kind: 'loop', from: 'revise', to: 'scope',
    d: `M${L.at('revise', -20, -22)} C${L.at('revise', -110, -120)} ${L.at('scope', -80, 130)} ${L.at('scope', -20, 30)}`,
    label: 'Questions', lx: L.x('scope') - 70, ly: 400, anchor: 'end' },
  { id: 'changes', kind: 'loop', from: 'review', to: 'build',
    d: `M${L.at('review', -26, -22)} C${L.x('review') - 90} 70 ${L.x('build') - 70} 70 ${L.at('build', -20, -30)}`,
    label: 'Changes requested', lx: (L.x('review') + L.x('build')) / 2, ly: 124 },
  { id: 'fixes', kind: 'loop', from: 'agent-review', to: 'build',
    d: `M${L.at('agent-review', -8, -30)} C${L.at('agent-review', -10, -130)} ${L.at('build', 50, -120)} ${L.at('build', 20, -32)}`,
    label: ['Fixes needed', 'or gates fail'], lx: L.x('build') + 70, ly: L.y('build') - 130, anchor: 'start' },
  { id: 'silent', kind: 'bypass', from: 'store', to: 'gradual',
    d: `M${L.at('store', 22, -26)} C${L.at('store', 110, -130)} ${L.at('gradual', -110, -140)} ${L.at('gradual', -20, -30)}`,
    label: 'Silent: no brief, no Go', lx: (L.x('store') + L.x('gradual')) / 2, ly: 408 },
  { id: 'guardrail', kind: 'loop', from: 'gradual', to: 'build',
    d: `M${L.at('gradual', -10, 34)} C${L.at('gradual', -110, 250)} ${L.at('build', -30, 300)} ${L.at('build', 0, 104)}`,
    label: 'Guardrail gets worse: flag off, then a fix PR', lx: (L.x('gradual') + L.x('build')) / 2, ly: 772 },
  { id: 'cleanup-ticket', kind: 'loop', from: 'cleanup', to: 'scope',
    d: `M${L.at('cleanup', 0, -30)} C${L.x('cleanup') + 40} -110 ${backToScope(L)}`,
    label: 'Cleanup task: a new ticket, same flow', lx: 1290, ly: 76 },
  { id: 'lessons', kind: 'loop', from: 'watch', to: 'review',
    d: `M${L.at('watch', -30, -8)} C${L.x('watch') - 150} 250 ${L.x('review') + 120} 170 ${L.at('review', 24, -24)}`,
    label: 'Lessons: rule changes go to review', lx: 1830, ly: 232 },
  { id: 'signals', kind: 'loop', from: 'watch', to: 'scope',
    d: `M${L.at('watch', 26, -18)} C${L.x('watch') + 150} -90 ${backToScope(L)}`,
    label: 'Production signals: new tickets', lx: 1400, ly: 66 },
];

const forwardPath = (L, a, b) => {
  const reach = STEP * 0.55;
  return `M${L.at(a, 0, 0)} C${L.x(a) + reach} ${L.y(a)} ${L.x(b) - reach} ${L.y(b)} ${L.at(b, 0, 0)}`;
};

const pointOnCubic = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return [0, 1].map((k) => u ** 3 * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t ** 3 * p3[k]);
};

const LEAF = 'M2 6 Q18 1 36 4 T70 3 T98 5 Q100 28 97 50 T99 94 Q76 100 56 96 T3 98 Q0 72 3 50 T2 6Z';
const PERSON = 'M0 -88 C-13 -88 -16 -75 -12 -64 C-23 -46 -26 -18 -27 0 H23 C22 -20 18 -46 12 -64 C16 -75 13 -88 0 -88 Z';
const TICKET = { width: 132, height: 68, reach: 40, lift: 142 };
const COLUMN_WIDTH = 216;

const leaf = (className, x, y, width, height) =>
  tag('path', { class: className, d: LEAF, transform: `translate(${x} ${y}) scale(${width / 100} ${height / 100})` });

const ticketCard = (cx, cy) => {
  const left = cx - TICKET.width / 2;
  const top = cy - TICKET.height / 2;
  return [
    leaf('ticket-leaf', left, top, TICKET.width, TICKET.height),
    textTag({ class: 'ticket-t', x: left + 15, y: top + 22 }, 'LOTR-2'),
    tag('path', { class: 'ticket-ink', d: `M${left + 15} ${top + 41} q34 -4 70 0 M${left + 15} ${top + 53} q24 -3 48 0` }),
    tag('circle', { class: 'ticket-who', cx: left + 109, cy: top + 47, r: 8 }),
  ].join('');
};

const personWithTicket = () => [
  tag('path', { class: 'person-shape', d: PERSON }),
  tag('path', { class: 'person-arm', d: `M10 -54 Q26 -70 ${TICKET.reach - 8} ${TICKET.height / 2 - TICKET.lift + 4}` }),
  ticketCard(TICKET.reach, -TICKET.lift),
].join('');

const boardColumn = (side, x, status) => [
  textTag({ class: `board-t ${side}`, x, y: -212, 'text-anchor': 'middle' }, status),
  tag('path', { class: `board-rule ${side}`, d: `M${x - 84} -193 q42 -5 84 0 t84 0` }),
].join('');

const statusMove = ({ from, to }) => {
  const ticketLeft = -TICKET.width / 2;
  const ticketTop = -TICKET.lift - TICKET.height / 2;
  return [
    leaf('board', -COLUMN_WIDTH / 2, -240, COLUMN_WIDTH * 2, 148),
    tag('path', { class: 'board-lane', d: `M${COLUMN_WIDTH / 2} -226 q4 58 0 120` }),
    boardColumn('from', 0, from),
    boardColumn('to', COLUMN_WIDTH, to),
    leaf('ticket-slot', ticketLeft, ticketTop, TICKET.width, TICKET.height),
    tag('path', { class: 'status-trail', d: `M${-TICKET.reach - 40} 0 H${COLUMN_WIDTH + 30}` }),
    textTag({ class: 'col-t', x: COLUMN_WIDTH / 2, y: 36 }, 'Jira board'),
    tag('g', { class: 'ticket-move', style: `--travel: ${-COLUMN_WIDTH}px` },
      tag('g', { transform: `translate(${COLUMN_WIDTH - TICKET.reach} 0)` }, personWithTicket())),
  ].join('');
};

const labelRemoval = ({ label }) => {
  const labelLeft = TICKET.reach + TICKET.width / 2 + 26;
  const labelWidth = 226;
  const labelY = -TICKET.lift + 12;
  return [
    tag('path', { class: 'status-trail', d: 'M-96 0 H-38' }),
    tag('g', { class: 'trail-ahead' }, [
      tag('path', { class: 'status-trail', d: 'M38 0 H236' }),
      tag('path', { class: 'status-arrow', d: 'M240 -10 L253 0 L240 10' }),
    ].join('')),
    personWithTicket(),
    textTag({ class: 'col-t', x: labelLeft, y: labelY - 44 }, 'Jira label'),
    tag('path', { class: 'tag-line', d: `M${labelLeft - 28} ${labelY - 10} q12 12 30 10` }),
    tag('path', { class: 'tag-shape', d: `M${labelLeft} ${labelY} l16 -20 h${labelWidth} q8 20 0 40 h${-labelWidth} Z` }),
    tag('circle', { class: 'tag-eye', cx: labelLeft + 16, cy: labelY, r: 4 }),
    textTag({ class: 'tag-t', x: labelLeft + 36, y: labelY }, label),
    tag('path', { class: 'tag-strike', pathLength: 100, d: `M${labelLeft - 8} ${labelY + 6} q120 -18 ${labelWidth + 34} -12` }),
  ].join('');
};

const approvalText = () => [
  textTag({ class: 'scroll-t', x: 34, y: 46 }, 'PR #34'),
  tag('path', { class: 'ink-line', d: 'M34 72 Q100 66 186 73' }),
  tag('path', { class: 'ink-line', d: 'M34 92 Q90 87 160 93' }),
  textTag({ class: 'scroll-t approved', x: 34, y: 122 }, 'Approved'),
].join('');

const approval = () => [
  tag('g', { transform: 'rotate(-3 110 80)' }, [
    tag('path', { class: 'scroll-paper', d: 'M14 12 Q110 4 206 12 Q212 80 206 148 Q110 156 14 148 Q8 80 14 12 Z' }),
    tag('path', { class: 'scroll-roll', d: 'M6 12 Q110 0 214 12' }),
    tag('path', { class: 'scroll-roll', d: 'M6 148 Q110 160 214 148' }),
    approvalText(),
  ].join('')),
  tag('circle', { class: 'wax-ripple', cx: 228, cy: 142, r: 32 }),
  tag('g', { class: 'wax' }, [
    tag('circle', { class: 'wax-seal', cx: 228, cy: 142, r: 32 }),
    tag('circle', { class: 'wax-ring', cx: 228, cy: 142, r: 24 }),
    tag('path', { class: 'wax-check', d: 'M215 142 L225 153 L243 131' }),
  ].join('')),
].join('');

const ROLLOUT_SHARES = [10, 50, 100];
const MERGE_TRAVEL = 'M0 0 C60 0 62 76 112 80 Q160 86 206 80';

const mergeToMain = () => [
  tag('path', { class: 'main-line', d: 'M-14 80 Q50 72 112 80 T212 80' }),
  tag('path', { class: 'branch-line', d: 'M0 0 C60 0 62 76 112 80' }),
  textTag({ class: 'status-t from', x: -4, y: -28 }, 'PR #34'),
  textTag({ class: 'status-t to', x: 226, y: 122, 'text-anchor': 'end' }, 'Merged'),
  tag('g', { class: 'pr-seal', style: `offset-path: path('${MERGE_TRAVEL}')` }, [
    tag('circle', { class: 'wax-seal', r: 15 }),
    tag('path', { class: 'wax-check', d: 'M-6 0 L-1 5 L7 -5' }),
  ].join('')),
].join('');

const USERS = 10;
const USER_GAP = 38;
const USER_SCALE = 0.46;

const rollout = ({ flag }) => {
  const userX = (n) => 44 + n * USER_GAP;
  const group = (n) => ROLLOUT_SHARES.findIndex((share) => (n + 1) / USERS <= share / 100) + 1;
  return [
    tag('path', { class: 'flag-pole', d: 'M0 0 V-150' }),
    tag('circle', { class: 'flag-knob', cx: 0, cy: -155, r: 6 }),
    tag('path', { class: 'flag-cloth', d: 'M3 -148 Q25 -157 46 -148 T90 -148 L74 -127 L90 -106 Q68 -97 46 -106 T3 -106 Z' }),
    textTag({ class: 'flag-t', x: 104, y: -127 }, flag),
    textTag({ class: 'col-t', x: 32, y: -72 }, 'Users with the flag on'),
    ...Array.from({ length: USERS }, (_, n) =>
      tag('path', { class: `user g${group(n)}`, d: PERSON, transform: `translate(${userX(n)} 0) scale(${USER_SCALE})` })),
    ...ROLLOUT_SHARES.map((share, i) =>
      textTag({ class: `pct g${i + 1}`, x: userX((share / 100) * USERS - 1), y: 26 }, `${share}%`)),
  ].join('');
};

const VIGNETTES = [
  { id: 'to-peer-review', card: 'scope', draw: statusMove, from: 'To Do', to: 'Peer review', kind: 'status', scale: 1, at: (L) => ({ x: L.x('scope') + 238, y: 296 }) },
  { id: 'to-on-production', card: 'go', draw: statusMove, from: 'Merged', to: 'On Production', kind: 'status', scale: 1, at: (L) => ({ x: L.x('go') + 193, y: 296 }) },
  { id: 'remove-stuck', draw: labelRemoval, label: 'agent-stuck', kind: 'label', scale: 1, at: () => ({ x: 540, y: 300 }) },
  { id: 'approve', card: 'review', draw: approval, kind: 'approval', scale: 1, at: (L) => ({ x: L.x('review') + 100, y: 92 }) },
  { id: 'merge-to-main', card: 'merge', draw: mergeToMain, kind: 'merge', scale: 1, at: (L) => ({ x: L.x('merge') + 44, y: 112 }) },
  { id: 'flag-rollout', card: 'gradual', draw: rollout, flag: 'characters-list', kind: 'rollout', scale: 1, at: (L) => ({ x: L.x('gradual') - 24, y: 252 }) },
];

export const flowVignetteIds = VIGNETTES.map((vignette) => vignette.id);

const labelLines = (card) => ({ title: card.title, who: wrap(card.who, WHO_MAX_CHARS) });

const labelMarkup = (L, card) => {
  const { title, who } = labelLines(card);
  const { label, who: whoSide } = SPOTS[card.id];
  const r = L.r(card.id);
  const cx = L.x(card.id);
  const cy = L.y(card.id);
  const titleHeight = title.length * TITLE_LINE;
  const whoHeight = who.length * WHO_LINE;
  const titleTop = label === 'below' ? cy + r + LABEL_GAP : label === 'above' ? cy - r - LABEL_GAP - titleHeight : cy - titleHeight / 2;
  const whoTops = {
    'above above': titleTop - WHO_GAP - whoHeight,
    'above below': cy + r + LABEL_GAP,
    'below below': titleTop + titleHeight + WHO_GAP,
    'below above': cy - r - LABEL_GAP - whoHeight,
    'right above': titleTop - WHO_GAP - whoHeight,
  };
  const whoTop = whoTops[`${label} ${whoSide}`];
  const lx = label === 'right' ? cx + r + 22 : cx;
  const anchor = label === 'right' ? 'start' : 'middle';
  const whoClass = ['who-t', card.ink].filter(Boolean).join(' ');
  return [
    ...title.map((line, n) => textTag({ class: 'card-t', x: lx, y: titleTop + TITLE_LINE / 2 + n * TITLE_LINE, 'text-anchor': anchor }, line)),
    ...who.map((line, n) => textTag({ class: whoClass, x: lx, y: whoTop + WHO_LINE / 2 + n * WHO_LINE, 'text-anchor': anchor }, line)),
  ].join('');
};

const cardMarkup = (L, card, i) => {
  const r = L.r(card.id);
  const cx = L.x(card.id);
  const cy = L.y(card.id);
  return tag('g', {
    class: `card ${card.lane}`,
    role: 'button',
    tabindex: 0,
    'data-card': card.id,
    'aria-label': `${card.title.join(' ')}, ${card.who}`,
    style: `--i: ${i}`,
  }, [
    tag('circle', { class: 'halo', cx, cy, r: r + 12 }),
    card.lane === 'hybrid' ? tag('circle', { class: 'disc-outer', cx, cy, r: r + 6 }) : '',
    tag('circle', { class: 'disc', cx, cy, r }),
    textTag({ class: 'wp-n', x: cx, y: cy }, i + 1),
    labelMarkup(L, card),
  ].join(''));
};

const edgeMarkup = (edge) => {
  const extra = edge.kind !== 'forward';
  const classes = `edge ${extra ? 'extra' : 'forward'}`;
  const path = tag('path', { class: extra ? edge.kind : 'fw', d: edge.d, 'marker-end': extra ? 'url(#m-side)' : undefined });
  const label = extra
    ? tag('text', { class: `edge-t ${edge.kind}-t`, x: edge.lx, y: edge.ly, 'text-anchor': edge.anchor ?? 'middle' },
      [edge.label].flat().map((line, n) => tag('tspan', { x: edge.lx, dy: n === 0 ? 0 : 30 }, escapeXml(line))).join(''))
    : '';
  return tag('g', { class: classes, 'data-edge': edge.id, 'data-from': edge.from, 'data-to': edge.to }, path + label);
};

export const flowEdges = () => {
  const L = layout();
  const forward = flowCards.slice(1).map((card, i) => ({
    id: `forward-${i}`, kind: 'forward', from: flowCards[i].id, to: card.id, d: forwardPath(L, flowCards[i].id, card.id),
  }));
  return [...forward, ...extraEdgesOf(L)];
};

const hillPath = ({ cx, top, half }) => {
  const base = 520;
  return `M${cx - half} ${base} C${cx - half * 0.55} ${base} ${cx - half * 0.5} ${top} ${cx} ${top} C${cx + half * 0.5} ${top} ${cx + half * 0.55} ${base} ${cx + half} ${base} Z`;
};

const wavePath = (y, amplitude, wavelength, phase) => {
  const waves = Math.ceil(WIDTH / wavelength) + 1;
  return Array.from({ length: waves }, (_, i) => {
    const x = i * wavelength;
    const sign = (i + phase) % 2 === 0 ? -1 : 1;
    return i === 0 ? `M${x} ${y}` : `S${x - wavelength / 2} ${y + sign * amplitude} ${x} ${y}`;
  }).join(' ');
};

const groundMarkup = (L) => {
  const hills = HILLS.map((hill) => tag('path', { class: 'hill', d: hillPath({ cx: L.x(hill.at), top: hill.top, half: hill.half }) })).join('');
  const valley = tag('path', {
    class: 'valley',
    d: `M-40 540 C300 480 560 650 900 570 S1500 470 1800 590 S2150 530 ${WIDTH + 50} 570 L${WIDTH + 50} ${HEIGHT} L-40 ${HEIGHT} Z`,
  });
  const ripples = [
    tag('path', { class: 'ripple-line', d: wavePath(660, 14, 180, 0) }),
    tag('path', { class: 'ripple-line', d: wavePath(712, 10, 150, 1) }),
  ].join('');
  return tag('g', {}, [
    tag('g', { class: 'ground', mask: 'url(#fade-x)' }, hills + valley + ripples),
    textTag({ class: 'ground-t people', x: 30, y: 480 }, 'People'),
    textTag({ class: 'ground-t agents', x: 30, y: 700 }, 'Agents'),
  ].join(''));
};

const streamMarkup = (L) => {
  const path = wavePath(STREAM_Y, 12, 220, 0);
  return tag('g', { class: 'rail' }, [
    tag('path', { class: 'rail-line', d: path }),
    ...flowCards.map((card) => tag('g', { class: 'rail-tick', 'data-card': card.id }, [
      tag('ellipse', { class: 'ripple-a', cx: L.x(card.id), cy: STREAM_Y, rx: 16, ry: 5 }),
      tag('ellipse', { class: 'ripple-b', cx: L.x(card.id), cy: STREAM_Y, rx: 28, ry: 9 }),
    ].join(''))),
    tag('circle', { class: 'rail-pulse', cx: 0, cy: 0, r: 7, style: `offset-path: path('${path}')` }),
    textTag({ class: 'ground-t dispatcher', x: 30, y: STREAM_Y + 44 }, 'Dispatcher'),
  ].join(''));
};

export const renderFlowDiagram = () => {
  const L = layout();
  const edges = flowEdges();
  const forwardEdges = edges.filter((edge) => edge.kind === 'forward');
  const roadPath = forwardEdges.map((edge, i) => (i === 0 ? edge.d : edge.d.replace(/^M[^C]*/, ''))).join(' ');

  const defs = tag('defs', {}, [
    tag('marker', { id: 'm-side', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 8, markerHeight: 8, orient: 'auto' },
      tag('path', { d: 'M1 1 L8 5 L1 9', class: 'mk-side' })),
    tag('linearGradient', { id: 'g-hill', x1: 0, y1: 0, x2: 0, y2: 1 },
      tag('stop', { class: 'stop-person', offset: '0%', 'stop-opacity': 0.3 }) + tag('stop', { class: 'stop-person', offset: '100%', 'stop-opacity': 0 })),
    tag('linearGradient', { id: 'g-valley', x1: 0, y1: 0, x2: 0, y2: 1 },
      tag('stop', { class: 'stop-agent', offset: '0%', 'stop-opacity': 0 }) + tag('stop', { class: 'stop-agent', offset: '60%', 'stop-opacity': 0.26 }) + tag('stop', { class: 'stop-agent', offset: '100%', 'stop-opacity': 0 })),
    tag('linearGradient', { id: 'g-fade-x', x1: 0, y1: 0, x2: 1, y2: 0 }, [
      tag('stop', { offset: '0%', 'stop-color': '#000' }),
      tag('stop', { offset: '5%', 'stop-color': '#fff' }),
      tag('stop', { offset: '95%', 'stop-color': '#fff' }),
      tag('stop', { offset: '100%', 'stop-color': '#000' }),
    ].join('')),
    tag('mask', { id: 'fade-x', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: WIDTH, height: HEIGHT },
      tag('rect', { x: 0, y: 0, width: WIDTH, height: HEIGHT, fill: 'url(#g-fade-x)' })),
  ].join(''));

  const vignettes = VIGNETTES.map((vignette) => {
    const { x, y } = vignette.at(L);
    return tag('g', { class: 'vignette', 'data-vignette': vignette.id, 'data-card': vignette.card, 'aria-hidden': 'true' },
      tag('g', { class: `v-${vignette.kind}`, transform: `translate(${x} ${y}) scale(${vignette.scale})` }, vignette.draw(vignette)));
  }).join('');

  const token = tag('g', { class: 'token', 'aria-hidden': 'true' }, [
    tag('circle', { class: 'token-ring', r: 40 }),
    tag('circle', { class: 'token-inner', r: 34 }),
  ].join(''));

  return tag('svg', {
    class: 'swimlane',
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: `0 ${SKY_TOP} ${WIDTH} ${HEIGHT - SKY_TOP}`,
    role: 'group',
    'aria-labelledby': 'swimlane-title swimlane-desc',
  }, [
    tag('title', { id: 'swimlane-title' }, 'The agentic flow, from Scope and plan to Watch and maintain'),
    tag('desc', { id: 'swimlane-desc' }, 'One road through the steps. It climbs to high ground for the steps of people and runs through the low ground for agents. Select a step to read about it below.'),
    defs,
    groundMarkup(L),
    streamMarkup(L),
    tag('path', { class: 'road', d: roadPath }),
    ...flowCards.map((card) => tag('circle', { class: 'disc-back', cx: L.x(card.id), cy: L.y(card.id), r: L.r(card.id) })),
    ...edges.map(edgeMarkup),
    ...flowCards.map((card, i) => cardMarkup(L, card, i)),
    vignettes,
    token,
  ].join(''));
};
