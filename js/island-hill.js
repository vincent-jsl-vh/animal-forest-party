'use strict';
// Island 7: "Touch my nose!" The child touches Bear, Bear reacts, then the child touches their own.

// Touch areas on the bear picture (345 x 405): centre x, centre y, width, height.
const HOT = {
  ears: [[68, 92, 66, 64], [250, 90, 66, 64]],
  eyes: [[112, 122, 54, 52], [206, 120, 54, 52]],
  nose: [[160, 144, 52, 45]],
  mouth: [[160, 188, 92, 44]],
  hands: [[62, 286, 74, 78], [290, 284, 74, 78]],
};
const partLine = w => (PLURAL.has(w) ? `Those are my ${w}.` : `That's my ${w}.`);

// The big bear with a touch area on every part of him, and what he does when he is touched.
function touchBear(sc, touch) {
  const bear = sc.add(el('div', 'big-bear', ANIMAL_ART.bear())), head = $('.head', bear), spots = {};
  for (const w of BODY) {
    spots[w] = HOT[w].map(([x, y, a, b]) => {
      const n = button(`hot h-${w}`, '', w);
      Object.assign(n.style, { left: `${(x - a / 2) / 3.45}%`, top: `${(y - b / 2) / 4.05}%`, width: `${a / 3.45}%`, height: `${b / 4.05}%` });
      n.onclick = () => touch(w, head);
      bear.append(n);
      return n;
    });
  }
  animate(bear, [{ transform: 'translateY(60%)' }, { transform: 'none' }], 700);
  const react = {
    async eyes() { bear.classList.add('is-sleepy'); Sfx.pop(); await sc.lines(['Peek-a-boo!']); bear.classList.remove('is-sleepy'); hop(bear, 3); },
    async ears() { Sfx.sparkle(); animate(head, [0, -9, 9, -9, 9, 0].map(r => ({ transform: `rotate(${r}deg)` })), 1000, { easing: 'ease-in-out' }); await sc.lines(['Hee hee hee!']); },
    async nose() { bear.classList.add('is-yawning'); await sc.lines(['Ah, ah...']); bear.classList.remove('is-yawning'); Sfx.sneeze(); animate(head, [{ transform: 'none' }, { transform: 'translateY(16px) rotate(5deg)' }, { transform: 'none' }], 480); await sc.lines(['Achoo!']); },
    async mouth() { bear.classList.add('is-open', 'is-happy'); hop(bear, 3); await sc.lines(['Ha ha ha!']); bear.classList.remove('is-open', 'is-happy'); },
    async hands() { bear.classList.add('is-waving', 'is-open'); Sfx.good(); await sc.lines(['High five!']); bear.classList.remove('is-waving', 'is-open'); },
  };
  return { bear, head, spots, react };
}

Scenes.hill = async sc => {
  sc.back.innerHTML = SCENERY.hill();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('hill', BODY, 6);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'hill', BODY);

  const { bear, head, spots, react } = touchBear(sc, (w, node) => quiz && quiz.attempt(w, node));
  if (run.i === 0) await sc.lines(["Let's play a touching game!"]);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i];
    quiz = new Quiz(sc, {
      word, target: spots[word], wrongLine: partLine,
      lines: [`${cap(word)}!`, `Touch my ${word}!`],
      again: [`${cap(word)}.`, `Touch my ${word}!`],
    });
    const stopHand = first ? showHand(sc, spots[word][0]) : null;
    await quiz.ask();
    if (stopHand) stopHand();

    Confetti.burst(20);
    await react[word]();
    // Now the child does it for real.
    const card = sc.add(el('div', 'your-turn', wordArt(word)));
    animate(card, [{ scale: '.2', opacity: 0 }, { scale: '1', opacity: 1 }], 480);
    bear.classList.add('is-happy');
    await sc.lines([`Now touch your ${word}!`]);
    for (const f of [523, 659, 784]) { Sfx.marimba(f); hop(card, 5); await sc.wait(720); }
    await sc.lines([`Yes! Your ${word}!`]);
    await yourTurn(sc, word, run.i, card);
    bear.classList.remove('is-happy');
    await fly(sc, wordArt(word), card, tray.slot(run.i));
    card.remove();
    tray.fill(run.i, word); Sfx.sparkle();
    run.i++; Store.save();
    await Rest.pausePoint(sc);
  }
  bear.remove();
  await celebrate(sc, 'hill', run.list);
};
