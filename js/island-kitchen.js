'use strict';
// Island 12: Bear asks for food from the shelf. The table fills up, then Bear eats it all.

Scenes.kitchen = async sc => {
  sc.back.innerHTML = SCENERY.kitchen();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('kitchen', FOOD, 5);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'kitchen', FOOD);

  const chef = sc.add(button('chef', ANIMAL_ART.bear(), 'bear'));
  const counter = sc.add(el('div', 'counter', pic('counter')), sc.root);
  const table = sc.add(el('div', 'served', '<i></i>'.repeat(run.list.length)), sc.root);
  const serve = (i, w) => { table.children[i].innerHTML = wordArt(w); };
  run.list.slice(0, run.i).forEach((w, i) => serve(i, w));
  chef.onclick = () => quiz && quiz.repeat();
  if (run.i === 0) await sc.lines(["I'm hungry!", "Let's make breakfast!"]);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i];
    const options = shuffle([word, ...others(FOOD, word, [2, 3, 3, 4, 4][run.i] - 1)]);
    const shelf = sc.add(el('div', `shelf-row n${options.length}`));
    const nodes = options.map(w => {
      const b = button('dish', wordArt(w), w);
      shelf.append(b);
      b.onclick = () => quiz.attempt(w, b);
      return b;
    });
    const target = nodes[options.indexOf(word)];
    quiz = new Quiz(sc, {
      word, target,
      lines: [`${cap(word)}!`, `Can I have the ${word}, please?`],
      again: [`${cap(word)}.`, `The ${word}, please!`],
    });
    const stopHand = first ? showHand(sc, target) : null;
    await quiz.ask();
    if (stopHand) stopHand();

    target.style.visibility = 'hidden';
    const place = table.children[run.i];
    await fly(sc, wordArt(word), target, place, { ms: 700 });
    serve(run.i, word); Sfx.clunk();
    chef.classList.add('is-happy'); hop(chef, 6); Confetti.burst(18);
    await sc.lines([`Yes! ${cap(word)}!`, 'Thank you!']);
    await yourTurn(sc, word, run.i, chef);
    await fly(sc, wordArt(word), place, tray.slot(run.i));
    tray.fill(run.i, word); Sfx.sparkle();
    chef.classList.remove('is-happy');
    run.i++; Store.save();
    await sc.guard(animate(shelf, [{ opacity: 1 }, { opacity: 0 }], 240));
    shelf.remove();
    await Rest.pausePoint(sc);
  }

  quiz = null;
  await sc.lines(["Now let's eat!"]);
  chef.classList.add('is-chewing', 'is-happy');
  for (const dish of [...table.children]) {
    Sfx.crunch();
    animate(dish, [{ scale: '1', opacity: 1 }, { scale: '.1', opacity: 0 }], 420, { easing: 'ease-in', fill: 'forwards' });
    await sc.wait(520);
  }
  chef.classList.remove('is-chewing');
  await sc.lines(['Yum, yum, yum!']);
  counter.remove(); table.remove();
  await celebrate(sc, 'kitchen', run.list);
};
