'use strict';
// The theatres of map 2 to 4: a stage by the sea, one in a tent and one in the castle, each wide and tall,
// their small houses for the map, the pictures of their shows and a few props.
// Every stage keeps the measures of the first one (gouache-stage.js): the floor starts at 596 (tall: 556),
// the curtains are 180 wide (tall: 86), so all games stand right on every stage.

/* ---------- what all stages have ---------- */
// cols: [cloth, every other fold, dark, light]
const folds = (x, w, seed, [a, b, d, l], end = 640) => { const n = Math.max(2, Math.round(w / 44)), s = w / n;
  return [...Array(n)].map((_, i) => P(`M${f1(x + i * s - .5)}-40h${f1(s + 1)}V${end}q${f1(-s / 2)} 26 ${f1(-s - 1)} 0z`, i % 2 ? b : a) + P(`M${f1(x + i * s + s * .62)}-40h${f1(s * .34)}V${end + (i % 2) * 6}h${f1(-s * .24)}z`, d, .38) + L(`M${f1(x + i * s + s * .26)}-40V${end - 14}`, l, 7, .45)).join('') + hairs(seed, 90, x + w / 2, 300, w / 2 - 8, 330, 89, l, 34, .24, 4, 6); };
const tieBacks = (tall, c, d) => (tall ? L('M-50 420Q40 452 90 396M710 396Q760 452 850 420', c, 13) : L('M-50 420Q90 470 184 396M1096 396Q1190 470 1330 420', c, 13))
  + (tall ? [86, 714] : [178, 1102]).map(x => E(x, 402, 13, 13, c) + P(`M${x - 13} 410h26l6 46h-38z`, d)).join('');
const scallops = (tall, [a, b], cord, seed, l) => { const n = tall ? 6 : 9, x0 = tall ? -44 : -20;
  return [...Array(n)].map((_, i) => P(`M${x0 + i * 148}-40h148v104q-74 66-148 0z`, i % 2 ? b : a) + L(`M${x0 + 6 + i * 148} 66q68 60 136 0`, cord, 9)).join('') + hairs(seed, tall ? 80 : 120, tall ? 400 : 640, 20, tall ? 420 : 660, 44, 89, l, 24, .25, 4, 8); };
// The curtains and the cloth above them.
const dressed = (tall, seed, cols, [cord, tassel]) => (tall ? folds(-90, 176, seed, cols) + folds(714, 176, seed + 1, cols) : folds(-50, 230, seed, cols) + folds(1100, 230, seed + 1, cols)) + tieBacks(tall, cord, tassel);
const ROWS = { wide: [660, 716, 780], tall: [630, 706, 784, 864, 948, 1034, 1124, 1216] };
const boards = (tall, seed, [m, d, l]) => { const y = tall ? 556 : 596, W = tall ? 860 : 1340, rows = tall ? ROWS.tall : ROWS.wide, r = rnd(seed);
  const joints = [y + 22, ...rows].map((a, i, all) => { let s = ''; for (let x = 40 + r() * 200; x < W; x += 260 + r() * 120) s += `M${f1(x)} ${a}V${all[i + 1] || (tall ? 1300 : 830)}`; return s; }).join('');
  return `${P(`M-60 ${y}H${W}V${tall ? 1400 : 860}H-60z`, m)}${P(`M-60 ${y}H${W}v22H-60z`, d)}${P(`M-60 ${y}H${W}v8H-60z`, l)}${L(rows.map(v => `M-60 ${v}H${W}`).join(''), d, 5, .5)}${L(joints, d, 4, .5)}`
    + hairs(seed + 1, tall ? 330 : 260, tall ? 400 : 640, tall ? 920 : 710, tall ? 460 : 740, tall ? 350 : 90, 0, d, 70, .3, 4, 5) + hairs(seed + 2, tall ? 170 : 130, tall ? 400 : 640, tall ? 920 : 700, tall ? 460 : 740, tall ? 350 : 90, 0, l, 60, .4, 4, 5); };
const tallWash = (id, stops) => wash(id, stops).replaceAll('height="920"', 'height="1400"');
const lit = (tall, c = '#ffe9b8', o = .5) => `<g filter="url(#soft)">${tall ? E(400, 660, 310, 66, c, 0, o) : E(640, 700, 430, 74, c, 0, o)}</g>`;
const starfish = (x, y, s, c, r = 0) => at(x, y, s, [0, 72, 144, 216, 288].map(a => `<g transform="rotate(${a})">${P('M-9 2Q0-52 9 2z', c)}</g>`).join('') + E(0, 0, 9, 9, c) + E(0, -20, 2.4, 2.4, '#fff', 0, .6) + E(0, 0, 3, 3, '#fff', 0, .6), r);
const shell = (x, y, s = 1, c = '#f3d2bb') => at(x, y, s, P('M-22 0q4-34 22-36 18 2 22 36-22 12-44 0z', c) + L('M0-32v36M-9-28l-5 32M9-28l5 32', '#cf9279', 3));

/* ---------- map 2: by the sea, with a red carpet to walk on ---------- */
const SAIL = ['#fbf0da', '#5f93b8', '#37678f', '#ffffff'];
const seaView = () => `<g filter="url(#haze)">${E(640, 210, 260, 150, '#fff0be', 0, .85)}</g>` + B(E(780, 210, 52, 51, '#f8c65c'))
  + B(`${full('340H1340', '#6fb0ac')}${hairs(1701, 220, 640, 400, 740, 60, 0, '#4f908e', 66, .38, 5, 6)}${hairs(1702, 150, 640, 396, 740, 56, 0, '#cfeae0', 56, .5, 4, 6)}${P('M860 340l30-24 50-6 40 14 40 16z', '#8fa571')}${at(440, 340, .36, `${P('M-90-40h180c-10 30-30 40-50 40h-80c-20 0-40-10-50-40z', '#cf4a35')}${L('M0-40v-130', '#6b4527', 9)}${P('M8-166c50 30 70 70 74 116H8z', '#fbeed6')}`)}`)
  + B(`${full('470C140 446 340 500 560 476S980 452 1340 482', '#d5ede2', .9)}${full('486C140 462 340 516 560 492S980 468 1340 498', '#dcb97c')}${full('510C140 488 340 540 560 516S980 492 1340 522', '#efd39c')}${hairs(1703, 200, 640, 560, 740, 50, 2, '#cfa968', 30, .4, 4, 24)}${hairs(1704, 120, 640, 552, 740, 46, 2, '#fbecc6', 26, .55, 4, 24)}`);
const carpet = tall => { const [y, a, b, h] = tall ? [540, 78, 250, 780] : [566, 84, 300, 300], x = tall ? 400 : 640, W = y + h;
  return P(`M${x - a} ${y}h${2 * a}L${x + b} ${W}H${x - b}z`, '#cf5a42') + P(`M${x + a * .4} ${y}h${a * .6}L${x + b} ${W}h${-b * .5}z`, '#a02e20', .35) + L(`M${x - a + 8} ${y}L${x - b + 20} ${W}M${x + a - 8} ${y}L${x + b - 20} ${W}`, '#f7dc8c', 9) + hairs(1706, tall ? 150 : 80, x, y + h * .5, a * 1.3, h * .46, 86, '#ec9479', 26, .35, 4, 14); };
const shore = tall => (tall ? TALL + Tb(`<g transform="translate(-240 0)">${tallWash('q1', [[0, '#a9d3d6'], [.22, '#e9ecd2'], [.36, '#fbe2b0']])}${skyBrush(1700, '#fff6e0', .36)}</g>`) + `<g transform="translate(-240 -36)">${seaView()}</g>` : B(`${wash('q0', [[0, '#a9d3d6'], [.36, '#e9ecd2'], [.56, '#fbe2b0']])}${skyBrush(1700, '#fff6e0', .36)}`) + seaView())
  + (tall ? Tb : B)(tall ? palm(166, 566, .92) + at(636, 0, 1, `<g transform="scale(-1 1)">${palm(0, 566, .86)}</g>`) : palm(262, 604, 1.1) + at(1020, 0, 1, `<g transform="scale(-1 1)">${palm(0, 604, 1.02)}</g>`))
  + (tall ? Tb : B)(boards(tall, 1707, ['#e3c48f', '#a97a45', '#fbe6b8'])) + lit(tall) + (tall ? Tb : B)(carpet(tall))
  + (tall ? Tb : B)((tall ? [[120, 640, .8], [672, 636, .8], [96, 860, 1], [710, 900, 1]] : [[330, 640, .8], [950, 640, .8], [250, 752, 1.1], [1030, 752, 1.1]]).map(([x, y, s], i) => (i % 2 ? shell(x, y, s) : starfish(x, y - 12, s * .8, '#e58167', 12))).join(''))
  + (tall ? Tb : B)(dressed(tall, 1710, SAIL, ['#e9b53e', '#c98f1f']) + scallops(tall, ['#5f93b8', '#fbf0da'], '#efbf3c', 1712, '#ffffff') + (tall ? [30, 178, 326, 474, 622, 770] : [54, 202, 350, 498, 646, 794, 942, 1090, 1238]).map((x, i) => starfish(x, 62, .62, i % 2 ? '#e58167' : '#f0c04a', i * 9)).join(''));

/* ---------- map 3: inside a big tent, evening light ---------- */
const PLUM = ['#7c5a9a', '#6a4a86', '#3f2a58', '#c3a4d6'];
const tentWall = tall => { const x = tall ? 400 : 640, n = 17, w = tall ? 1500 : 2300, y = tall ? 570 : 610;
  return '<rect x="-60" y="-60" width="1400" height="760" fill="#efc988"/>' + [...Array(n)].map((_, i) => P(`M${x} -260L${f1(x - w / 2 + i * w / n)} ${y}h${f1(w / n + 1)}z`, i % 2 ? '#e9b765' : '#f7e3b4')).join('') + hairs(1720, 170, x, 250, w / 2, 300, 88, '#fff1cf', 60, .3, 6, 16) + hairs(1721, 130, x, 300, w / 2, 280, 88, '#b9793a', 50, .22, 6, 16); };
const glowLamp = (x, y, s, k) => `<g filter="url(#haze)">${E(x, y + 40 * s, 74 * s, 70 * s, '#ffdf8e', 0, .8)}</g>` + at(x, y, s, `${L('M0-24V6', '#5b3a20', 5)}${P('M-22 6h44l8 12h-60z', '#8a5529')}${P('M-30 18h60q12 30 0 62h-60q-12-32 0-62z', COLORS[k][0])}${P('M8 18h22q12 30 0 62H4q18-28 4-62z', COLORS[k][1], .45)}${E(-10, 46, 9, 20, '#fff4cf', 0, .75)}${P('M-24 80h48l-6 11h-36z', '#8a5529')}`);
const bigTent = tall => (tall ? TALL : '') + (tall ? Tb : B)(tentWall(tall)) + `<g filter="url(#haze)">${tall ? E(400, 330, 280, 220, '#fff3cf', 0, .7) : E(640, 320, 400, 230, '#fff3cf', 0, .7)}</g>`
  + (tall ? Tb : B)(tall ? P('M-60 512Q400 540 860 512V570H-60z', '#a5673a') + L('M-60 512Q400 540 860 512', '#f0c27c', 7) : P('M-60 540Q640 574 1340 540V620H-60z', '#a5673a') + L('M-60 540Q640 574 1340 540', '#f0c27c', 8))
  + (tall ? Tb : B)(boards(tall, 1723, ['#b9794a', '#74452a', '#e6ae76'])) + lit(tall, '#ffe9b8', .4)
  + (tall ? Tb : B)((tall ? [[400, 760, 330, 118], [400, 758, 286, 100], [400, 756, 232, 78]] : [[640, 712, 470, 88], [640, 710, 414, 74], [640, 708, 340, 58]]).map(([x, y, a, b], i) => E(x, y, a, b, ['#6a4a86', '#efc66a', '#8d6bab'][i])).join('') + hairs(1726, 130, tall ? 400 : 640, tall ? 756 : 708, tall ? 210 : 310, tall ? 66 : 48, 4, '#c3a4d6', 24, .4, 3.4, 20))
  + (tall ? Tb : B)(L(tall ? 'M70 150Q400 258 730 150' : 'M150 130Q640 268 1130 130', '#5b3a20', 6)) + (tall ? [[170, 176, .82, 'red'], [324, 200, .82, 'green'], [476, 200, .82, 'yellow'], [630, 176, .82, 'blue']] : [[270, 164, 1, 'red'], [452, 192, 1, 'green'], [640, 201, 1, 'yellow'], [828, 192, 1, 'blue'], [1010, 164, 1, 'red']]).map(([x, y, s, k]) => (tall ? Tb : B)(glowLamp(x, y + 20, s, k))).join('')
  + (tall ? Tb : B)(dressed(tall, 1727, PLUM, ['#efc66a', '#c98f1f']) + scallops(tall, ['#7c5a9a', '#efc66a'], '#fbe6b8', 1729, '#fbe9ff') + (tall ? [104, 400, 696] : [128, 424, 720, 1016]).map(x => at(x - 26, 6, .22, DECOR.star())).join(''));

/* ---------- map 4: a hall of the castle ---------- */
const ROYAL = ['#4f7fae', '#416f9e', '#234b73', '#a9cbe4'];
const stones = (seed, x0, x1, y1) => { const r = rnd(seed); let s = '', q = ''; for (let y = -30, i = 0; y < y1; y += 62, i++) { q += `M${x0} ${y}H${x1}`; for (let x = x0 + (i % 2) * 58; x < x1; x += 118) { q += `M${x} ${y}v62`; if (r() < .32) s += P(`M${x + 5} ${y + 5}h108v52h-108z`, r() < .5 ? '#d9bf92' : '#f6e8cb', .7); } } return s + L(q, '#c7a877', 4, .6); };
const arch = (x, w, h, y = 500) => { const d = `M${x - w / 2} ${y}V${y - h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y}z`;
  return P(`M${x - w / 2 - 15} ${y + 12}V${y - h + w / 2}a${w / 2 + 15} ${w / 2 + 15} 0 0 1 ${w + 30} 0V${y + 12}z`, '#b8935f') + P(d, '#bcdbe4') + inside(d, P(`M${x - w} ${y - 90}q${w * .5}-40 ${w} -6t${w} 0V${y}H${x - w}z`, '#bccb98') + P(`M${x - w} ${y - 40}q${w * .6}-34 ${w} -4t${w} 0V${y}H${x - w}z`, '#97b066') + hairs(1730 + x, 34, x, y - h * .6, w / 2, h * .3, 2, '#fff6e6', 44, .55, 7, 8) + treeP(x + w * .2, y - 26, .34, 1731 + x)) + L(`M${x} ${y - h}V${y}M${x - w / 2} ${y - h * .44}h${w}`, '#f3e3c2', 8) + P(`M${x - w / 2 - 24} ${y}h${w + 48}v18h${-w - 48}z`, '#d9bf92'); };
const banner = (x, y, s, c, d, inner) => at(x, y, s, `${L('M-44 0h88', '#8a5529', 9)}${P('M-36 2h72v150l-36-30-36 30z', c)}${P('M12 2h24v150l-20-17q10-60-4-133z', d, .5)}${inner}`);
const crownAt = (x, y, s) => at(x, y, s, `${P('M-52 30l-10-62 32 26L0-46l30 40 32-26-10 62z', '#efbf3c')}${P('M18-22L30-6l32-26-10 62H10q20-24 8-52z', '#c98f1f', .55)}${P('M-54 26h108v16h-108z', '#d9a23a')}${E(-62, -34, 7, 7, '#cf4a35')}${E(0, -48, 8, 8, '#5f93b8')}${E(62, -34, 7, 7, '#cf4a35')}${E(0, 6, 8, 9, '#cf4a35')}`);
const tiles = tall => { const y = tall ? 556 : 596, W = tall ? 860 : 1340, x = tall ? 400 : 640, rows = tall ? [578, 612, 654, 706, 770, 850, 950, 1080, 1250, 1420] : [618, 640, 670, 712, 768, 860], n = 14; let s = '';
  const X = (i, v) => x + (i - n / 2) * (tall ? 62 : 96) * (1 + (v - rows[0]) / (tall ? 420 : 260));
  for (let j = 0; j < rows.length - 1; j++) for (let i = -8; i < n + 8; i++) if ((i + j) % 2) { const [a, b] = [rows[j], rows[j + 1]]; if (X(i + 1, b) > -80 && X(i, b) < W + 40) s += P(`M${f1(X(i, a))} ${a}H${f1(X(i + 1, a))}L${f1(X(i + 1, b))} ${b}H${f1(X(i, b))}z`, '#d8a583'); }
  return P(`M-60 ${y}H${W}V${tall ? 1430 : 870}H-60z`, '#f3e0bd') + s + P(`M-60 ${y}H${W}v22H-60z`, '#b8935f') + P(`M-60 ${y}H${W}v8H-60z`, '#f7ead0') + hairs(1740, tall ? 260 : 170, x, tall ? 920 : 720, tall ? 460 : 740, tall ? 340 : 90, 0, '#fff8e6', 50, .4, 4, 6) + hairs(1741, tall ? 200 : 130, x, tall ? 920 : 720, tall ? 460 : 740, tall ? 340 : 90, 0, '#a9744f', 50, .2, 4, 6); };
const court = tall => (tall ? TALL : '') + (tall ? Tb : B)(`<rect x="-60" y="-60" width="1400" height="760" fill="#ecd8b0"/>${stones(1742, -60, tall ? 860 : 1340, tall ? 560 : 600)}${hairs(1743, 200, tall ? 400 : 640, 280, 740, 300, 4, '#fff6e0', 34, .35, 5, 20)}`)
  + `<g filter="url(#haze)">${tall ? E(400, 300, 260, 200, '#fff3cf', 0, .6) : E(640, 300, 380, 220, '#fff3cf', 0, .6)}</g>`
  + (tall ? Tb : B)(tall ? arch(400, 190, 330, 500) + arch(196, 110, 250, 500) + arch(604, 110, 250, 500) : arch(640, 230, 350, 520) + arch(380, 140, 270, 520) + arch(900, 140, 270, 520))
  + (tall ? Tb : B)((tall ? [[296, 176, .78], [504, 176, .78]] : [[492, 160, 1], [788, 160, 1]]).map(([x, y, s], i) => banner(x, y, s, i ? '#cf5a42' : '#8562a6', i ? '#8e3a2a' : '#4c3164', i ? at(-22, 40, .18, P(heartP, '#fbeed6')) : at(-25, 38, .21, DECOR.star()))).join(''))
  + (tall ? Tb : B)(tiles(tall)) + lit(tall, '#fff0c8', .55)
  + (tall ? Tb : B)(dressed(tall, 1745, ROYAL, ['#efbf3c', '#c98f1f']) + scallops(tall, ['#4f7fae', '#7fa8cc'], '#efbf3c', 1747, '#e6f2fa') + (tall ? crownAt(400, 52, .8) : crownAt(646, 52, .9)));

/* ---------- the houses on the maps ---------- */
const flagOn = (x, y, c) => L(`M${x} ${y}v-30`, '#6b4527', 5) + P(`M${x} ${y - 30}l28 8-28 9z`, c);
const boothOf = ({ wall, wallD, sky, floor, cols, roof, roofD, top, trim }) => G(`${shade(166, 206, 92, 9)}${P('M74 62h182v138H74z', wall)}${P('M222 62h34v138h-34z', wallD, .5)}${P('M58 194h214v18H58z', trim[0])}${P('M58 204h214v9H58z', trim[1])}`)
  + g(`${P('M90 76h150v118H90z', sky)}${floor}`) + `<g filter="url(#soft)">${E(165, 124, 44, 34, '#fff6d2', 0, .85)}</g>`
  + '%STAR%' + G(`${P('M86 72h36q-2 74-36 126zM244 72h-36q2 74 36 126z', cols[0])}${P('M98 72h9q-2 70-19 110V150zM232 72h-9q2 70 19 110V150z', cols[2], .5)}${[0, 1, 2, 3, 4].map(i => P(`M${74 + i * 36.6} 58h36.6v18q-18 18-36.6 0z`, i % 2 ? cols[1] : cols[0])).join('')}${roof ? P('M62 62L165 14l103 48z', roof) + P('M165 14l103 48h-52z', roofD, .6) : ''}${top}`);
const actor = (who, eyesAt, x, y, s, extra = '') => inside('M90 70h150v124H90z', at(x, y, s, layer(A[who].body + A[who].head + eyesAt + extra)));
const HOUSES = {
  shore: () => ground('#efd39c', '#cfa968', '#fbecc6') + G(palm(44, 176, .52)) + boothOf({ wall: '#dcb97c', wallD: '#a97a45', sky: '#bfe0de', floor: P('M90 138h150v18H90z', '#6fb0ac') + P('M90 154h150v40H90z', '#efd39c') + P('M150 152h30l26 42h-82z', '#cf5a42'), cols: ['#5f93b8', '#fbf0da', '#37678f'], roof: '#fbf0da', roofD: '#5f93b8', top: P('M130 30.500L165 14l35 16.500L186 62h-42z', '#5f93b8') + L('M62 62h206', '#c98a3e', 7), trim: ['#e3c48f', '#a97a45'] }).replace('%STAR%', actor('rabbit', FACE_STILL.rabbit, 112, 84, .32))
    + starfish(165, 34, .5, '#e58167') + G(starfish(70, 224, .42, '#f0c04a', 14) + shell(272, 224, .7)) + G(umbrella(288, 184, .3)),
  tent: () => ground('#d9b26a', '#a97a3f', '#f3d796') + G(`${shade(166, 210, 116, 9)}${P('M165 18C140 60 84 96 40 108l14 100h222l14-100C246 96 190 60 165 18z', '#7c5a9a')}${P('M165 18c-14 40-42 74-66 92l-4 98h42l6-100zM165 18c14 40 42 74 66 92l4 98h-42l-6-100z', '#efc66a')}${P('M165 18c25 42 81 78 125 90l-14 100h-46q26-90-65-190z', '#3f2a58', .32)}${P('M34 104q22 24 44 0 22 24 44 0 22 24 43 0 22 24 43 0 22 24 44 0 22 24 44 0l-4 16q-20 14-40 0-22 16-44 0-22 16-43 0-22 16-44 0-22 16-43 0-20 14-40 0z', '#fbf0da')}`) + hairs(1750, 60, 165, 120, 90, 70, 80, '#fbe9ff', 18, .3, 3)
    + g(P('M112 208v-50q0-38 53-38t53 38v50z', '#5b3a20') + P('M120 206v-46q0-32 45-32t45 32v46z', '#fff0c0')) + `<g filter="url(#soft)">${E(165, 160, 34, 30, '#fffbe6', 0, .9)}</g>` + G(at(136, 134, .16, SHADOW_CAT())) + G(flagOn(165, 36, '#cf4a35')) + at(151, 62, .13, DECOR.star()) + G(flower(34, 196, 9, 'coral') + flower(300, 196, 9, 'white')),
  court: () => ground('#a3b866') + G(`${shade(166, 210, 116, 9)}${tower(34, 84, 44, 124, '#efdcb8', '#c2a06e')}${tower(252, 84, 44, 124, '#e8d2aa', '#b8935f')}${cone(34, 86, 44, 52, '#cf5a42', '#8e3a2a')}${cone(252, 86, 44, 52, '#cf5a42', '#8e3a2a')}${P('M50 116h12v24H50zM268 116h12v24h-12z', '#5b4436')}`)
    + boothOf({ wall: '#f3e3c2', wallD: '#c9a97a', sky: '#f7e3b4', floor: P('M90 160h150v34H90z', '#d8a583'), cols: ['#4f7fae', '#efbf3c', '#234b73'], roof: '', roofD: '', top: P('M66 62V34h20v12h20V34h20v12h20V34h38v12h20V34h20v12h20V34h20v28z', '#f7ead0') + L('M66 62h198', '#b98f5a', 6), trim: ['#e6cfa4', '#a9825a'] }).replace('%STAR%', g(L('M140 76v28M188 76v28M164 74v20', '#8a5529', 2.4)) + actor('cat', FACE_STILL.cat, 114, 88, .3)) + crownAt(165, 32, .34) + G(flower(28, 206, 9, 'gold') + flower(304, 204, 9, 'coral')),
};

/* ---------- the pictures of the shows, and props ---------- */
const SHADOW_CAT = () => P('M60 380C40 300 60 220 100 190 60 150 60 90 72 20c24 8 46 26 60 44 30-10 66-10 96 0 14-18 36-36 60-44 12 70 12 130-28 170 40 30 60 110 40 190z', '#3a2a26') + L('M300 350c60-20 70-100 20-140', '#3a2a26', 30);
const hanger = (x, y, s, inner) => at(x, y, s, L('M120-6c0-22 24-16 16 0-6 10-16 8-16 22L60 50h120L120 16', '#8a5529', 9) + inner);
const SHOWPROP = {
  // a clothes rail with a coat, a hat and a scarf
  wardrobe: [340, 300, () => g(`${shade(170, 288, 130, 9)}${L('M44 54v226M296 54v226M20 284h50M270 284h50', '#a56c39', 14)}${L('M26 54h288', '#c98a4e', 16)}${L('M30 49h280', '#eec084', 4, .8)}${E(24, 54, 12, 12, '#e9b53e')}${E(316, 54, 12, 12, '#e9b53e')}`) + at(52, 58, .74, dyed('coat', 'blue')) + at(176, 70, .56, dyed('hat', 'red')) + at(180, 160, .5, dyed('scarf', 'yellow')) + at(140, -2, .24, DECOR.star())],
  // a small lit cloth with a shadow on it
  shadowbox: [340, 300, () => g(`${shade(170, 288, 130, 9)}${L('M36 24v262M304 24v262', '#8a5529', 16)}${P('M44 36h252v206q-126 16-252 0z', '#fff2cc')}`) + `<g filter="url(#soft)">${E(170, 140, 96, 84, '#fffdf0', 0, .95)}</g>` + g(P('M44 36h252v18q-126 14-252 0z', '#d9b26a', .5) + L('M22 28h296', '#c98a4e', 16) + L('M26 23h288', '#eec084', 4, .8)) + G(at(98, 74, .43, SHADOW_CAT())) + g(L('M60 246q110 14 220 0', '#c9a05e', 5, .7)) + g(`${P('M18 262h60l10 24H8z', '#6a4a86')}${E(48, 252, 19, 19, '#efbf3c')}${E(43, 247, 6, 6, '#fff6d8')}`)],
  // a wooden cross with a cat on its strings
  puppets: [340, 300, () => g(L('M128 40L96 200M212 40l32 160M170 38v60', '#8a6a48', 3.4)) + at(66, 84, .54, layer(A.cat.body + A.cat.head + FACE_STILL.cat)) + g(`${L('M100 34h140', '#c98a4e', 17)}${L('M170 14v44', '#a56c39', 17)}${L('M104 29h132', '#eec084', 4, .8)}${[106, 170, 234].map(x => E(x, 36, 5, 5, '#6b4527')).join('')}`)],
  // what a puppet hangs on
  cross: [300, 110, () => g(`${L('M26 62h248', '#c98a4e', 24)}${L('M30 54h240', '#eec084', 5, .8)}${L('M60 72h208', '#8a5529', 5, .5)}${L('M150 22v72', '#a56c39', 25)}${L('M143 24v66', '#d9a565', 5, .7)}${[36, 150, 264].map(x => E(x, 66, 7, 7, '#6b4527')).join('')}`)],
  // a rail with two bars for the clothes of the fashion show
  rail: [580, 500, () => G(`${shade(290, 482, 250, 11)}${L('M34 26v444M546 26v444', '#a56c39', 20)}${L('M28 30v436M540 30v436', '#d9a565', 5, .7)}${L('M4 474h62M514 474h62', '#8a5529', 17)}${L('M16 30h548', '#c98a4e', 21)}${L('M22 23h536', '#eec084', 5, .85)}${L('M34 248h512', '#b98048', 17)}${L('M40 242h500', '#eec084', 4, .7)}${[[14, 30], [566, 30]].map(([x, y]) => E(x, y, 15, 15, '#e9b53e') + E(x - 5, y - 5, 5, 5, '#fff6d8')).join('')}`) + starfish(290, 26, .62, '#e58167', 8)],
  // the big cloth for the shadows
  screen: [860, 560, () => B(`${shade(430, 540, 380, 12)}${L('M44 30v506M816 30v506', '#8a5529', 26)}${L('M37 34v496M809 34v496', '#c98a4e', 6, .7)}${P('M58 46h744v432q-372 34-744 0z', '#fbe9bd')}`) + inside('M58 46h744v432q-372 34-744 0z', `<g filter="url(#wide)">${E(430, 262, 330, 200, '#fffbea', 0, .95)}</g>`)
    + B(`${hairs(1760, 150, 430, 260, 350, 200, 88, '#f0d08c', 50, .22, 5, 10)}${P('M58 46h744v26q-372 26-744 0z', '#d9b26a', .45)}${L('M58 478q372 34 744 0', '#e0bb74', 8, .8)}${L('M14 36h832', '#c98a4e', 28)}${L('M20 28h820', '#eec084', 6, .8)}${E(14, 36, 19, 19, '#e9b53e')}${E(846, 36, 19, 19, '#e9b53e')}${[...Array(9)].map((_, i) => L(`M${82 + i * 87} 26v36`, '#fbf0da', 9)).join('')}`)],
};

/* ================= names ================= */
for (const [k, f] of Object.entries({ shore, tent: bigTent, court })) {
  ASSETS[`bg-${k}`] = [1280, 800, 1.5, .8, () => f(false)];
  ASSETS[`bg-${k}tall`] = [800, 1280, 1.4, .8, () => f(true)];
  ASSETS[`map-${k}`] = [330, 264, 2.4, .86, HOUSES[k]];
}
for (const k in SHOWPROP) ASSETS[k] = [SHOWPROP[k][0], SHOWPROP[k][1], k === 'screen' ? 1.3 : 1.7, .84, SHOWPROP[k][2]];
