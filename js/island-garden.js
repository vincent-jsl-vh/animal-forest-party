'use strict';
// Island 16: find the vegetable, then pull, pull, pull until it pops out of the soil.

Scenes.garden = async sc => {
  sc.back.innerHTML = SCENERY.garden();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('garden', VEGGIES, 6);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'garden', VEGGIES);

  const rabbit = sc.add(el('div', 'gardener', ANIMAL_ART.rabbit()));
  const crate = sc.add(el('div', 'crate', `<span class="kept"></span>${pic('basket')}`));
  const fill = () => { $('.kept', crate).innerHTML = [...new Set(run.list.slice(0, run.i))].map(w => `<i>${wordArt(w)}</i>`).join(''); };
  fill();
  if (run.i === 0) await sc.lines(['Welcome to the garden!', "Let's pull some veggies!"]);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i], n = [2, 2, 3, 3, 4, 4][run.i];
    const options = shuffle([word, ...others(VEGGIES, word, n - 1)]);
    const patch = sc.add(el('div', `patch n${n}`));
    let pulled = null;
    const nodes = options.map((w, i) => {
      const b = button('plant', `<span class="root" style="--i:${i}">${wordArt(w)}</span><span class="soil">${pic('mound')}</span>`, w);
      patch.append(b);
      b.onclick = () => { if (pulled) { if (b === target) pulled(); } else quiz.attempt(w, b); };
      return b;
    });
    const target = nodes[options.indexOf(word)];
    quiz = new Quiz(sc, {
      word, target, wrongLine: thatIs,
      lines: [`${cap(word)}!`, `Where is the ${word}?`],
      again: [`${cap(word)}.`, `Where is the ${word}?`],
    });
    const stopHand = first ? showHand(sc, target) : null;
    await quiz.ask();
    if (stopHand) stopHand();

    // Three pulls: every tap is one; without a tap the rabbit goes on alone.
    patch.classList.add('chosen'); target.classList.add('picked');
    const next = () => new Promise(r => { pulled = r; });
    let tap = next();
    await sc.lines([`Yes! ${cap(word)}!`, "Let's pull!"]);
    const stop = first ? showHand(sc, target) : () => {};
    for (let i = 1, helped = true; i <= 3; i++) {
      helped = await sc.guard(Promise.race([tap.then(() => true), sleep(helped ? 3200 : 1100).then(() => false)]));
      await sc.guard(Pause.gate());
      stop(); tap = next();
      Sfx.pull(i); hop(rabbit, 6);
      target.style.setProperty('--up', i * 2.4);
      target.classList.add('tug');
      sc.say('Pull!');
      await sc.wait(520);
      target.classList.remove('tug');
    }
    pulled = () => {};
    const root = $('.root', target);
    Sfx.cork(); Confetti.burst(20); rabbit.classList.add('is-happy');
    root.style.visibility = 'hidden';
    await fly(sc, wordArt(word), root, $('.kept', crate), { ms: 820 });
    run.i++; Store.save();
    fill(); Sfx.clunk(); hop(crate, 5);
    await sc.lines(['Pop!', `What a nice ${word}!`]);
    await yourTurn(sc, word, run.i - 1, rabbit);
    await fly(sc, wordArt(word), crate, tray.slot(run.i - 1));
    tray.fill(run.i - 1, word); Sfx.sparkle();
    rabbit.classList.remove('is-happy');
    await sc.guard(animate(patch, [{ opacity: 1 }, { opacity: 0 }], 240));
    patch.remove();
    await Rest.pausePoint(sc);
  }
  quiz = null;
  rabbit.classList.add('is-happy');
  await sc.lines(['Look at our basket!', 'Yummy veggies!']);
  await celebrate(sc, 'garden', run.list);
};
