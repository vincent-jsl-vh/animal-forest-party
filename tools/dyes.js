'use strict';
// Things in many colours are stored once. The painters still say how "car-blue" or "wear-hat-green" would look, but
// those pictures are only drawn in memory: from them comes a colour formula (4 x 3 numbers, for an SVG feColorMatrix)
// that turns the one stored picture into the other colours on screen. What the formula would spoil and what never
// changes its colour (buttons, windows, a lock) goes into one small picture on top, "car-keep".
// The formulas are written to js/dyes.js. Loaded last, after all painters.

const DYE_SETS = {};
for (const name in ASSETS) {
  const m = name.match(/^(.+)-(red|blue|yellow|green|purple|plain)$/);
  if (m) (DYE_SETS[m[1]] = DYE_SETS[m[1]] || {})[m[2]] = ASSETS[name];
}
for (const thing in DYE_SETS) {
  if (Object.keys(DYE_SETS[thing]).length < 4) delete DYE_SETS[thing];             // two presents are no palette
  else for (const k in DYE_SETS[thing]) delete ASSETS[`${thing}-${k}`];
}
const USUAL = { heart: 'pinkheart' };                                              // the picture in its usual colour, if it has another name

// The best 4 x 3 numbers for "colour in the first picture -> colour in the second", by least squares.
function formula(from, to, skip) {
  const A = Array.from({ length: 4 }, () => new Float64Array(7));
  for (let i = 0, p = 0; i < from.length; i += 4, p++) {
    if (from[i + 3] < 250 || to[i + 3] < 250 || (skip && skip[p])) continue;
    const x = [from[i] / 255, from[i + 1] / 255, from[i + 2] / 255, 1];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) A[r][c] += x[r] * x[c];
      for (let c = 0; c < 3; c++) A[r][4 + c] += x[r] * to[i + c] / 255;
    }
  }
  for (let r = 0; r < 4; r++) A[r][r] += 1e-3 * A[3][3];                           // few different colours: stay near small numbers
  for (let r = 0; r < 4; r++) {
    let best = r;
    for (let q = r + 1; q < 4; q++) if (Math.abs(A[q][r]) > Math.abs(A[best][r])) best = q;
    [A[r], A[best]] = [A[best], A[r]];
    for (let q = 0; q < 4; q++) if (q !== r) { const f = A[q][r] / A[r][r]; for (let c = r; c < 7; c++) A[q][c] -= f * A[r][c]; }
  }
  return [0, 1, 2].map(c => [0, 1, 2, 3].map(r => +(A[r][4 + c] / A[r][r]).toFixed(3)));
}
const dyedPixel = (M, d, i, c) => Math.max(0, Math.min(255, 255 * (M[c][0] * d[i] / 255 + M[c][1] * d[i + 1] / 255 + M[c][2] * d[i + 2] / 255 + M[c][3])));

// How far (0..255) the formula is from the painted picture, on average; pixels under `keep` count as they are.
function distance(M, from, to, keep) {
  let sum = 0, n = 0;
  for (let i = 0, p = 0; i < from.length; i += 4, p++) {
    if (to[i + 3] < 250) continue;
    for (let c = 0; c < 3; c++) sum += Math.abs((keep && keep[p] ? from[i + c] : dyedPixel(M, from, i, c)) - to[i + c]);
    n += 3;
  }
  return sum / n;
}

// Pixels that stay the same in (nearly) every colour although the formulas would change them.
function keepers(from, others, Ms, W) {
  const n = from.length / 4, raw = new Uint8Array(n), out = new Uint8Array(n), names = Object.keys(others);
  for (let i = 0, p = 0; p < n; i += 4, p++) {
    if (from[i + 3] < 40) continue;
    let same = 0, spoilt = 0;
    for (const k of names) {
      const to = others[k];
      if (Math.max(Math.abs(from[i] - to[i]), Math.abs(from[i + 1] - to[i + 1]), Math.abs(from[i + 2] - to[i + 2])) < 10) same++;
      if (Math.max(...[0, 1, 2].map(c => Math.abs(dyedPixel(Ms[k], from, i, c) - from[i + c]))) > 18) spoilt++;
    }
    raw[p] = same >= names.length - 1 && spoilt ? 1 : 0;
  }
  // Single specks go, the edges of the rest grow by a pixel.
  const around = (m, p) => { let s = 0; for (const dy of [-W, 0, W]) for (const dx of [-1, 0, 1]) s += m[p + dy + dx] || 0; return s; };
  const solid = raw.map((v, p) => (around(raw, p) >= 6 ? 1 : 0));
  for (let p = 0; p < n; p++) out[p] = around(solid, p) && raw[p] ? 1 : solid[p];
  return out;
}

// The formulas out of picture `b`, what goes on top, and how far every colour is off.
function dyeFrom(all, b, W) {
  const from = all[b].data, others = Object.fromEntries(Object.keys(all).filter(k => k && k !== b).map(k => [k, all[k].data])), onTop = [], far = {};
  const bare = Object.fromEntries(Object.keys(others).map(k => [k, formula(from, others[k], null)]));
  let keep = keepers(from, others, bare, W), Ms = Object.fromEntries(Object.keys(others).map(k => [k, formula(from, others[k], keep)]));
  keep = keepers(from, others, Ms, W);
  Ms = Object.fromEntries(Object.keys(others).map(k => [k, formula(from, others[k], keep)]));
  const kept = keep.reduce((s, v) => s + v, 0) > 60;
  for (const k in others) {
    const a = distance(bare[k], from, others[k], null), c = kept ? distance(Ms[k], from, others[k], keep) : 1e9;
    if (c <= a) { onTop.push(k); far[k] = c; } else { Ms[k] = bare[k]; far[k] = a; }
  }
  const off = Object.values(far);
  return { b, Ms, keep, onTop, far, cost: off.reduce((s, v) => s + v, 0) / off.length + Math.max(...off) / 2 - (b ? 0 : 1.2) };      // the usual picture is there anyway
}

// Finds which picture to store and how to get the others from it. `draw(spec)` gives { data, W, H }.
async function dyeSet(thing, draw) {
  const set = DYE_SETS[thing], names = Object.keys(set), [w, h, s] = set[names[0]], usual = ASSETS[USUAL[thing] || thing];
  const every = async scale => {
    const all = {};
    for (const k of names) all[k] = await draw([w, h, scale, 0, set[k][4]]);
    if (usual) all[''] = await draw([w, h, scale, 0, usual[4]]);
    return all;
  };
  // Small pictures are enough to choose.
  const small = await every(0.5), tries = Object.keys(small).map(b => dyeFrom(small, b, small[b].W));
  const { b } = tries.reduce((x, y) => (y.cost < x.cost ? y : x)), all = await every(s), d = dyeFrom(all, b, all[b].W);
  // A colour that no formula reaches (golden stars that must turn white on a yellow bed) stays a picture of its own.
  const alone = Object.keys(d.far).filter(k => d.far[k] > 5);
  alone.forEach(k => { delete d.Ms[k]; d.onTop = d.onTop.filter(x => x !== k); });
  return { ...d, alone, from: b ? `${thing}-${b}` : USUAL[thing] || thing, w, h, pixels: all[b] };
}
