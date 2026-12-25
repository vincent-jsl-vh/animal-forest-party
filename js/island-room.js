'use strict';
// Island 20: the room is dark. The torch follows the finger; everything that is found stays bright.

// The dark and the light of the torch, which follows the finger. Returns {dark, shineOn(node)}.
function torch(sc) {
  const dark = sc.add(el('div', 'dark'), sc.root);
  const shine = (x, y) => { dark.style.setProperty('--tx', `${x}px`); dark.style.setProperty('--ty', `${y}px`); };
  const point = e => { const r = sc.root.getBoundingClientRect(); shine(e.clientX - r.left, e.clientY - r.top); };
  sc.root.addEventListener('pointermove', point);
  sc.root.addEventListener('pointerdown', point);
  return { dark, shineOn(node) { const a = node.getBoundingClientRect(), r = sc.root.getBoundingClientRect(); shine(a.left + a.width / 2 - r.left, a.top + a.height / 2 - r.top); } };
}

Scenes.room = async sc => {
  sc.back.innerHTML = SCENERY.room();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('room', BEDROOM, 5);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'room', BEDROOM);

  sc.add(el('div', 'ledge', pic('board')));
  const things = {};
  for (const w of ['bed', 'table', 'chair', 'book', 'cup']) {
    const b = things[w] = sc.add(button(`thing th-${w}`, wordArt(w), w));
    b.onclick = () => {
      if (b.classList.contains('lit') || !quiz || quiz.over) { Sfx.pop(); hop(b, 5); if (!quiz || !quiz.over) sc.say(`${cap(w)}!`); return; }
      quiz.attempt(w, b);
    };
  }
  run.list.slice(0, run.i).forEach(w => things[w].classList.add('lit'));
  const { dark, shineOn } = torch(sc);
  if (run.i === 0) await sc.lines(["It's dark!", "Let's use the light!"]);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i], target = things[word];
    quiz = new Quiz(sc, {
      word, target, wrongLine: thatIs,
      lines: [`${cap(word)}!`, `Find the ${word}!`],
      again: [`${cap(word)}.`, `Where is the ${word}?`],
    });
    const stopHand = first ? showHand(sc, target) : null;
    if (first) shineOn(target);
    await quiz.ask();
    if (stopHand) stopHand();

    target.classList.add('lit', 'picked'); Confetti.burst(18);
    await sc.lines([`Yes! ${cap(word)}!`, `I see the ${word}!`]);
    await yourTurn(sc, word, run.i, target);
    target.classList.remove('picked');
    await fly(sc, wordArt(word), target, tray.slot(run.i));
    tray.fill(run.i, word); Sfx.sparkle();
    run.i++; Store.save();
    await Rest.pausePoint(sc);
  }

  // Lights on, and Bear goes to bed.
  quiz = null;
  dark.classList.add('off'); Sfx.good();
  Object.values(things).forEach(n => n.classList.remove('lit'));
  await sc.lines(['What a cozy room!']);
  const head = sc.add(el('span', 'tucked is-sleepy', headOnly(creature('bear')) + EXTRA.sleep()), things.bed);
  animate(head, [{ scale: '.4', opacity: 0 }, { scale: '1', opacity: 1 }], 480);
  Sfx.yawn();
  await sc.lines(['Good night, Bear!', 'Sweet dreams!']);
  await celebrate(sc, 'room', run.list);
};
