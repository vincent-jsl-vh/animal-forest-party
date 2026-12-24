'use strict';
// Island 10: Bear is cold. Put the clothes on, one after another, until Bear is warm.

Scenes.snow = async sc => {
  sc.back.innerHTML = SCENERY.snow();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('snow', CLOTHES, 5);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'snow', CLOTHES);

  const table = sc.add(el('div', 'table'));
  const bear = sc.add(button('eater dresser cold', '<span class="body"></span>', 'bear'), table);
  const body = $('.body', bear);
  const dress = () => { body.innerHTML = ANIMAL_ART.bear(run.list.slice(0, run.i)); };
  dress();
  if (run.i === 0) await sc.lines(["Brr! It's snowing.", "I'm cold! Help me, please!"]);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i], order = word === 'bag' ? 'Give me the bag!' : `Put on the ${word}!`;
    const row = sc.add(el('div', 'fruits'), table);
    // Things that are not on yet come first; near the end some spare ones fill the row.
    const rest = [...shuffle(run.list.slice(run.i + 1)), ...shuffle(run.list.slice(0, run.i))];
    const options = shuffle([word, ...rest.slice(0, [1, 1, 2, 2, 2][run.i])]);
    const { nodes, right } = dragRow(sc, {
      row, words: options, art: w => pic(w), zone: bear, quiz: () => quiz,
      onHold: b => { bear.classList.toggle('is-open', !!b); bear.classList.toggle('waiting', !!b); },
      onWrong: () => animate(body, [0, -4, 4, -3, 0].map(r => ({ rotate: `${r}deg` })), 560, { easing: 'ease-in-out' }),
    });
    const target = nodes[options.indexOf(word)];
    quiz = new Quiz(sc, { word, target, lines: [`${cap(word)}!`, order], again: [`${cap(word)}.`, order] });
    const stopHand = first ? showHand(sc, target, body) : null;
    await quiz.ask();
    if (stopHand) stopHand();
    const given = await sc.guard(right);

    given.style.opacity = 0;
    row.classList.add('gone');
    run.i++; Store.save();
    dress();
    bear.classList.add('is-happy'); bear.classList.toggle('cold', run.i < 3);
    Sfx.pop(); Sfx.sparkle(); hop(bear, 6); Confetti.burst(20);
    await sc.lines([`Yes! ${cap(word)}!`, `I like my ${word}!`]);
    await yourTurn(sc, word, run.i - 1, bear);
    await fly(sc, wordArt(word), given, tray.slot(run.i - 1));
    tray.fill(run.i - 1, word);
    bear.classList.remove('is-happy', 'is-open');
    row.remove();
    await Rest.pausePoint(sc);
  }
  bear.classList.add('is-happy', 'is-open', 'proud');
  Sfx.good();
  await sc.lines(["I'm warm now!", 'Thank you!']);
  await celebrate(sc, 'snow', run.list, ANIMAL_ART.bear(CLOTHES));
};
