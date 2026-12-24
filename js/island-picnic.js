'use strict';
// Island 2: feed the hungry animal. Drag the fruit over, or tap the fruit and then the animal.

Scenes.picnic = async sc => {
  sc.back.innerHTML = SCENERY.picnic();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('picnic', FRUITS, 6);
  if (!run.guests) run.guests = [...shuffle(ANIMALS), pick(ANIMALS)];
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'picnic', FRUITS);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i], guest = run.guests[run.i];
    // The bubble shows the fruit at first; in the second half it asks the child to listen,
    // and the picture appears after one mistake.
    const listenOnly = run.i >= 3;
    const table = sc.add(el('div', 'table'));
    const eater = sc.add(button('eater', `<span class="body">${ANIMAL_ART[guest]()}</span>`, guest), table);
    const bubble = sc.add(el('div', `bubble${listenOnly ? ' listen' : ''}`, `${pic('bubble')}<span class="want">${FRUIT_ART[word]()}</span><span class="ear">${ICONS.speaker}</span>`), table);
    const row = sc.add(el('div', 'fruits'), table);
    const showWant = () => { if (bubble.classList.contains('listen')) { bubble.classList.remove('listen'); hop(bubble); } };
    bubble.onclick = () => quiz.repeat();

    const options = shuffle([word, ...others(FRUITS, word, [2, 2, 3, 3, 4, 4][run.i] - 1)]);
    let held = null;
    const { nodes, right } = dragRow(sc, {
      row, words: options, art: w => FRUIT_ART[w](), zone: eater, quiz: () => quiz,
      onHold: b => { held = b; eater.classList.toggle('is-open', !!b); eater.classList.toggle('waiting', !!b); },
      onWrong: () => { showWant(); animate($('.body', eater), [0, -4, 4, -3, 0].map(r => ({ rotate: `${r}deg` })), 560, { easing: 'ease-in-out' }); },
    });
    const target = nodes[options.indexOf(word)];

    quiz = new Quiz(sc, {
      word, target, onGlow: showWant,
      lines: [`The ${guest} is hungry.`, () => { Sfx.animal(guest); eater.classList.add('is-open'); setTimeout(() => held || eater.classList.remove('is-open'), 700); }, `${cap(word)}, please!`],
      again: [`${cap(word)}.`, `${cap(word)}, please!`],
    });
    if (run.i === 0) await quiz.greet(["It's picnic time!"]);
    const stopHand = first ? showHand(sc, target, $('.body', eater)) : null;
    await quiz.ask();
    if (stopHand) stopHand();
    const bite = await sc.guard(right);

    eater.classList.add('is-open');
    const at = getComputedStyle(bite).translate;
    animate(bite, [{ translate: at, scale: '1', opacity: 1 }, { translate: at, scale: '.15', opacity: 0 }], 420, { easing: 'ease-in', fill: 'forwards' });
    await sc.wait(330);
    eater.classList.remove('is-open'); eater.classList.add('is-chewing', 'is-happy');
    Sfx.crunch(); bubble.classList.add('gone'); row.classList.add('gone');
    await sc.wait(900);
    eater.classList.remove('is-chewing'); Confetti.burst(26); hop(eater, 8);
    await sc.lines([`Yum! ${cap(word)}!`, `Thank you!`]);
    await yourTurn(sc, word, run.i, eater);
    await fly(sc, wordArt(word), bubble, tray.slot(run.i));
    tray.fill(run.i, word); Sfx.sparkle();
    run.i++; Store.save();
    await sc.guard(animate(table, [{ opacity: 1 }, { opacity: 0 }], 260));
    table.remove();
    await Rest.pausePoint(sc);
  }
  await celebrate(sc, 'picnic', run.list);
};
