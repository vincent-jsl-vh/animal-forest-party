'use strict';
// Puts the painted pictures (img/*.webp, baked from tools/gouache.js) on screen.
// Faces, lights and other moving parts are small SVG layers on top of the paint.

const IMG = n => `img/${n}.webp`;
const pic = (n, cls = '') => { const d = dyeOf(n); return d ? svg(d.w, d.h, dyedImage(d, n, d.w, d.h), cls) : `<img class="art ${cls}" src="${IMG(n)}" alt="" draggable="false">`; };
const svg = (w, h, inner, cls = '') => `<svg class="art ${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${inner}</svg>`;
const plainImage = (n, w, h, cls, x, y, more = '') => `<image class="${cls}" href="${IMG(n)}" x="${x}" y="${y}" width="${w}" height="${h}"${more}/>`;
const image = (n, w, h, cls = '', x = 0, y = 0) => { const d = dyeOf(n); return d ? `<g class="${cls}">${dyedImage(d, n, w, h, x, y)}</g>` : plainImage(n, w, h, cls, x, y); };
const line = (d, c, w = 4, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;
const shape = (d, c, o = 1) => `<path d="${d}" fill="${c}" opacity="${o}"/>`;
const oval = (x, y, rx, ry, c, o = 1, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${o}" ${extra}/>`;

// "car-blue" and "wear-hat-green" are not stored: one picture is recoloured on screen by a filter (js/dyes.js), with the
// parts that keep their colour on top. A filter also works when the page is opened by a double click, a canvas does not.
function dyeOf(n) {
  const at = n.lastIndexOf('-'), d = at > 0 && DYES[n.slice(0, at)], k = n.slice(at + 1);
  return d && d.to[k] ? { w: d.w, h: d.h, from: d.from, keep: d.keep && d.keep.includes(k) ? `${n.slice(0, at)}-keep` : '' } : null;
}
const dyedImage = (d, n, w, h, x = 0, y = 0) => plainImage(d.from, w, h, '', x, y, ` filter="url(#dye-${n})"`) + (d.keep ? plainImage(d.keep, w, h, '', x, y) : '');
const picturesOf = n => { const d = dyeOf(n); return d ? [d.from, d.keep].filter(Boolean) : [n]; };
document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(DYES).flatMap(([t, d]) => Object.entries(d.to).map(([k, m]) =>
  `<filter id="dye-${t}-${k}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix values="${m.map(([r, g, b, o]) => `${r} ${g} ${b} 0 ${o}`).join(' ')} 0 0 0 1 0"/></filter>`)).join('')}</svg>`);

const INK = '#33261f';
const PAINT = {
  red: ['#cf4a35', '#a02e20', '#ec9479'],
  blue: ['#4f86b4', '#2f5f8b', '#9bc2df'],
  yellow: ['#efbf3c', '#c98f1f', '#fbe391'],
  green: ['#6f9d4c', '#4b7431', '#b1cf8c'],
  purple: ['#8562a6', '#5b3d7a', '#c1a5d6'],
};

/* ---------- animals: 345 x 405 ---------- */
// Classes on a wrapper choose the face: is-happy, is-sleepy, is-open, is-yawning.
const dotEye = r => (x, y) => oval(x, y, r, r * 1.1, INK) + oval(x - r * 0.3, y - r * 0.38, r * 0.3, r * 0.3, '#fff');
const catEye = (x, y) => oval(x, y, 9, 11, '#8fae5c') + oval(x, y + 1, 4, 9.4, INK) + oval(x - 2, y - 3, 1.9, 1.9, '#fff');
const FACES = {
  bear: { eye: dotEye(6), at: [[136, 116], [222, 113]], mouth: [180, 158, 20], smile: 'M180 148v12M180 160q-10 14-24 8M180 160q12 13 25 5' },
  cat: { eye: catEye, at: [[134, 134], [228, 132]], lids: 'M123 127q10-9 22-3M239 124q-10-8-22-1', mouth: [180, 170, 18], smile: 'M180 162v10M180 172q-10 12-22 4M180 172q12 11 23 3' },
  rabbit: { eye: dotEye(6.6), at: [[138, 148], [224, 146]], mouth: [181, 181, 15], smile: 'M180 173v9M180 182q-8 10-18 4M180 182q10 9 19 2' },
  dog: { eye: dotEye(6.4), at: [[140, 130], [222, 128]], mouth: [181, 176, 20], smile: 'M180 166v12M180 178q-11 15-27 7M180 178q13 14 28 5', tongue: 'M172 187q10 4 20 0c2 16-2 24-10 24s-12-10-10-24z' },
  duck: { eye: dotEye(7.4), at: [[122, 104]], bill: true },
  pig: { eye: dotEye(6.4), at: [[134, 118], [226, 116]], mouth: [180, 193, 15], smile: 'M163 196q17 12 35-1' },
  cow: { eye: dotEye(6.4), at: [[134, 114], [226, 112]], mouth: [180, 194, 18], smile: 'M160 197q20 13 42-1' },
  sheep: { eye: dotEye(6.2), at: [[142, 142], [220, 140]], mouth: [180, 189, 14], smile: 'M180 179v8M180 187q-9 10-19 4M180 187q10 10 20 3' },
  horse: { eye: dotEye(6.6), at: [[136, 122], [224, 120]], mouth: [180, 202, 17], smile: 'M160 204q20 12 42-1' },
  hen: { eye: dotEye(6.6), at: [[126, 104]], bill: true },
  lion: { eye: dotEye(6.4), at: [[146, 126], [214, 124]], mouth: [180, 184, 15], smile: 'M180 168v9M180 177q-11 12-24 5M180 177q12 12 25 4' },
  monkey: { eye: dotEye(6.6), at: [[150, 124], [210, 122]], mouth: [180, 178, 20], smile: 'M150 176q30 24 60-1' },
  elephant: { eye: dotEye(6.4), at: [[136, 126], [224, 124]], mouth: [150, 190, 12], smile: 'M134 186q14 14 32 5' },
  panda: { eye: (x, y) => oval(x, y, 10.5, 11.5, '#fffaf0') + oval(x, y, 6.6, 7.4, INK) + oval(x - 2, y - 3, 2, 2.2, '#fff'), at: [[140, 126], [222, 124]], lash: '#fffaf0', mouth: [180, 182, 15], smile: 'M180 170v7M180 177q-9 10-20 4M180 177q10 10 20 3' },
  zebra: { eye: dotEye(6.6), at: [[136, 122], [224, 120]], mouth: [180, 202, 17], smile: 'M160 204q20 12 42-1' },
};
// The face of a feeling lies on top of the normal one; a class on a wrapper (feel-sad ...) shows it,
// so the animal cheers up as soon as the class is gone.
function moodArt(f, mood) {
  const [mx, my, mw] = f.mouth, w = mw * 0.95, nose = `M${mx} ${my - 9}v7`, wide = mood === 'scared';
  const brow = ([x, y], side) => {              // side -1: left eye, 1: right eye
    const out = x + side * 15, inn = x - side * 11;
    return mood === 'sad' ? `M${out} ${y - 15}Q${x} ${y - 24} ${inn} ${y - 27}` : mood === 'angry' ? `M${out} ${y - 28}Q${x} ${y - 24} ${inn} ${y - 13}` : `M${x - 12} ${y - 25}q12-11 24 0`;
  };
  const lips = wide ? `M${mx - w} ${my + 9}q${w / 4}-10 ${w / 2} 0t${w / 2} 0t${w / 2} 0t${w / 2} 0` : `M${mx - w} ${my + 14}q${w}-${mood === 'sad' ? 19 : 14} ${2 * w} 0`;
  const [lx, ly] = f.at[0], [rx, ry] = f.at[1], dark = f.lash ? '#fffaf0' : INK;
  const drop = (x, y, s) => shape(`M${x} ${y}c${7 * s} ${11 * s} ${8 * s} ${19 * s} 0 ${20 * s}-${8 * s}-${s}-${7 * s}-${9 * s} 0-${20 * s}z`, '#7fb7d6');
  return `<g class="f-mood">${wide ? f.at.map(([x, y]) => oval(x, y, 13, 14.5, '#fffaf0') + oval(x, y + 1, 5.4, 6, INK) + oval(x - 2, y - 1.4, 1.7, 1.8, '#fff')).join('') : ''}
    ${mood === 'angry' ? oval(lx - 12, ly + 34, 19, 14, '#d8432f', 0.42) + oval(rx + 12, ry + 34, 19, 14, '#d8432f', 0.42) : ''}
    ${line(brow([lx, ly], -1) + brow([rx, ry], 1), dark, 6)}${line(nose, INK, 3.8)}${line(lips, INK, 4.6)}
    ${mood === 'sad' ? `<g class="tear">${drop(lx - 3, ly + 13, 1.05)}</g>` : wide ? drop(rx + 36, ry - 34, 1.1) : ''}</g>`;
}
// `worn` is a list of clothes; only the bear has them.
// Clothes to put on: "hat", or "hat-blue" for one in another colour.
const WEAR_ORDER = ['coat', 'shoes', 'bag', 'scarf', 'mailbag'];
const worn1 = (c, x = 0, y = 0) => image(`wear-${c}`, 345, 445, `worn worn-${c.split('-')[0]}`, x, y - 40);
// The shoes are drawn for feet as far apart as the bear's. Cat, dog and rabbit have theirs in the middle, so each shoe
// is put there by itself: [size, where the left heel ends, where the right heel begins].
const FEET = { cat: [0.86, 160, 161], dog: [0.86, 160, 161], rabbit: [0.9, 161, 163] };
function shoesOn(id, c) {
  if (!FEET[id]) return worn1(c);
  const [k, left, right] = FEET[id], one = (from, x) => `<svg x="${x}" y="${401 - 61 * k}" width="${118 * k}" height="${66 * k}" viewBox="${from} 340 118 66">${image(`wear-${c}`, 345, 445, '', 0, -40)}</svg>`;
  return `<g class="worn worn-shoes">${one(8, left - 114 * k)}${one(221, right - 4 * k)}</g>`;
}
// Hats and caps fit every animal: [middle, top] of its head, in the 345 x 405 picture. The woolly hat is drawn for the bear.
const HEAD_TOP = { bear: [160, 66], cat: [160, 74], dog: [160, 72], rabbit: [160, 104], duck: [124, 74], pig: [160, 66], cow: [160, 60], sheep: [160, 66], horse: [160, 60], hen: [124, 62], lion: [160, 46], monkey: [160, 58], elephant: [160, 62], panda: [160, 66], zebra: [158, 62] };
const TOPS = { partyhat: [92, 110, 22], nightcap: [168, 146, 44], postcap: [142, 98, 34], strawhat: [208, 100, 42] };     // width, height, how deep it sits
const hatOn = (id, hat) => worn1(hat, HEAD_TOP[id][0] - HEAD_TOP.bear[0], HEAD_TOP[id][1] - HEAD_TOP.bear[1]);
const onTop = (id, c) => { const [x, y] = HEAD_TOP[id], [w, h, deep] = TOPS[c]; return image(c, w, h, 'cap', x - w * (c === 'nightcap' ? 0.44 : 0.5), y - h + deep); };
// `kin` dresses the bear as a member of its family; the baby is the same bear, smaller.
function creature(id, worn = [], kin = '', mood = '') {
  const isOn = c => worn.find(w => w.split('-')[0] === c), hat = isOn('hat');
  const f = FACES[id], arcs = up => f.at.map(([x, y]) => line(up ? `M${x - 10} ${y + 4}q10-14 20 0` : `M${x - 10} ${y - 2}q10 10 20 0`, f.lash || INK, 4.6)).join('');
  const kinArt = part => (kin && !(kin === 'pajama' && part === 'head') ? image(`kin-${kin}-${part}`, 345, 445, '', 0, -40) : '');
  let mouth;
  if (f.bill) {
    mouth = `<g class="m-smile">${image(`${id}-bill`, 345, 405, '', 20, -10)}</g><g class="m-open">${image(`${id}-billopen`, 345, 405, '', 20, -10)}</g>`;
  } else {
    const [x, y, w] = f.mouth;
    mouth = `<g class="m-smile">${line(f.smile, INK, 3.8)}${f.tongue ? shape(f.tongue, '#dd736a') : ''}</g>
      <g class="m-open">${shape(`M${x - w} ${y}q${w} 7 ${2 * w} 0 0 ${w * 1.5}-${w} ${w * 1.5}t-${w}-${w * 1.5}z`, '#87362a')}${oval(x, y + w * 1.05, w * 0.55, w * 0.32, '#dd7d70')}</g>`;
  }
  const art = svg(345, 405, `${image(`${id}-body`, 345, 405)}${id === 'bear' ? image('bear-arm', 345, 405, 'arm') + image('bear-armup', 345, 405, 'armup') : ''}${WEAR_ORDER.map(isOn).filter(Boolean).map(c => (c.startsWith('shoes') ? shoesOn(id, c) : worn1(c))).join('')}${kinArt('body')}
    <g class="head">${image(`${id}-head`, 345, 405)}${hat ? hatOn(id, hat) : ''}${kinArt('head')}${Object.keys(TOPS).filter(c => worn.includes(c)).map(c => onTop(id, c)).join('')}<g transform="translate(-20 10)">
      <g class="e-open">${f.at.map(([x, y]) => f.eye(x, y)).join('')}${f.lids ? line(f.lids, INK, 3.4) : ''}</g>
      <g class="e-happy">${arcs(true)}</g><g class="e-sleep">${arcs(false)}</g>${mouth}${mood ? moodArt(f, mood) : ''}</g></g>`, `creature c-${id}`);
  return kin === 'baby' ? art.replace('0 0 345 405', '-62 -133 469 551') : art;
}
const POSTMAN = () => creature('duck', ['mailbag', 'postcap']);
// A letter in three layers, so that the card can come out between them; `shut` is the whole letter.
const LETTER_ART = { back: () => pic('letterback'), front: k => pic(`letterfront-${k}`), flap: k => pic(`letterflap-${k}`),
  shut: k => svg(300, 210, image('letterback', 300, 210) + image(`letterfront-${k}`, 300, 210) + image(`letterflap-${k}`, 300, 210)) };
const LETTER_INKS = ['red', 'blue', 'yellow', 'green', 'purple'];
const ANIMAL_ART = Object.fromEntries([...ANIMALS, ...FARM, ...ZOO].map(a => [a, worn => creature(a, worn)]));

/* ---------- words ---------- */
const FRUIT_ART = Object.fromEntries(FRUITS.map(f => [f, () => pic(f)]));
const DECOR_ART = Object.fromEntries([...DECOR.map(d => [d, () => pic(d)]), ...FRIENDS.map(f => [f, () => pic(`friend-${f}`)])]);
const COLOR_ART = c => pic(`balloon-${c}`);
const PLANK_ART = c => pic(`plank-${c}`);
const FLOWERS = { 1: [[0, 0]], 2: [[-1, 0], [1, 0]], 3: [[0, -1], [-1, 0.8], [1, 0.8]], 4: [[-1, -0.9], [1, -0.9], [-1, 0.9], [1, 0.9]], 5: [[-1.25, -1], [1.25, -1], [0, 0], [-1.25, 1], [1.25, 1]] };
const NUMBER_ART = w => {                      // a stepping stone: numeral plus that many flowers
  const n = numberValue(w);
  return svg(240, 180, image(`stone-${n}`, 240, 180) + FLOWERS[n].map(([x, y]) => image('flower', 42, 42, 'pebble', 162 + x * 28 - 21, 86 + y * 28 - 21)).join(''));
};
// An animal doing something: the movement is CSS, the little extras make it readable when still.
const NOTES = '<img class="note" src="img/note.webp" alt="" draggable="false">';
const EXTRA = {
  jump: () => svg(100, 118, line('M22 104q28 9 56 0M34 112q16 5 32 0', '#8a6a45', 3, 0.55), 'spring'),
  run: () => svg(100, 118, line('M-4 62h16M-10 78h20M-2 94h14', '#8a6a45', 4, 0.8), 'speed'),
  dance: () => NOTES + NOTES,
  sleep: () => '<b class="z">z</b><b class="z">z</b><b class="z">z</b>',
  eat: () => `<span class="snack">${pic('apple')}</span>`,
};
const ACTOR = { jump: 'rabbit', run: 'dog', dance: 'duck', sleep: 'bear', eat: 'cat' };
const MOOD = { jump: 'is-happy', dance: 'is-happy', sleep: 'is-sleepy', eat: 'is-chewing' };
const acting = (w, inner) => `<span class="act act-${w} ${MOOD[w] || ''}"><span class="mover">${inner}</span>${EXTRA[w]()}</span>`;
const actArt = (w, a = ACTOR[w], worn = []) => acting(w, ANIMAL_ART[a](worn));

// Feelings: a big face for the word card, the whole animal in the hug house.
const FEEL_FACE = { happy: 'is-happy is-open', sleepy: 'is-yawning' };
const feeling = (w, inner, cls = '') => `<span class="feel feel-${w} ${FEEL_FACE[w] || ''} ${cls}">${inner}${w === 'sleepy' ? EXTRA.sleep() : ''}</span>`;
const feelArt = (w, a) => feeling(w, creature(a, [], '', FEEL_FACE[w] ? '' : w));
const headOnly = art => art.replace('0 0 345 405', '38 40 244 190').replace('class="art', 'class="art only-head');
const faceArt = w => feeling(w, headOnly(creature('bear', [], '', FEEL_FACE[w] ? '' : w)), 'mug');

// Bear down to the chest with a paw behind his ear, and the sound that reaches it.
const LISTEN_ART = () => creature('bear').replace('0 0 345 405', '20 22 330 262').replace('</svg>',
  `${image('bear-armup', 345, 405, 'ear-paw')}<g class="ear-sound">${line('M314 78q10 20 0 40M330 66q17 32 0 64', '#ee9a34', 6)}</g></svg>`);

const FILE = { 'ice cream': 'icecream', moon: 'crescent', cloud: 'cloudy', heart: 'pinkheart' };      // words whose picture has another name
// Things that exist in all five colours and unpainted ("car-blue", "car-plain"), with the colour of their usual picture.
const DYED = { car: 'red', bus: 'yellow', boat: 'blue', hat: 'red', coat: 'blue', scarf: 'green', shoes: 'red', bag: 'purple', cup: 'yellow', chair: '', bed: '', apple: 'red', banana: 'yellow', strawberry: 'red' };
// The same for toys and shapes. They belong to the games of the later stars only, the mixing machine does not make them.
const PAINTED = { ...DYED, ball: '', doll: 'purple', robot: '', kite: '', 'yo-yo': 'red', circle: 'red', square: 'blue', triangle: 'green', heart: '', diamond: 'purple' };
const dyed = (w, c) => pic(PAINTED[w] === c ? w : `${w}-${c}`);
const wearing = text => { const [c, w] = partsOf(text); return DYED[w] === c ? w : `${w}-${c}`; };           // "blue hat" -> what `creature` puts on
// The picture of two words: a painted thing (or nose), that many animals, something big or small, an animal that does or feels something.
function pairArt(a, b) {
  switch (kindOf(a)) {
    case 'color': return kindOf(b) === 'body' ? `<span class="tinted">${pic(b)}${pic(`dab-${a}`)}</span>` : dyed(b, a);
    case 'size': return `<span class="sized sized-${a}">${wordArt(b)}</span>`;
    case 'doing': return actArt(DOING[a], b);
    case 'number': return `<span class="herd h${numberValue(a)}">${`<b class="mate">${wordArt(b)}</b>`.repeat(numberValue(a))}</span>`;
    default: return feelArt(a, b);
  }
}
function wordArt(w) {
  const [a, b] = partsOf(w);
  if (b) return pairArt(a, b);
  switch (kindOf(w)) {
    case 'letter': return pic(`letter-${w.toLowerCase()}`);
    case 'family': return creature('bear', [], w);
    case 'food': case 'toy': case 'sky': case 'thing': case 'veggie': case 'sea': case 'shape': case 'house': return pic(FILE[w] || w);
    case 'feeling': return faceArt(w);
    case 'animal': return ANIMAL_ART[w]();
    case 'fruit': return FRUIT_ART[w]();
    case 'color': return COLOR_ART(w);
    case 'number': return NUMBER_ART(w);
    case 'action': return actArt(w);
    case 'body': case 'vehicle': case 'clothes': return pic(w);
    default: return DECOR_ART[w]();
  }
}

/* ---------- props ---------- */
const BULBS = [[96, 243, 'red'], [140, 259, 'yellow'], [188, 256, 'blue'], [232, 240, 'green'], [296, 212, 'yellow'], [342, 206, 'red'], [390, 212, 'purple'], [430, 219, 'yellow']];
const houseLights = () => [192, 336].map(x => oval(x, 272, 20, 20, 'transparent', 0.92, 'class="pane"') + line(`M${x} 252v40M${x - 20} 272h40`, '#f7e6c6', 6)).join('')
  + BULBS.map(([x, y, c]) => `<g class="bulb">${oval(x, y + 9, 8, 10, PAINT[c][0])}${oval(x - 2, y + 6, 2.5, 3.5, '#fff', 0.55)}</g>`).join('');
const PROPS = {
  hand: () => pic('hand'), sun: () => pic('sun'), bush: () => pic('bush'), stump: () => pic('stump'), grass: () => pic('grass'), rock: () => pic('rock'),
  chest: () => svg(520, 460, `${image('chestin', 520, 460, 'chest-in')}${image('chestbase', 520, 460)}${image('chestlid', 520, 460, 'lid')}${image('chestlock', 520, 460, 'lock')}`, 'chest'),
  treehouse: () => svg(520, 560, image('treehouse', 520, 560) + houseLights(), 'treehouse'),
};
const ICONS = Object.fromEntries(['play', 'map', 'speaker', 'mic', 'clap', 'note'].map(k => [k, pic(`icon-${k}`)]));
ICONS.parent = svg(100, 100, `${line('M34 46V34a16 16 0 0 1 32 0v12', '#6d5846', 8)}${shape('M24 46h52q6 0 6 6v30q0 6-6 6H24q-6 0-6-6V52q0-6 6-6z', '#6d5846')}${oval(50, 65, 6, 7, '#fbf3e1')}`);

/* ---------- backgrounds and map islands ---------- */
const clouds = list => list.map(([x, y, w, slow]) => `<img class="cloud${slow ? ' slow' : ''}" src="${IMG('cloud')}" alt="" draggable="false" style="left:${x}%;top:${y}%;width:max(${w}vw,${w * 0.8}vh)">`).join('');
const sparks = list => list.map(([x, y], i) => `<i class="firefly f${i % 3}" style="left:${x}%;top:${y}%"></i>`).join('');
const flakes = n => Array.from({ length: n }, (_, i) => `<i class="flake" style="left:${(i * 37) % 100}%;scale:${0.6 + (i % 5) * 0.2};animation-duration:${8 + (i % 4) * 2}s;animation-delay:-${(i * 1.7) % 14}s"></i>`).join('');
const bubblesUp = n => Array.from({ length: n }, (_, i) => `<i class="fizz" style="left:${(i * 31 + 4) % 100}%;scale:${0.5 + (i % 4) * 0.28};animation-duration:${7 + (i % 5) * 1.6}s;animation-delay:-${((i * 2.3) % 13).toFixed(1)}s"></i>`).join('');
const back = (n, extra = '') => `<img class="bg" src="${IMG(`bg-${n}`)}" alt="" draggable="false">${extra}`;
const SCENERY = {
  meadow: () => back('meadow', clouds([[8, 14, 15], [48, 8, 11, 1], [63, 25, 9]])),
  picnic: () => back('picnic', clouds([[34, 13, 12], [76, 17, 15, 1]])),
  stage: (k = THEATRES[stageAt].stage) => back(k, `<img class="bg tall" src="${IMG(`bg-${k}tall`)}" alt="" draggable="false">`),
  mail: () => back('mail', clouds([[20, 9, 12], [60, 17, 10, 1]])),
  bridge: () => back('bridge', clouds([[8, 13, 13], [70, 10, 15, 1]])),
  cave: () => back('cave', sparks([[33, 27], [44, 16], [59, 24], [69, 37], [28, 48], [73, 58], [50, 30]])),
  sea: () => back('sea', clouds([[3, 6, 14], [55, 5, 11, 1], [82, 88, 12], [22, 90, 11, 1]])),
  party: () => back('party', clouds([[26, 12, 12], [78, 20, 14, 1]])),
  farm: () => back('farm', clouds([[36, 12, 13, 1], [92, 24, 11]])),
  hill: () => back('hill', clouds([[14, 13, 15], [84, 10, 13, 1]])),
  town: () => back('town', clouds([[14, 16, 12], [44, 24, 9, 1]])),
  beach: () => back('beach', clouds([[52, 14, 14, 1], [88, 22, 11]])),
  snow: () => back('snow', flakes(28)),
  high: () => back('high', clouds([[20, 9, 15], [62, 7, 12, 1], [47, 90, 16], [90, 84, 13, 1]])),
  zoo: () => back('zoo', clouds([[24, 13, 13, 1], [56, 20, 10]])),
  kitchen: () => back('kitchen'),
  toys: () => back('toys'),
  home: () => back('home'),
  sky: () => back('sky'),
  valley: () => back('valley', clouds([[16, 7, 12], [52, 5, 11, 1], [92, 12, 10]])),
  garden: () => back('garden', clouds([[36, 14, 13, 1], [80, 20, 11]])),
  reef: () => back('reef', bubblesUp(14)),
  castle: () => back('castle', clouds([[12, 18, 13], [88, 24, 12, 1]])),
  hugs: () => back('hugs'),
  room: () => back('room'),
  letters: () => back('letters', clouds([[40, 14, 12, 1], [70, 24, 10]])),
  lagoon: () => back('lagoon', clouds([[34, 6, 12], [66, 5, 14, 1], [12, 91, 12, 1], [80, 90, 11]])),
  birthday: () => back('birthday', clouds([[30, 24, 11, 1], [62, 20, 12]])),
  concert: () => back('concert', clouds([[8, 46, 13, 1], [93, 40, 14]])),
  pajama: () => back('pajama', sparks([[12, 24], [30, 12], [46, 30], [62, 14], [74, 34], [92, 40]])),
  night: () => back('night', sparks([[10, 14], [33, 10], [67, 15], [91, 12], [84, 40], [18, 38]])),
};
const MAP_ART = Object.fromEntries(ISLANDS.concat(PARTIES).map(x => [x.id, () => pic(`map-${x.id}`)]));
MAP_ART.party = () => svg(330, 264, `${image('map-party', 330, 264)}<g transform="translate(48 -12) scale(.435)">${houseLights()}</g>`);

/* ---------- written words ---------- */
// A word set in the painted small letters. It is something to see, never something to read:
// it comes after the picture and the sound, and never while a question is open.
// Where each letter starts and ends inside its 124 x 174 picture.
const REACH = { a: [30, 99], b: [31, 100], c: [30, 99], d: [30, 99], e: [30, 98], f: [27, 93], g: [29, 99], h: [31, 98], i: [53, 75], j: [30, 80], k: [33, 98], l: [53, 75], m: [16, 110],
  n: [31, 98], o: [30, 98], p: [30, 100], q: [30, 99], r: [37, 94], s: [31, 95], t: [27, 93], u: [31, 96], v: [27, 100], w: [17, 110], x: [31, 95], y: [24, 100], z: [31, 98] };
// `lit`: the first letter keeps the colour it has in the letter bubbles.
function spell(word, lit = learnedLetters().includes(word[0].toUpperCase())) {
  if (Store.s.settings.spell === 'off') return '';
  const GAP = 11;
  let x = 0, art = '';
  [...word].forEach((c, i) => {
    if (c === ' ') { x += 46; return; }
    if (c === '-') { art += line(`M${x + 8} 94h24`, '#6b4934', 15); x += 40 + GAP; return; }
    const [from, to] = REACH[c];
    art += image(`${i || !lit ? 'ink' : 'small'}-${c}`, 124, 174, '', x - from, 0);
    x += to - from + GAP;
  });
  const w = x - GAP + 4;
  return `<span class="spell" data-word="${word}" style="--n:${(w / 156).toFixed(3)}"><svg viewBox="-2 13 ${w} 156" aria-hidden="true" focusable="false">${art}</svg></span>`;
}

/* ---------- loading ---------- */
// A picture that did not arrive (no network for a moment) stays invisible, without the browser's sign for a broken one,
// and is asked for again after 1, 3, 9 and 27 seconds, and as soon as the network is back.
const lost = new Set();
const askAgain = n => { if (!lost.delete(n) || !n.isConnected) return; const k = n.tagName === 'IMG' ? 'src' : 'href'; n.setAttribute(k, n.getAttribute(k)); };
document.addEventListener('error', e => {
  const n = e.target, times = Number(n.dataset && n.dataset.lost) || 0;
  if (!/^(img|image)$/i.test(n.tagName || '') || !/^img\//.test(n.getAttribute('src') || n.getAttribute('href') || '')) return;
  n.style.opacity = 0; n.dataset.lost = times + 1; lost.add(n);
  if (times < 4) setTimeout(askAgain, 1000 * 3 ** times, n);
}, true);
document.addEventListener('load', e => { const n = e.target; if (n.dataset && n.dataset.lost) { delete n.dataset.lost; lost.delete(n); n.style.opacity = ''; } }, true);
addEventListener('online', () => [...lost].forEach(askAgain));

const Pictures = {
  first: ['bg-meadow', 'cloud', 'word-animal', 'word-forest', 'word-party', 'disc-orange', 'icon-play', 'bear-arm', 'bear-armup', 'duck-bill', ...ANIMALS.flatMap(a => [`${a}-body`, `${a}-head`])],
  rest: ['duck-billopen', 'bg-sea', 'map-meadow', 'map-picnic', 'map-bridge', 'map-cave', 'map-party', 'star', 'hand', 'disc-cream', 'disc-green', 'icon-map', 'icon-speaker', 'icon-mic', 'icon-clap', 'icon-note',
    'bush', 'stump', 'grass', 'rock', 'bubble', ...FRUITS, 'bg-picnic', 'bg-bridge', 'bank', 'rainbow', 'flower', ...COLORS.flatMap(c => [`plank-${c}`, `balloon-${c}`]), ...[1, 2, 3, 4, 5].map(n => `stone-${n}`),
    'bg-cave', 'chestin', 'chestbase', 'chestlid', 'chestlock', 'bg-party', 'treehouse', 'flag', 'cake', 'gift', 'lantern', 'bg-night', 'moon', 'sun',
    'boat', 'bg-lagoon', 'map-farm', 'map-hill', 'map-town', 'map-beach', 'map-snow', 'bg-farm', 'mud', 'tub', 'sponge', 'foam', ...FARM.flatMap(a => [`${a}-body`, `${a}-head`]), 'hen-bill', 'hen-billopen',
    'bg-hill', ...BODY, 'bg-town', ...VEHICLES, 'bg-beach', 'note', 'bg-snow', ...CLOTHES, ...CLOTHES.map(c => `wear-${c}`), 'map-birthday', 'bg-birthday', 'bigcake', 'flame', 'partyhat', ...COLORS.map(c => `candle-${c}`),
    'soap', ...LETTERS.map(k => `letter-${k.toLowerCase()}`), 'bg-letters', ...LETTERS.map(k => `small-${k.toLowerCase()}`), ...LETTERS.map(k => `ink-${k.toLowerCase()}`), ...THINGS,
    'hotair', 'bg-high', 'map-zoo', 'map-kitchen', 'map-toys', 'map-home', 'map-sky', 'bg-zoo', ...ZOO.flatMap(a => [`${a}-body`, `${a}-head`]),
    'bg-kitchen', 'counter', 'board', 'egg', 'milk', 'bread', 'icecream', 'bg-toys', 'toybox', 'toyback', ...TOYS,
    'bg-home', 'pane', 'frame', 'heart', ...FAMILY.flatMap(k => [`kin-${k}-body`, `kin-${k}-head`]), 'bg-sky', 'crescent', 'cloudy', 'rain', 'map-concert', 'bg-concert', 'podium', 'drum', 'guitar', 'trumpet', 'piano', 'bells',
    'bg-valley', 'map-garden', 'map-reef', 'map-castle', 'map-hugs', 'map-room', 'bg-garden', 'mound', 'basket', ...VEGGIES, 'bg-reef', 'sub', ...SEA,
    'bg-castle', 'castle', ...SHAPES.map(w => FILE[w] || w), 'bg-hugs', 'bg-room', ...BEDROOM, 'map-pajama', 'bg-pajama', 'tent', 'nightcap', 'kin-pajama-body', ...COLORS.map(c => `lamp-${c}`),
    'map-play', 'bg-stage', 'bg-stagetall', 'mixer', 'horn', 'popbook', 'row', 'rowboat', 'rowboatin', 'oar', 'pier', 'lily', 'strawhat', ...COLORS.map(c => `pot-${c}`), 'gift-red', 'gift-green',
    'bg-mail', 'postcap', 'wear-mailbag', 'letterback', ...COLORS.flatMap(c => [`letterfront-${c}`, `letterflap-${c}`]),
    ...Object.keys(DYED).flatMap(w => [...COLORS, 'plain'].filter(c => c !== DYED[w]).map(c => `${w}-${c}`))],
  // Islands that grow need these; nobody downloads them before the first five islands are finished.
  grown: ['sprout', ...GROWS.flatMap(k => [`map-${k}-2`, `map-${k}-3`, ...GUESTS[k].art, `friend-${GUESTS[k].friend}`]),
    ...Object.keys(PAINTED).filter(w => !(w in DYED)).flatMap(w => COLORS.filter(c => c !== PAINTED[w]).map(c => `${w}-${c}`)),
    ...CLOTHES.flatMap(w => COLORS.filter(c => c !== DYED[w]).map(c => `wear-${w}-${c}`)), ...COLORS.map(c => `dab-${c}`), 'bowl'],
  // The theatres of the later maps, for whoever gets that far.
  shows: ['oldmac', 'twinkle', 'thisway', 'toothbrush', 'soapbar', 'map-shore', 'map-tent', 'map-court', 'wardrobe', 'shadowbox', 'puppets', 'bg-shore', 'bg-shoretall', 'rail', 'bg-tent', 'bg-tenttall', 'screen', 'bg-court', 'bg-courttall', 'cross'],
  have: new Set(), coming: new Map(),
  // Every picture is asked for once, and nobody waits longer than 6 seconds for it.
  fetch(url) {
    if (!this.coming.has(url)) {
      const i = new Image(); i.src = url;
      this.coming.set(url, Promise.race([i.decode().catch(() => {}), sleep(6000)]).then(() => { this.have.add(url); return i; }));
    }
    return this.coming.get(url);
  },
  load(n) { return Promise.all(picturesOf(n).map(p => this.fetch(IMG(p)))); },
  // Resolves when everything drawn inside `root` has arrived; null if it is all here.
  ready(root) {
    const urls = $$('img, image', root).map(n => n.getAttribute('src') || n.getAttribute('href')).filter(u => u && !this.have.has(u));
    return urls.length ? Promise.all(urls.map(u => this.fetch(u))) : null;
  },
  async start() {
    await Promise.race([Promise.all(this.first.map(n => this.load(n))), sleep(8000)]);
    (async () => { for (const n of [...this.rest, ...(Store.mapDone(0) ? [...this.shows, ...this.grown] : [])]) await this.load(n); })();    // one by one, behind the title page
  },
};
