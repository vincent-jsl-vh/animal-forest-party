'use strict';
// Island 18: the castle has five dark windows. Every shape lights one of them.

// Where the windows are in the 640 x 560 picture: centre and size, the same as HOLES in tools/gouache-valley.js.
const WINDOWS = { circle: [320, 134, 104], square: [118, 268, 92], triangle: [522, 268, 96], heart: [232, 300, 92], diamond: [410, 300, 96] };

const castleFort = (sc, table) => sc.add(button('fort', pic('castle') + SHAPES.map(w => `<span class="hole h-${w}" style="--x:${WINDOWS[w][0]};--y:${WINDOWS[w][1]};--s:${WINDOWS[w][2]}"></span>`).join(''), 'castle'), table);
// `text` may have a colour: "blue circle".
const lightWindow = (fort, text) => { const h = $(`.h-${partsOf(text).pop()}`, fort); h.innerHTML = wordArt(text); h.classList.add('on'); return h; };

Scenes.castle = async sc => {
  sc.back.innerHTML = SCENERY.castle();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('castle', SHAPES, 5);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'castle', SHAPES);

  const table = sc.add(el('div', 'table'));
  const fort = castleFort(sc, table), light = w => lightWindow(fort, w);
  run.list.slice(0, run.i).forEach(light);
  if (run.i === 0) await sc.lines(['Look! A castle!', 'It needs some windows!']);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i];
    const row = sc.add(el('div', 'fruits'), table);
    const options = shuffle([word, ...others(SHAPES, word, [2, 3, 3, 4, 4][run.i] - 1)]);
    const { nodes, right } = dragRow(sc, {
      row, words: options, art: wordArt, zone: fort, quiz: () => quiz,
      onHold: b => fort.classList.toggle('waiting', !!b),
      onWrong: () => animate(fort, [0, -2, 2, -1, 0].map(r => ({ rotate: `${r}deg` })), 560, { easing: 'ease-in-out' }),
    });
    const target = nodes[options.indexOf(word)];
    quiz = new Quiz(sc, {
      word, target, wrongLine: thatIs,
      lines: [`${cap(word)}!`, `Put the ${word} on the castle!`],
      again: [`${cap(word)}.`, `Put the ${word} on the castle!`],
    });
    const stopHand = first ? showHand(sc, target, fort) : null;
    await quiz.ask();
    if (stopHand) stopHand();
    const given = await sc.guard(right);

    given.style.opacity = 0; row.classList.add('gone');
    await fly(sc, wordArt(word), given, $(`.h-${word}`, fort), { ms: 620 });
    const hole = light(word);
    Sfx.clunk(); Sfx.sparkle(); Confetti.burst(20);
    animate(hole, [{ scale: '1.5' }, { scale: '1' }], 420);
    await sc.lines([`Yes! ${cap(word)}!`, `A ${word} window!`]);
    await yourTurn(sc, word, run.i, fort);
    row.remove();
    await fly(sc, wordArt(word), hole, tray.slot(run.i));
    tray.fill(run.i, word);
    run.i++; Store.save();
    await Rest.pausePoint(sc);
  }
  quiz = null;
  fort.classList.add('lit'); Sfx.good();
  await sc.lines(['Wow! What a pretty castle!']);
  await celebrate(sc, 'castle', run.list);
};
