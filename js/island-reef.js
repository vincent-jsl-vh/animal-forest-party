'use strict';
// Island 17: Bear dives in the submarine. Find the sea animal and it plays with Bear.

const SEA_SAYS = {
  whale: ['Whoosh! The whale is big!'], turtle: ['Swim, turtle, swim!'], crab: ['Snap, snap, snap!'],
  octopus: ['Wiggle, wiggle, wiggle!'], dolphin: ['Jump, dolphin, jump!'],
};

// The submarine goes to the animal: beside it, or below it when there is no room.
async function diveTo(sc, sub, target) {
  const a = target.getBoundingClientRect(), s = sub.getBoundingClientRect(), r = sc.root.getBoundingClientRect();
  const beside = a.right + s.width * 0.95 < r.right;
  const x = beside ? a.right - s.width * 0.05 : Math.min(a.left, r.right - s.width), y = beside ? a.top + a.height * 0.2 : a.bottom - s.height * 0.05;
  sub.style.translate = `${x - s.left}px ${Math.min(y, r.bottom - s.height) - s.top}px`;
  Sfx.whoosh(); [0, 1, 2, 3].forEach(i => setTimeout(() => sc.alive && !Pause.n && Sfx.bubble(i), 200 + i * 230));
  await sc.wait(1200);
}

Scenes.reef = async sc => {
  sc.back.innerHTML = SCENERY.reef();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('reef', SEA, 6);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'reef', SEA);

  const sub = sc.add(button('sub', pic('sub'), 'submarine'));
  sub.onclick = () => { Sfx.bubble(3); if (quiz && !quiz.over) quiz.repeat(); };
  if (run.i === 0) await sc.lines([() => Sfx.splash(), 'Down, down, down!', "Let's look for sea animals!"]);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i], n = [2, 2, 3, 3, 4, 4][run.i];
    const options = shuffle([word, ...others(SEA, word, n - 1)]);
    const shoal = sc.add(el('div', `shoal n${n}`));
    const nodes = options.map((w, i) => {
      const b = button('swimmer', `<span class="glide" style="--i:${i}">${wordArt(w)}</span>`, w);
      shoal.append(b);
      b.onclick = () => quiz.attempt(w, b);
      return b;
    });
    const target = nodes[options.indexOf(word)];
    quiz = new Quiz(sc, {
      word, target, wrongLine: thatIs,
      lines: [`${cap(word)}!`, () => Sfx.sea(word), `Where is the ${word}?`],
      again: [`${cap(word)}.`, `Where is the ${word}?`],
    });
    const stopHand = first ? showHand(sc, target) : null;
    await quiz.ask();
    if (stopHand) stopHand();

    shoal.classList.add('chosen'); target.classList.add('picked');
    await diveTo(sc, sub, target);
    target.classList.add(`s-${word}`);
    Sfx.sea(word); Confetti.burst(16);
    await sc.lines([`Yes! ${cap(word)}!`, ...SEA_SAYS[word]]);
    await yourTurn(sc, word, run.i, target);
    await fly(sc, wordArt(word), target, tray.slot(run.i));
    tray.fill(run.i, word); Sfx.sparkle();
    run.i++; Store.save();
    sub.style.translate = '';
    await sc.guard(animate(shoal, [{ opacity: 1 }, { opacity: 0 }], 300));
    shoal.remove();
    await sc.wait(500);
    await Rest.pausePoint(sc);
  }
  quiz = null;
  await sc.lines(['Up, up, up!', 'Goodbye, sea friends!']);
  await celebrate(sc, 'reef', run.list);
};
