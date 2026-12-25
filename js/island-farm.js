'use strict';
// Island 6: muddy farm animals. Find the one you hear, then rub it clean in the tub.

// Mud places in % of the animal picture, clear of the eyes; the hen has another shape.
const MUD_AT = [[27, 62], [47, 68], [68, 61], [33, 49], [62, 50], [77, 42], [47, 17]];
const HEN_MUD = [[33, 27], [36, 43], [36, 59], [51, 64], [66, 63], [80, 57], [46, 74]];
const SPECKS = [[20, 54, 20], [56, 60, 22], [58, 22, 14]], HEN_SPECKS = [[26, 52, 16], [44, 62, 20], [32, 34, 12]];

// An animal before its bath.
const muddyArt = w => `<span class="body">${ANIMAL_ART[w]()}</span>${(w === 'hen' ? HEN_SPECKS : SPECKS).map(([x, y, s]) => `<img class="speck" src="${IMG('mud')}" alt="" draggable="false" style="left:${x}%;top:${y}%;width:${s}%">`).join('')}`;

Scenes.farm = async sc => {
  sc.back.innerHTML = SCENERY.farm();
  let quiz = null;
  sc.hud({ repeat: () => (sc.resume ? sc.resume() : null) });
  const run = planRun('farm', FARM, 6);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'farm', FARM);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i], n = [2, 2, 3, 3, 4, 4][run.i];
    const options = shuffle([word, ...others(FARM, word, n - 1)]);
    const yard = sc.add(el('div', `yard n${n}`));
    const nodes = options.map((w, i) => {
      const b = button('beast muddy', muddyArt(w), w);
      b.style.setProperty('--i', i);
      yard.append(b);
      b.onclick = () => quiz.attempt(w, b);
      return b;
    });
    const target = nodes[options.indexOf(word)];
    quiz = new Quiz(sc, {
      word, target,
      lines: [`${cap(word)}!`, () => { Sfx.animal(word); }, `Wash the ${word}!`],
      again: [`${cap(word)}.`, `Wash the ${word}!`],
    });
    if (run.i === 0) await quiz.greet(['Oh no! Mud, mud, mud!', "Let's wash the animals!"]);
    const stopHand = first ? showHand(sc, target) : null;
    await quiz.ask();
    if (stopHand) stopHand();

    yard.classList.add('chosen');
    const bath = sc.add(el('div', 'bath', `<div class="bather">${ANIMAL_ART[word]()}</div>${pic('tub', 'tub')}`));
    const bather = $('.bather', bath);
    bather.style.visibility = 'hidden';
    target.style.visibility = 'hidden';
    await fly(sc, ANIMAL_ART[word](), $('.body', target), bather, { ms: 700 });
    bather.style.visibility = '';
    yard.remove(); Sfx.splash();
    await scrub(sc, bath, bather, word, first);

    bather.classList.add('is-happy', 'is-open');
    Sfx.sparkle(); Confetti.burst(30); hop(bather, 8);
    await sc.lines([() => Sfx.animal(word), `The ${word} is clean!`, 'Thank you!']);
    await yourTurn(sc, word, run.i, bather);
    await fly(sc, wordArt(word), bather, tray.slot(run.i));
    tray.fill(run.i, word); Sfx.sparkle();
    run.i++; Store.save();
    await sc.guard(animate(bath, [{ opacity: 1 }, { opacity: 0 }], 260));
    bath.remove();
    await Rest.pausePoint(sc);
  }
  await celebrate(sc, 'farm', run.list);
};

// Rubbing wears a spot away, a tap takes it off at once. If nobody helps, the mud
// goes away by itself after a while, so nobody gets stuck here. `mate` is a second one in the tub: [node, word].
async function scrub(sc, bath, bather, word, first, mate = null) {
  const mudOn = (who, w, few) => (w === 'hen' ? HEN_MUD : MUD_AT).slice(0, few).map(([x, y], i) => {
    const b = button('mud', pic('mud'), 'mud');
    Object.assign(b.style, { left: `${x}%`, top: `${y}%`, rotate: `${i * 53}deg` });
    b.life = 1;
    who.append(b);
    return b;
  });
  const spots = mate ? [...mudOn(bather, word, 4), ...mudOn(...mate, 4)] : mudOn(bather, word);
  const sponge = sc.add(el('div', 'sponge', pic('sponge')), bath);
  let done, idle = 0, last = null, stopHand = () => {};
  const clean = new Promise(r => { done = r; });
  const left = () => spots.filter(s => s.life > 0);
  const foam = (x, y) => {
    if ($$('.foam', bath).length > 12) return;
    const r = bath.getBoundingClientRect(), f = sc.add(el('div', 'foam', pic('foam')), bath);
    f.style.left = `${x - r.left}px`; f.style.top = `${y - r.top}px`;
    animate(f, [{ scale: '.3', opacity: 1 }, { scale: '1', opacity: 1, offset: 0.35 }, { scale: '1.1', opacity: 0 }], 1100, { easing: 'ease-out' }).then(() => f.remove());
  };
  const rub = (s, by) => {
    if (s.life <= 0) return;
    s.life -= by; s.style.opacity = Math.max(0.25, s.life);
    if (s.life > 0) return;
    s.classList.add('gone'); Sfx.bubble(MUD_AT.length - left().length);
    const r = s.getBoundingClientRect(); foam(r.left + r.width / 2, r.top + r.height / 2);
    if (!left().length) done();
  };
  const move = e => {
    if (Pause.n || !last) return;
    const r = bath.getBoundingClientRect(), way = Math.hypot(e.clientX - last.x, e.clientY - last.y);
    idle = 0; stopHand();
    sponge.classList.add('used');
    sponge.style.left = `${e.clientX - r.left}px`; sponge.style.top = `${e.clientY - r.top}px`;
    if (way < 5) return;
    last = { x: e.clientX, y: e.clientY };
    if (Math.random() < 0.3) foam(e.clientX, e.clientY);
    for (const s of left()) {
      const q = s.getBoundingClientRect();
      if (Math.hypot(q.left + q.width / 2 - e.clientX, q.top + q.height / 2 - e.clientY) < q.width * 0.85) rub(s, way / q.width / 1.6);
    }
  };
  const down = e => { last = { x: e.clientX, y: e.clientY }; if (!Pause.n) Sfx.pop(); move(e); };
  const up = () => { last = null; };
  bath.addEventListener('pointerdown', down);
  bath.addEventListener('pointermove', move);
  bath.addEventListener('pointerup', up);
  bath.addEventListener('pointercancel', up);
  spots.forEach(s => { s.onclick = () => { if (!Pause.n) { idle = 0; stopHand(); rub(s, 1); } }; });

  const cheer = () => sc.lines([...(mate ? [] : [`Wash the ${word}!`]), 'Rub, rub, rub!']);
  sc.resume = cheer;
  cheer();
  if (first) stopHand = showHand(sc, spots[0], spots[2]);
  const watch = setInterval(() => {
    if (Pause.n || !sc.alive) return;
    idle++;
    if (idle === 7) { stopHand(); stopHand = showHand(sc, left()[0], left()[left().length - 1]); cheer(); }
    if (idle > 15 && left().length) rub(left()[0], 1);
  }, 1000);
  sc.ending.push(() => clearInterval(watch));
  await sc.guard(clean);
  clearInterval(watch); stopHand(); sc.resume = null;
  sponge.remove();
  await sc.wait(250);
}
