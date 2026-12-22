export const MAP_WIDTH = 1200;
export const MAP_HEIGHT = 500;

const FIRST_STOP_X = 90;
const LAST_STOP_X = 1110;
const UPPER_STOP_Y = 292;
const LOWER_STOP_Y = 348;
const GROUND_Y = 205;
const ROAD_START = { x: 46, y: 250 };
const ROAD_TO_THE_FIRE = [{ x: 1166, y: 290 }, { x: 1150, y: 212 }, { x: 1094, y: 122 }];

export const mapStops = (count) =>
  Array.from({ length: count }, (_, index) => {
    const above = index % 2 === 1;
    return {
      x: FIRST_STOP_X + ((LAST_STOP_X - FIRST_STOP_X) * index) / (count - 1),
      y: above ? UPPER_STOP_Y : LOWER_STOP_Y,
      above,
    };
  });

const round = (value) => Math.round(value * 10) / 10;
const xy = ({ x, y }) => `${round(x)} ${round(y)}`;

const curveThrough = (points) => {
  const at = (index) => points[Math.min(Math.max(index, 0), points.length - 1)];
  const curves = points.slice(1).map((to, index) => {
    const before = at(index - 1);
    const from = at(index);
    const after = at(index + 2);
    const leaving = { x: from.x + (to.x - before.x) / 6, y: from.y + (to.y - before.y) / 6 };
    const arriving = { x: to.x - (after.x - from.x) / 6, y: to.y - (after.y - from.y) / 6 };
    return `C${xy(leaving)} ${xy(arriving)} ${xy(to)}`;
  });
  return `M${xy(points[0])}${curves.join('')}`;
};

const random = (seed) => {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
};

const closedCurve = (points) => {
  const at = (index) => points[(index + points.length) % points.length];
  const curves = points.map((from, index) => {
    const to = at(index + 1);
    const before = at(index - 1);
    const after = at(index + 2);
    const leaving = { x: from.x + (to.x - before.x) / 6, y: from.y + (to.y - before.y) / 6 };
    const arriving = { x: to.x - (after.x - from.x) / 6, y: to.y - (after.y - from.y) / 6 };
    return `C${xy(leaving)} ${xy(arriving)} ${xy(to)}`;
  });
  return `M${xy(points[0])}${curves.join('')}Z`;
};

const blob = ({ x, y, r }, next, count = 7) =>
  closedCurve(
    Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * Math.PI * 2;
      const radius = r * (0.78 + next() * 0.4);
      return { x: x + Math.cos(angle) * radius * 1.1, y: y + Math.sin(angle) * radius * 0.9 };
    }),
  );

const rough = (points, next, amount) =>
  points.flatMap((from, index) => {
    const to = points[index + 1];
    if (!to) return [from];
    return [from, { x: (from.x + to.x) / 2 + (next() - 0.5) * amount, y: (from.y + to.y) / 2 + (next() - 0.5) * amount }];
  });

const outline = (points) => `M${points.map(xy).join('L')}`;
const point = ([x, y]) => ({ x, y });

const tree = (next) => ([x, r, base = GROUND_Y]) =>
  `<path class="trunk" d="M${x} ${base}c1 ${round(-r * 0.4)} -1 ${round(-r * 0.8)} 0 ${round(-r * 1.2)}"/><path class="canopy" d="${blob({ x, y: base - r * 1.7, r }, next)}"/><path class="vein" d="M${round(x - r * 0.4)} ${round(base - r * 1.6)}q${round(r * 0.3)} ${round(-r * 0.4)} ${round(r * 0.7)} ${round(-r * 0.2)}"/>`;

const pine = ([x, height, base = GROUND_Y]) => {
  const top = base - height;
  const width = height * 0.32;
  const right = [[0.5, 0.36], [0.26, 0.36], [0.78, 0.7], [0.42, 0.7], [1, 1]].map(([dx, dy]) => ({ x: x + width * dx, y: top + height * dy * 0.96 }));
  const left = right.map((corner) => ({ x: 2 * x - corner.x, y: corner.y })).reverse();
  return `<path class="trunk" d="M${x} ${base}v${round(-height * 0.1)}"/><path class="canopy" d="${outline([{ x, y: top }, ...right, ...left])}Z"/>`;
};

const peak = (next) => ([x, width, height]) => {
  const top = GROUND_Y - height;
  const points = rough(rough([{ x: x - width / 2, y: GROUND_Y }, { x, y: top }, { x: x + width / 2, y: GROUND_Y }], next, width * 0.1), next, width * 0.05);
  const shade = [points[4], points[5], points[6], points[7], points[8], { x: x + width * 0.1, y: GROUND_Y }, { x: x + width * 0.05, y: top + height * 0.55 }, { x: x + width * 0.03, y: top + height * 0.3 }];
  const edge = top + height * 0.3;
  const snow = [points[3], { x: x - width * 0.06, y: edge + height * 0.1 }, { x: x - width * 0.02, y: edge }, { x: x + width * 0.02, y: edge + height * 0.08 }, { x: x + width * 0.06, y: edge }, points[5], points[4]];
  return `<path class="rock" d="${outline(points)}Z"/><path class="shade" d="${outline(shade)}Z"/><path class="snow" d="${outline(snow)}Z"/>`;
};

const tuft = ([x, y]) => `M${x} ${y}q-1 -4 -4 -6M${x} ${y}q1 -5 4 -8`;

const OLD_FOREST = [[286, 9, 212], [306, 12], [328, 8, 214], [352, 11], [376, 9, 213], [398, 7]];
const OLD_FOREST_PINES = [[296, 34, 203], [340, 40, 203], [388, 30, 203]];
const GOLDEN_WOOD = [[742, 9, 212], [764, 12], [786, 10, 214], [808, 13], [830, 10, 212], [850, 8]];
const MISTY_MOUNTAINS = [[430, 78, 56], [740, 84, 62], [690, 84, 70], [470, 92, 86], [612, 116, 108], [540, 124, 128]];
const FOOTHILL_PINES = [[452, 26, 205], [726, 28, 205], [708, 22, 207]];
const GRASS = [[150, 232], [232, 262], [330, 238], [420, 252], [590, 262], [650, 232], [760, 270], [940, 244], [60, 300], [250, 420], [480, 440], [640, 452], [900, 436], [1040, 420], [1130, 450], [350, 470]];
const MORDOR_RANGE = [[930, 205], [958, 168], [982, 184], [1004, 160], [1040, 172], [1068, 150], [1100, 168], [1140, 142], [1172, 170], [1200, 160], [1200, 205]];
const MOUNT_DOOM = [[1030, 205], [1062, 162], [1078, 126], [1110, 126], [1128, 160], [1176, 205]];
const THE_RIVER = 'M650 206C700 232 760 226 800 250S880 270 900 310S880 380 846 410S812 460 820 492';

export const renderMapArt = ({ stops }) => {
  const road = curveThrough([ROAD_START, ...stops, ...ROAD_TO_THE_FIRE]);
  const next = random(11);
  return `<svg class="map-art" viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}" aria-hidden="true" focusable="false">
<defs>
  <radialGradient id="fire-glow"><stop offset="0" stop-color="#F0A46A" stop-opacity=".95"/><stop offset=".45" stop-color="#E0B354" stop-opacity=".4"/><stop offset="1" stop-color="#E0B354" stop-opacity="0"/></radialGradient>
  <radialGradient id="mist"><stop offset="0" style="stop-color: var(--foreground)" stop-opacity=".22"/><stop offset="1" style="stop-color: var(--foreground)" stop-opacity="0"/></radialGradient>
  <mask id="road-reveal" maskUnits="userSpaceOnUse" x="0" y="0" width="${MAP_WIDTH}" height="${MAP_HEIGHT}"><path class="road-reveal" d="${road}" pathLength="1"/></mask>
</defs>
<path class="contour" d="M0 210C120 196 220 214 340 204S520 196 640 206S860 214 980 204S1130 198 1200 206"/>
<g class="mountains">${MISTY_MOUNTAINS.map(peak(next)).join('')}<g class="trees">${FOOTHILL_PINES.map(pine).join('')}</g><path class="moon-gate" d="M533 ${GROUND_Y}v-13a7 7 0 0 1 14 0v13"/></g>
<ellipse class="mist" cx="560" cy="196" rx="150" ry="16"/><ellipse class="mist" cx="700" cy="206" rx="90" ry="12"/><ellipse class="mist" cx="470" cy="208" rx="70" ry="10"/>
<g class="shire">
  <path class="hill far" d="M60 ${GROUND_Y}C90 130 170 108 232 138C262 152 272 180 282 ${GROUND_Y}Z"/>
  <path class="hill" d="M-6 ${GROUND_Y}C10 178 50 168 84 ${GROUND_Y}Z"/>
  <path class="hill" d="M24 ${GROUND_Y}C50 160 106 138 154 148C194 158 216 186 238 ${GROUND_Y}Z"/>
  <path class="lane" d="M116 192C120 214 94 232 66 252L40 250C74 232 100 214 108 192Z"/>
  <circle class="round-door" cx="124" cy="182" r="12"/>
  <path class="planks" d="M118 172v20M124 170v24M130 172v20"/>
  <circle class="knob" cx="127" cy="183" r="1.8"/>
  <circle class="window" cx="62" cy="192" r="5"/>
  <path class="ink" d="M200 134v-12h7v14M203 118c-5 -7 6 -9 2 -16c-3 -5 3 -8 1 -12"/>
  <path class="ink" d="M158 190c4 -6 10 -6 14 0M236 ${GROUND_Y}c-6 -8 -16 -8 -22 -2"/>
</g>
<g class="trees">${OLD_FOREST_PINES.map(pine).join('')}${OLD_FOREST.map(tree(next)).join('')}</g>
<g class="trees golden">${GOLDEN_WOOD.map(tree(next)).join('')}</g>
<g class="river"><path class="bank" d="${THE_RIVER}"/><path class="water" d="${THE_RIVER}"/><path class="glint" d="${THE_RIVER}"/></g>
<g class="grass">${GRASS.map((spot) => `<path d="${tuft(spot)}"/>`).join('')}</g>
<g class="mordor">
  <path class="range" d="${outline(rough(MORDOR_RANGE.map(point), next, 10))}Z"/>
  <path class="tower" d="M1000 ${GROUND_Y}L1004 150L1000 126L1003 114L1001 98L1006 108L1008 94L1012 110L1016 94L1020 108L1026 98L1024 114L1028 126L1024 150L1030 ${GROUND_Y}Z"/>
  <path class="rays" d="M1014 70v-8M1000 76l-6 -5M1028 76l6 -5M996 86h-8M1032 86h8"/>
  <ellipse class="eye" cx="1014" cy="84" rx="9" ry="5"/>
  <ellipse class="pupil" cx="1014" cy="84" rx="1.4" ry="4.5"/>
  <path class="plume" d="M1094 118C1078 96 1112 84 1098 62S1120 30 1108 8"/>
  <path class="smoke" d="${blob({ x: 1100, y: 70, r: 13 }, next)}"/><path class="smoke" d="${blob({ x: 1110, y: 44, r: 11 }, next)}"/><path class="smoke" d="${blob({ x: 1104, y: 22, r: 9 }, next)}"/>
  <circle class="fire" cx="1094" cy="124" r="62"/>
  <path class="rock" d="${outline(rough(MOUNT_DOOM.map(point), next, 9))}Z"/>
  <ellipse class="crater" cx="1094" cy="126" rx="17" ry="5"/>
  <path class="lava" d="M1090 130l-5 24l7 20l-4 22M1102 130l4 18l-6 16"/>
</g>
<g class="compass" transform="translate(192 452)">
  <circle r="15"/>
  <path d="M0 -20L4 -4L20 0L4 4L0 20L-4 4L-20 0L-4 -4Z"/>
  <text y="-24" text-anchor="middle">N</text>
</g>
<path class="road-line" d="${road}" mask="url(#road-reveal)"/>
<g class="ring-bearer" style="offset-path: path('${road}')"><circle class="ring-glow" r="15"/><circle class="ring" r="7"/><path class="ring-shine" d="M-5 -5A7 7 0 0 1 5 -5"/></g>
</svg>`;
};

const STATUS_STEP = 100;
const STATUS_ABOVE_Y = 14;
const STATUS_MIDDLE_Y = 22;
const STATUS_BELOW_Y = 30;
const STATUS_HEIGHT = 44;

export const statusRoad = (count) => {
  const waypoints = Array.from({ length: count }, (_, index) => ({
    x: STATUS_STEP * (index + 0.5),
    y: index % 2 === 0 ? STATUS_ABOVE_Y : STATUS_BELOW_Y,
  }));
  return {
    viewBox: `0 0 ${STATUS_STEP * count} ${STATUS_HEIGHT}`,
    line: curveThrough([{ x: 0, y: STATUS_MIDDLE_Y }, ...waypoints, { x: STATUS_STEP * count, y: STATUS_MIDDLE_Y }]),
  };
};

const cliffRandom = random(9);
const cliff = outline(
  rough(rough([[8, 140], [10, 44], [30, 24], [62, 10], [96, 4], [128, 18], [150, 36], [152, 140]].map(point), cliffRandom, 10), cliffRandom, 5),
);

export const hobbitDoor = `<svg class="door-art hobbit-door" viewBox="0 0 160 140" aria-hidden="true" focusable="false">
<path class="hill far" d="M4 112C8 78 30 62 56 66C44 74 40 92 40 112Z"/>
<path class="hill" d="M6 140V100C14 44 70 16 102 22C134 28 154 62 156 104V140Z"/>
<path class="grass" d="${tuft([30, 72])}${tuft([46, 52])}${tuft([124, 40])}${tuft([142, 74])}${tuft([20, 106])}${tuft([146, 112])}"/>
<path class="ink" d="M114 38v-12h8v14M118 24c-6 -8 6 -10 0 -18"/>
<path class="lane" d="M72 114C74 128 62 134 48 140H112C102 134 90 128 90 114Z"/>
<path class="spill" d="M66 116H94L136 140H24Z"/>
<circle class="light" cx="80" cy="86" r="28"/>
<g class="leaf">
  <circle class="wood" cx="80" cy="86" r="28"/>
  <path class="planks" d="M68 62v48M80 58v56M92 62v48"/>
  <circle class="knob" cx="80" cy="86" r="3.6"/>
</g>
<circle class="rim" cx="80" cy="86" r="29.5"/>
<path class="hinges" d="M52 74h9M52 98h9"/>
<path class="post" d="M38 120V98"/>
<circle class="lantern" cx="38" cy="94" r="4"/>
<circle class="bloom" cx="58" cy="128" r="2.4"/><circle class="bloom warm" cx="64" cy="132" r="2.2"/><circle class="bloom" cx="104" cy="130" r="2.4"/><circle class="bloom warm" cx="110" cy="126" r="2.2"/>
</svg>`;

export const durinDoor = `<svg class="door-art durin-door" viewBox="0 0 160 140" aria-hidden="true" focusable="false">
<path class="cliff" d="${cliff}Z"/>
<path class="crack" d="M24 60l8 12l-4 14M130 44l-6 14l8 10M108 24l4 12M44 38l-6 10"/>
<path class="spill" d="M54 126H106L140 140H20Z"/>
<path class="light" d="M52 126V76a28 28 0 0 1 56 0v50Z"/>
<g class="leaf">
  <path class="stone" d="M52 126V76a28 28 0 0 1 28 -28v78Z"/>
  <path class="moon-lines" d="M58 126V77a22 22 0 0 1 22 -22M67 126V92c0 -9 7 -10 8 -3"/>
</g>
<g class="leaf right">
  <path class="stone" d="M108 126V76a28 28 0 0 0 -28 -28v78Z"/>
  <path class="moon-lines" d="M102 126V77a22 22 0 0 0 -22 -22M93 126V92c0 -9 -7 -10 -8 -3"/>
</g>
<path class="moon-lines" d="M52 126V76a28 28 0 0 1 56 0v50M80 26l2 5.5l5.5 2l-5.5 2l-2 5.5l-2 -5.5l-5.5 -2l5.5 -2Z"/>
<path class="trunk" d="M30 130c1 -10 -1 -16 0 -24M130 130c-1 -10 1 -16 0 -24"/>
<path class="canopy" d="M30 108c-10 -2 -14 -12 -8 -18c-2 -8 8 -12 14 -8c8 -4 16 4 12 12c4 6 -2 14 -10 12c-2 3 -6 3 -8 2Z"/>
<path class="canopy" d="M130 108c10 -2 14 -12 8 -18c2 -8 -8 -12 -14 -8c-8 -4 -16 4 -12 12c-4 6 2 14 10 12c2 3 6 3 8 2Z"/>
<path class="pool" d="M44 134C60 130 100 130 116 134"/>
</svg>`;
