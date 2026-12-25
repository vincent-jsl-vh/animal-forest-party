'use strict';
// Bear's little theatre: the stage, the mixing machine, paint pots, the megaphone, the pop-up book,
// and everyday things in every colour (the machine paints them).

/* ---------- things in five colours, and unpainted ---------- */
// main, shadow, light, deepest line
const DYE = Object.fromEntries(Object.entries({ red: '#7d2217', blue: '#214766', yellow: '#94650f', green: '#355620', purple: '#41285b' }).map(([k, x]) => [k, [...COLORS[k], x]]));
DYE.plain = ['#ead9b8', '#c0a478', '#fbf3e1', '#94784c'];
// Which paints of the original picture are its colour, in the order of DYE; `own` is the colour it already has.
const DYED = {
  car: { own: 'red', paints: ['#cf4a35', '#a02e20', '#ec9479', '#7d2217'] },
  bus: { own: 'yellow', paints: ['#efbf3c', '#c98f1f', '#fbe391', '#a9751c'], also: { '#cf4a35': '#fbeed6' } },
  boat: { own: 'blue', paints: ['#4f86b4', '#2f5f8b'] },
  hat: { own: 'red', paints: ['#cf4a35', '#a02e20', '#ec9479'] },
  coat: { own: 'blue', paints: ['#4f86b4', '#2f5f8b'] },
  scarf: { own: 'green', paints: ['#6f9d4c', '#4b7431'] },
  shoes: { own: 'red', paints: ['#cf4a35', '#a02e20'] },
  bag: { own: 'purple', paints: ['#8562a6', '#5b3d7a'], also: { '#9a78bb': 0 } },
  cup: { own: 'yellow', paints: ['#efbf3c', '#b87d18', '#fbe391'], also: { '#d9a23a': 1 } },
  chair: { own: '', paints: ['#e08a34', '#a9581a', '#fbd09a', '#a4581f'], also: { '#efa24e': 0 } },
  bed: { own: '', paints: ['#5f93b8', '#37678f'] },
  // The machine paints fruit as well: a blue apple is what makes a child laugh.
  apple: { own: 'red', paints: ['#cc4630', '#9c2d1f', '#ea8868', '#6e3220'], also: { '#dba046': 1, '#8c2417': 1, '#f3a283': 2 } },
  banana: { own: 'yellow', paints: ['#efc039', '#c98f22', '#fbdc72'], also: { '#b67d18': 1 } },
  strawberry: { own: 'red', paints: ['#d8443f', '#9f2830', '#f39a8c'], also: { '#8e1f28': 1 } },
};
const recolor = (art, { paints, also = {} }, k) => {
  const map = Object.fromEntries(paints.map((p, i) => [p, DYE[k][i]]));
  if (k === 'yellow') for (const p of ['#efbf3c', '#e9b53e']) map[p] = map[p] || '#fbf3e1';      // golden locks and stars would vanish
  for (const p in also) map[p] = typeof also[p] === 'number' ? DYE[k][also[p]] : also[p];
  return art.replace(/#[0-9a-f]{6}/g, c => map[c] || c);
};
const dyed = (thing, k) => recolor(ASSETS[thing][4](), DYED[thing], k);
for (const t in DYED) for (const k in DYE) if (k !== DYED[t].own) ASSETS[`${t}-${k}`] = [...ASSETS[t].slice(0, 2), 1.5, .84, () => dyed(t, k)];
// Presents for the surprise in a story; the blue one is the party decoration.
for (const k of ['red', 'green']) ASSETS[`gift-${k}`] = [240, 240, 1.7, .86, () => { const m = { '#5f93b8': DYE[k][0], '#37678f': DYE[k][1], '#78a9c9': DYE[k][0], '#2f5f8b': DYE[k][1], '#274f75': DYE[k][3] }; return DECOR.gift().replace(/#[0-9a-f]{6}/g, c => m[c] || c); }];

/* ---------- props ---------- */
const POT = k => { const [m, d, l] = COLORS[k];
  return g(`${shade(100, 188, 66, 8)}${L('M34 76C34 10 166 10 166 76', '#7f8f94', 6)}${P('M32 74h136l-12 104q-2 12-16 12H60q-14 0-16-12z', '#b9c4c2')}${P('M126 74h42l-12 104q-2 12-16 12H96c22-32 32-72 30-116z', '#7f8f94', .55)}${P('M46 96q-2 0-1 6l5 46q50 12 100 0l5-46q1-6-1-6-54 12-108 0z', m)}${P('M126 101q14-2 28-5 2 0 1 6l-5 46q-12 3-25 4 5-26 1-51z', d, .5)}
    ${E(100, 74, 68, 18, '#93a19f')}${E(100, 73, 60, 14, m)}${E(86, 70, 30, 5, l, -4, .7)}${P('M52 80c0 20 0 30 7 30s6-12 6-26zM78 85c0 26 2 40 9 40s8-18 7-40zM132 83c0 14 2 22 7 22s6-10 6-25z', m)}`)
    + hairs(1101, 24, 90, 122, 40, 16, 4, l, 16, .4, 2.6, 10); };
const STAGEPROP = {
  // two funnels, a round window with a face, a lever
  mixer: [440, 380, () => g(`${shade(220, 364, 176, 11)}${L('M96 316v38M344 316v38', '#6b4527', 20)}${L('M392 236q30-6 26-52', '#8a9b98', 11)}${E(418, 176, 19, 19, '#cf4a35')}${E(412, 170, 6, 6, '#f2b39d')}`)
    + G(`${P('M58 168q0-26 26-26h272q26 0 26 26v138q0 26-26 26H84q-26 0-26-26z', '#5f9a93')}${P('M300 142h56q26 0 26 26v138q0 26-26 26H244c56-46 78-112 56-190z', '#3b6f6a', .55)}`) + hairs(1102, 80, 150, 236, 90, 74, 84, '#9cc9bf', 20, .32, 3) + hairs(1103, 40, 334, 246, 34, 70, 84, '#2b5753', 20, .3, 3)
    + g(`${P('M56 180h328v18H56zM56 288h328v18H56z', '#c98a3e')}${L('M60 184h316M60 292h316', '#f0c27c', 4, .7)}${[78, 362].flatMap(x => [189, 297].map(y => E(x, y, 5.5, 5.5, '#7a4c1c'))).join('')}`)
    + [[110, '#efbf3c', '#c98f1f', '#fbe391'], [330, '#e88f34', '#b5601a', '#f8c27c']].map(([x, m, d, l], i) => g(at(x, 0, 1, `${P('M-22 100h44v46h-44z', '#c98a3e')}${P('M-70 26H70L28 106q-28 8-56 0z', m)}${P('M30 26h40L28 106q-14 4-26 4 26-36 28-84z', d, .6)}${E(0, 26, 72, 17, l)}${E(0, 27, 60, 11, '#5b3a24')}${E(0, 31, 52, 7, '#3a261b')}`)) + hairs(1104 + i, 20, x - 20, 70, 26, 24, 70, l, 14, .45, 2.6)).join('')
    + g(`${E(220, 244, 76, 74, '#c98a3e')}${E(220, 243, 65, 63, '#fbf3e1')}${P('M262 196c14 12 22 29 22 48 0 35-28 63-64 63-14 0-26-4-36-10 60-4 94-46 78-101z', '#d9c39a', .6)}${P('M172 226c4-18 16-30 30-34 6 2 0 10-6 14-8 6-12 14-14 22-4 6-10 4-10-2z', '#fff', .8)}`) + g(face(220, 238, 27)) + blush(182, 262, 13) + blush(258, 262, 13)
    + g(`${L('M182 96Q220 62 258 96', '#6b4527', 5)}${[['red', 188, 98], ['blue', 220, 84], ['green', 252, 98]].map(([k, x, y]) => E(x, y + 8, 10, 12, COLORS[k][0]) + E(x - 3, y + 4, 3, 4, '#fff', 0, .6)).join('')}`) + at(196, 114, .2, DECOR.star())],
  horn: [260, 210, () => g(`${P('M70 82L196 26q10-4 12 8l14 122q1 12-11 10L82 142z', '#cf4a35')}${P('M196 26q10-4 12 8l14 122q1 12-11 10l-82-15c40-24 66-66 67-125z', '#a02e20', .55)}${P('M100 80l78-34 4 14-76 32z', '#ec9479', .7)}${P('M62 80q18-6 24 0l8 58q-2 8-24 8-22 0-30-24t22-42z', '#fbeed6')}${P('M88 144l22 4 10 40q0 10-12 10t-14-10z', '#7a5232')}${E(209, 96, 17, 71, '#fbeed6', -6)}${E(211, 96, 10, 55, '#87362a', -6)}`)
    + hairs(1106, 30, 140, 96, 44, 34, 8, '#ec9479', 16, .35, 2.6)],
  // an open book with a little world standing up from its pages
  popbook: [340, 270, () => g(`${shade(170, 252, 150, 10)}${P('M14 158q0-10 10-10h292q10 0 10 10v76q0 10-10 10H24q-10 0-10-10z', '#8562a6')}${P('M170 148h146q10 0 10 10v76q0 10-10 10H170z', '#5b3d7a', .55)}${P('M170 156C134 138 74 138 26 150v78c48-12 108-12 144 8z', '#fffaf0')}${P('M170 156c36-18 96-18 144-6v78c-48-12-108-12-144 8z', '#f3e6ca')}${P('M170 156c12-6 26-10 42-12-14 26-16 56-8 80-14 2-24 6-34 12z', '#cdb58f', .5)}`)
    + G(`${P('M40 190c34-34 92-40 130-22 38-18 96-12 130 22-34 12-88 14-130 24-42-10-96-12-130-24z', '#8fab5e')}${blades(1107, 90, 60, 280, 176, 206, '#6a8a42', 12, .55, 2.6)}${blades(1108, 40, 60, 280, 172, 202, '#bccf84', 11, .6, 2.6)}`)
    + G(`${treeP(74, 186, .56, 1109)}${pineP(272, 184, .52, 1110)}`) + at(108, 84, .84, G(house(74, 124, 1.05, '#f6e2b8', '#cf4a35', '#8e3826'))) + g(P('M262 30c-22-5-39 10-37 30 2 20 20 32 39 25-15-3-24-13-24-27 0-12 7-23 22-28z', '#f3cf6e')) + at(66, 18, .2, DECOR.star()) + at(128, 2, .14, DECOR.star())],
};

/* ---------- the theatre: 1280 x 800 ---------- */
const drape = (x, w, seed) => { const n = Math.round(w / 38), s = w / n;
  return P(`M${x} -40H${x + w}V640q${-s / 2} 26 ${-s} 0${`t${-s} 0`.repeat(n - 1)}z`, '#b8402f') + [...Array(n)].map((_, i) => P(`M${f1(x + i * s + s * .55)}-40h${f1(s * .4)}V${638 + (i % 2) * 6}h${f1(-s * .3)}z`, '#7f2518', .5) + L(`M${f1(x + i * s + s * .24)}-40V626`, '#de7a62', 7, .5)).join('') + hairs(seed, 90, x + w / 2, 300, w / 2 - 8, 330, 89, '#f0a58d', 34, .22, 4, 6); };
BG.stage = () => B(`${wash('s0', [[0, '#cfe0d2'], [.5, '#f5ecca'], [.72, '#f8dcb0']])}${skyBrush(1120, '#fff6e0', .32)}`)
  + `<g filter="url(#haze)">${E(640, 250, 330, 210, '#fff1c4', 0, .75)}</g>`
  + B(`${full('470C200 400 400 440 640 420S1060 390 1340 450', '#bccb98')}${treeline(1121, -40, 1330, x => 446 - 22 * Math.sin(x / 200 + 1) - 12 * Math.sin(x / 80), FAR)}${full('530C240 490 460 520 700 500S1080 490 1340 520', '#a3b877')}${blades(1122, 260, 100, 1180, 530, 620, '#839a58', 18, .5, 3.4)}${treeP(330, 560, .74, 1123)}${treeP(956, 556, .8, 1124)}${pineP(446, 540, .5, 1125)}${pineP(852, 536, .46, 1126)}`)
  + B(`${P('M-60 596H1340V860H-60z', '#c88f55')}${P('M-60 596H1340v22H-60z', '#8a5529')}${P('M-60 596H1340v8H-60z', '#eec084')}${L([660, 716, 780].map(y => `M-60 ${y}H1340`).join(''), '#8a5529', 5, .5)}${L([[180, 618, 660], [470, 618, 660], [800, 618, 660], [1100, 618, 660], [90, 660, 716], [360, 660, 716], [660, 660, 716], [980, 660, 716], [1210, 660, 716], [240, 716, 780], [560, 716, 780], [900, 716, 780], [1130, 716, 780]].map(([x, a, b]) => `M${x} ${a}V${b}`).join(''), '#8a5529', 4, .5)}${hairs(1127, 260, 640, 710, 740, 90, 0, '#9c6433', 70, .32, 4, 5)}${hairs(1128, 130, 640, 700, 740, 90, 0, '#ecc48e', 60, .4, 4, 5)}`)
  + `<g filter="url(#soft)">${E(640, 700, 430, 74, '#ffe9b8', 0, .5)}</g>`
  + B(`${drape(-50, 230, 1129)}${drape(1100, 230, 1130)}${L('M-50 420Q90 470 184 396M1096 396Q1190 470 1330 420', '#e9b53e', 13)}${[[178, 402], [1102, 402]].map(([x, y]) => E(x, y, 13, 13, '#e9b53e') + P(`M${x - 13} ${y + 8}h26l6 46h-38z`, '#c98f1f')).join('')}`)
  + B([...Array(9)].map((_, i) => P(`M${-20 + i * 148}-40h148v104q-74 66-148 0z`, i % 2 ? '#cf5a42' : '#b8402f') + L(`M${-14 + i * 148} 66q68 60 136 0`, '#efbf3c', 9)).join('') + hairs(1131, 120, 640, 20, 660, 44, 89, '#f0a58d', 24, .25, 4, 8));

// The same theatre for a phone held upright: 800 x 1280.
const TALL = `<defs>${paint('gouT', 'filterUnits="userSpaceOnUse" x="-60" y="-60" width="920" height="1400"', 9)}</defs>`, Tb = s => `<g filter="url(#gouT)">${s}</g>`;
BG.stagetall = () => TALL + Tb(`<g transform="translate(-240 0)">${wash('s1', [[0, '#cfe0d2'], [.32, '#f5ecca'], [.46, '#f8dcb0']]).replaceAll('height="920"', 'height="1400"')}${skyBrush(1140, '#fff6e0', .32)}</g>`)
  + `<g filter="url(#haze)">${E(400, 260, 250, 210, '#fff1c4', 0, .75)}</g>`
  + Tb(`<g transform="translate(-240 -36)">${full('470C200 400 400 440 640 420S1060 390 1340 450', '#bccb98')}${treeline(1141, -40, 1330, x => 446 - 22 * Math.sin(x / 200 + 1) - 12 * Math.sin(x / 80), FAR)}${full('530C240 490 460 520 700 500S1080 490 1340 520', '#a3b877')}${blades(1142, 220, 200, 1080, 530, 620, '#839a58', 18, .5, 3.4)}${treeP(406, 560, .6, 1143)}${treeP(884, 556, .64, 1144)}${pineP(488, 540, .46, 1145)}${pineP(800, 536, .42, 1146)}</g>`)
  + Tb(`${P('M-60 556H860V1400H-60z', '#c88f55')}${P('M-60 556H860v22H-60z', '#8a5529')}${P('M-60 556H860v8H-60z', '#eec084')}${L([630, 706, 784, 864, 948, 1034, 1124, 1216].map(y => `M-60 ${y}H860`).join(''), '#8a5529', 5, .5)}${L([[180, 578, 630], [520, 578, 630], [330, 630, 706], [680, 630, 706], [110, 706, 784], [470, 706, 784], [300, 784, 864], [640, 784, 864], [160, 864, 948], [540, 864, 948], [360, 948, 1034], [720, 948, 1034], [90, 1034, 1124], [460, 1034, 1124], [260, 1124, 1216], [620, 1124, 1216], [420, 1216, 1290]].map(([x, a, b]) => `M${x} ${a}V${b}`).join(''), '#8a5529', 4, .5)}${hairs(1147, 330, 400, 920, 460, 350, 0, '#9c6433', 70, .32, 4, 5)}${hairs(1148, 170, 400, 920, 460, 350, 0, '#ecc48e', 60, .4, 4, 5)}`)
  + `<g filter="url(#soft)">${E(400, 660, 310, 66, '#ffe9b8', 0, .5)}</g>`
  + Tb(`${drape(-90, 176, 1149)}${drape(714, 176, 1150)}${L('M-50 420Q40 452 90 396M710 396Q760 452 850 420', '#e9b53e', 13)}${[[86, 402], [714, 402]].map(([x, y]) => E(x, y, 13, 13, '#e9b53e') + P(`M${x - 13} ${y + 8}h26l6 46h-38z`, '#c98f1f')).join('')}`)
  + Tb([...Array(6)].map((_, i) => P(`M${-44 + i * 148}-40h148v104q-74 66-148 0z`, i % 2 ? '#cf5a42' : '#b8402f') + L(`M${-38 + i * 148} 66q68 60 136 0`, '#efbf3c', 9)).join('') + hairs(1151, 80, 400, 20, 420, 44, 89, '#f0a58d', 24, .25, 4, 8));

/* ---------- on every map: a small theatre on its own island ---------- */
MAPS.play = () => ground() + G(`${shade(166, 206, 92, 9)}${P('M74 62h182v138H74z', '#a56c39')}${P('M222 62h34v138h-34z', '#7a4c1c', .5)}${P('M58 194h214v18H58z', '#c98a4e')}${P('M58 204h214v9H58z', '#7d4c22')}`)
  + g(`${P('M90 76h150v118H90z', '#fbe3ae')}${P('M90 150q74-30 150 0v44H90z', '#a3b877')}`) + `<g filter="url(#soft)">${E(165, 128, 44, 34, '#fff6d2', 0, .9)}</g>`
  + inside('M90 76h150v118H90z', at(112, 98, .33, layer(A.bear.body + A.bear.head + E(136, 116, 7, 8, '#33261f') + E(222, 113, 7, 8, '#33261f') + L('M180 148v12M180 160q-10 14-24 8M180 160q12 13 25 5', '#33261f', 5))))
  + G(`${P('M86 72h36q-2 74-36 126zM244 72h-36q2 74 36 126z', '#cf4a35')}${P('M98 72h9q-2 70-19 110V150zM232 72h-9q2 70 19 110V150z', '#8e2a1c', .5)}${[0, 1, 2, 3, 4].map(i => P(`M${74 + i * 36.6} 58h36.6v18q-18 18-36.6 0z`, i % 2 ? '#fbeed6' : '#cf4a35')).join('')}${P('M62 62L165 14l103 48z', '#5f9a93')}${P('M165 14l103 48h-52z', '#3b6f6a', .6)}${L('M62 62h206', '#c98a3e', 7)}`) + at(143, 14, .19, DECOR.star()) + G(flower(40, 182, 9, 'coral') + flower(292, 178, 9, 'white') + flower(284, 200, 8, 'gold'));

/* ================= names ================= */
for (const k in STAGEPROP) ASSETS[k] = [STAGEPROP[k][0], STAGEPROP[k][1], 1.7, .86, STAGEPROP[k][2]];
for (const k in COLORS) ASSETS[`pot-${k}`] = [200, 200, 1.7, .86, () => POT(k)];
ASSETS['bg-stage'] = [1280, 800, 1.5, .8, BG.stage];
ASSETS['bg-stagetall'] = [800, 1280, 1.4, .8, BG.stagetall];
ASSETS['map-play'] = [330, 264, 2.4, .86, MAPS.play];
