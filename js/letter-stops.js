'use strict';
// Letter stops: soap bubbles on the paths between the islands. Trace each letter,
// pop the bubble you hear, then find the word that goes with the letter.

// Letter names that sound alike are never offered together.
const RHYMES = ['BCDEGPTVZ', 'AJK', 'FLMNSX', 'IY', 'QUW'];
const soundAlike = (a, b) => RHYMES.some(g => g.includes(a) && g.includes(b));
const knownFirst = (list, near) => {
  const known = new Set([...near, ...learnedLetters()]);
  return [...shuffle(list.filter(k => known.has(k))), ...shuffle(list.filter(k => !known.has(k)))];
};

async function letterStop(sc, stop) {
  const { id, letters } = stop;
  sc.back.innerHTML = SCENERY.letters();
  sc.hud({ repeat: () => (sc.resume ? sc.resume() : null) });
  let run = Store.s.mid[id];
  if (!run || !Array.isArray(run.list) || run.i >= run.list.length) {
    // Two new letters leave room for one from an earlier stop.
    const old = learnedLetters().filter(k => !letters.includes(k));
    const pops = letters.length > 2 ? shuffle(letters) : old.length ? shuffle([...letters, Store.leastPractised(old)[0]]) : [...letters, letters[0]];
    run = Store.s.mid[id] = { i: 0, list: [...letters.map(k => ['draw', k]), ...pops.map(k => ['pop', k]), ...shuffle(letters).map(k => ['find', k])] };
  }
  const prize = ([step, k]) => (step === 'find' ? ABC[k] : k);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i).map(prize));
  await sc.wait(350);
  if (run.i === 0) await sc.lines(["It's letter time!"]);

  while (run.i < run.list.length) {
    const [step, k] = run.list[run.i];
    const nth = run.list.slice(0, run.i).filter(x => x[0] === step).length;     // the first of its kind gets the hand
    const from = await { draw: drawLetter, pop: popLetter, find: findWord }[step](sc, k, nth, letters);
    await fly(sc, wordArt(prize(run.list[run.i])), from, tray.slot(run.i));
    tray.fill(run.i, prize(run.list[run.i])); Sfx.sparkle();
    run.i++; Store.save();
    const old = from.closest('.play');
    await sc.guard(animate(old, [{ opacity: 1 }, { opacity: 0 }], 240));
    old.remove();
    await Rest.pausePoint(sc);
  }
  if (!Store.isDone(id) && STOPS.every(s => s === stop || Store.isDone(s.id))) await alphabetParade(sc);
  await celebrate(sc, id, [...letters, ...letters.map(k => ABC[k])]);
}

/* ---------- 1. trace the letter ---------- */
async function drawLetter(sc, k, nth) {
  const word = ABC[k], strokes = LETTER_STROKES[k];
  const play = sc.add(el('div', 'play'));
  // The painted letter is already there; tracing uncovers it.
  const card = sc.add(el('div', 'paper', `<svg class="trace" viewBox="-12 -12 124 144" role="img" aria-label="${k}">
    <mask id="ink" maskUnits="userSpaceOnUse" x="-12" y="-12" width="124" height="144">${strokes.map(d => line(d, '#fff', 31).replace('<path', '<path class="ink"')).join('')}</mask>
    ${strokes.map(d => line(d, '#e6d9bd', 21).replace('<path', '<path class="way"')).join('')}
    ${strokes.map(d => line(d, '#fffaf0', 2.6).replace('<path', '<path stroke-dasharray=".1 7"')).join('')}
    <g mask="url(#ink)">${image(`letter-${k.toLowerCase()}`, 124, 144, '', -12, -12)}</g>
    <g class="dot">${oval(0, 0, 9.5, 9.5, '#e88f34')}${oval(0, 0, 4.4, 4.4, '#fffaf0')}</g></svg><span class="little"></span>`), play);
  animate(card, [{ scale: '.3', opacity: 0 }, { scale: '1', opacity: 1 }], 480);
  Store.count(k, 'heard');
  const again = () => sc.lines([`${k}!`, `Let's draw ${k}!`]);
  sc.resume = again;
  again();
  await traceStrokes(sc, $('.trace', card), nth === 0, again);
  sc.resume = null;

  card.classList.add('done');
  Sfx.good(); Confetti.burst(24); hop(card, 5);
  await sc.lines([`${k}! Good job!`]);
  $('.little', card).innerHTML = pic(`small-${k.toLowerCase()}`);
  const friend = sc.add(el('div', `friend k-${kindOf(word)}${kindOf(word) === 'animal' ? ' is-open' : ''}`, wordArt(word) + spell(word, word[0].toUpperCase() === k || undefined)), play);
  friend.classList.toggle('with-word', !!$('.spell', friend));
  animate(friend, [{ scale: '.2', opacity: 0 }, { scale: '1.08', opacity: 1, offset: 0.7 }, { scale: '1', opacity: 1 }], 560);
  Sfx.pop();
  await sc.lines([isFor(k), () => { Sfx.word(word); hop(friend); friend.classList.add('named'); }, `${k}. ${cap(word)}!`], { slow: true });
  return $('.trace', card);
}

// Resolves when every stroke is painted. The finger only has to stay near the line;
// a tap also paints a bit, and after a long silence the letter draws itself.
function traceStrokes(sc, box, first, again) {
  const ways = $$('.way', box), inks = $$('.ink', box), dot = $('.dot', box);
  const size = ways.map(w => w.getTotalLength());
  const NEAR = 17, AHEAD = 26, TUNE = [392, 440, 494, 523, 587, 659, 698, 784];
  let n = 0, p = 0, last = null, moved = 0, idle = 0, steps = 0, gliding = false, stopHand = () => {}, finish;
  const all = new Promise(r => { finish = r; });
  inks.forEach((s, i) => { s.style.strokeDasharray = `${size[i]} ${size[i] + 60}`; s.style.strokeDashoffset = size[i]; s.style.visibility = 'hidden'; });
  const spot = q => ways[n].getPointAtLength(Math.min(q, size[n]));
  const show = () => { const c = spot(p); dot.setAttribute('transform', `translate(${c.x} ${c.y})`); };
  const paint = q => {
    if (Math.floor(q / 24) > Math.floor(p / 24)) Sfx.marimba(TUNE[steps++ % TUNE.length], 0, 0.2);
    p = q;
    if (p > size[n] - 13) p = size[n];
    inks[n].style.visibility = 'visible'; inks[n].style.strokeDashoffset = size[n] - p;
    if (p < size[n]) { show(); return; }
    n++; p = 0;
    if (n === ways.length) { dot.remove(); finish(); return; }
    Sfx.pop(); show();
  };
  const local = e => { const r = box.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 124 - 12, y: (e.clientY - r.top) / r.height * 144 - 12 }; };
  const follow = f => {
    let best = p;
    for (let q = p; q <= Math.min(size[n], p + AHEAD); q += 2) { const c = spot(q); if (Math.hypot(c.x - f.x, c.y - f.y) < NEAR) best = q; }
    if (best > p) paint(best);
  };
  const glide = async (far, pace) => {
    if (gliding) return;
    gliding = true;
    const mine = n, to = Math.min(size[n], p + far);
    while (sc.alive && n === mine && p < to) { if (!Pause.n) paint(Math.min(to, p + pace)); await sleep(30); }
    gliding = false;
  };
  box.addEventListener('pointerdown', e => {
    if (Pause.n || n >= ways.length) return;
    try { box.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    last = local(e); moved = 0; idle = 0; stopHand(); follow(last);
  });
  box.addEventListener('pointermove', e => {
    if (!last || Pause.n) return;
    const to = local(e), way = Math.hypot(to.x - last.x, to.y - last.y), parts = Math.max(1, Math.ceil(way / 7)), from = last;
    moved += way; idle = 0;
    for (let i = 1; i <= parts && n < ways.length; i++) follow({ x: from.x + (to.x - from.x) * i / parts, y: from.y + (to.y - from.y) * i / parts });
    last = to;
  });
  const up = () => { if (last && moved < 6 && n < ways.length) glide(34, 4); last = null; };
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', () => { last = null; });
  const hand = () => { stopHand(); stopHand = handAlong(sc, box, ways[n], p); };
  show();
  if (first) hand();
  sc.every(1000, () => {
    if (Pause.n || last || gliding || n >= ways.length) return;
    idle++;
    if (idle === 7) { hand(); again(); }
    if (idle >= 15) { stopHand(); idle = 9; glide(999, 2.2); }
  });
  return sc.guard(all).then(() => stopHand());
}

// The helping hand slides along one stroke.
function handAlong(sc, box, way, from) {
  const h = sc.add(el('div', 'hand', PROPS.hand()), sc.root), size = way.getTotalLength();
  let on = true;
  (async () => {
    while (on && sc.alive) {
      const r = box.getBoundingClientRect(), o = sc.root.getBoundingClientRect(), k = r.width / 124;
      const frames = Array.from({ length: 15 }, (_, i) => {
        const c = way.getPointAtLength(from + (size - from) * i / 14);
        return { transform: `translate(${r.left - o.left + (c.x + 12) * k}px,${r.top - o.top + (c.y + 12) * k}px) scale(.92)`, opacity: i === 0 || i === 14 ? 0 : 0.78 };
      });
      await animate(h, frames, 900 + size * 9, { easing: 'ease-in-out' });
      await sleep(300);
    }
  })();
  return () => { on = false; h.remove(); };
}

/* ---------- 2. pop the bubble ---------- */
async function popLetter(sc, k, nth, near) {
  const play = sc.add(el('div', 'play'));
  const mates = knownFirst(LETTERS.filter(x => x !== k && !soundAlike(x, k)), near).slice(0, 1 + Math.min(nth, 2));
  const options = shuffle([k, ...mates]);
  const sky = sc.add(el('div', `bubbles n${options.length}`), play);
  let quiz;
  const nodes = options.map((x, i) => {
    const b = button('float', `<span class="bob" style="--i:${i}">${pic('soap', 'film')}<span class="in">${wordArt(x)}</span></span>`, x);
    sky.append(b);
    b.onclick = () => quiz.attempt(x, b);
    return b;
  });
  const target = nodes[options.indexOf(k)];
  quiz = new Quiz(sc, { word: k, target, wrongLine: x => `That's ${x}.`, lines: [`${k}!`, `Pop the ${k}!`], again: [`${k}.`, `Pop the ${k}!`] });
  const stopHand = nth === 0 ? showHand(sc, target) : null;
  await quiz.ask();
  if (stopHand) stopHand();
  sky.classList.add('chosen'); target.classList.add('picked');
  Sfx.bubble(4); Confetti.burst(20);
  await sc.lines([`Yes! ${k}!`]);
  return $('.in', target);
}

/* ---------- 3. find the word ---------- */
async function findWord(sc, k, nth, near) {
  const word = ABC[k], play = sc.add(el('div', 'play'));
  const mates = knownFirst(LETTERS.filter(x => x !== k && ABC[x][0] !== word[0]), near).slice(0, nth ? 2 : 1).map(x => ABC[x]);
  const options = shuffle([word, ...mates]);
  const big = sc.add(button('asking', `${pic('soap', 'film')}<span class="in">${wordArt(k)}</span>`, k), play);
  const row = sc.add(el('div', `picks n${options.length}`), play);
  let quiz;
  big.onclick = () => quiz.repeat();
  const nodes = options.map(w => {
    const b = button(`pick-me k-${kindOf(w)}`, `<span class="in">${wordArt(w)}</span>`, w);
    row.append(b);
    b.onclick = () => quiz.attempt(w, b);
    return b;
  });
  const target = nodes[options.indexOf(word)];
  const ask = kindOf(word) === 'action' ? `Who can ${word}?` : `Find the ${word}!`;
  quiz = new Quiz(sc, { word, target, wrongLine: thatIs, lines: [isFor(k), ask], again: [isFor(k), ask] });
  const stopHand = nth === 0 ? showHand(sc, target) : null;
  await quiz.ask();
  if (stopHand) stopHand();
  row.classList.add('chosen'); target.classList.add('picked', 'is-happy');
  Confetti.burst(20); hop(big, 6);
  await sc.lines([() => { Sfx.word(word); hop(target, 8); }, `Yes! ${cap(word)}!`]);
  return $('.in', target);
}

/* ---------- all 26 letters found ---------- */
// The alphabet tune, one letter per note.
const ABC_TUNE = [262, 262, 392, 392, 440, 440, 392, 349, 349, 330, 330, 294, 294, 294, 294, 262, 392, 392, 349, 330, 330, 294, 392, 349, 330, 294];
const ABC_BEATS = [1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5, 2, 1, 1, 2, 1, 1, 2, 2, 2, 2, 2];
async function alphabetParade(sc) {
  const show = sc.add(el('div', 'parade', LETTERS.map(k => `<span>${wordArt(k)}</span>`).join('')));
  await sc.lines(['Wow! You know all the letters!']);
  for (const [i, n] of [...show.children].entries()) {
    n.classList.add('on');
    Sfx.marimba(ABC_TUNE[i]); Sfx.marimba(ABC_TUNE[i] / 2, 0, 0.16); hop(n, 26);
    await sc.wait(430 * ABC_BEATS[i]);
  }
  [262, 330, 392, 523].forEach((f, i) => Sfx.marimba(f, i * 0.09));
  Confetti.burst(140);
  await sc.wait(1200);
  show.remove();
}
for (const s of STOPS) Scenes[s.id] = sc => letterStop(sc, s);
