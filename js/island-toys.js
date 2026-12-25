'use strict';
// Island 13: tidy up. Every toy does its trick, then it goes into the box.

const TRICK = {
  ball: 'Bounce, bounce, bounce!', doll: 'Hello! I am a doll!', robot: 'Beep, beep! I am a robot!',
  kite: 'Fly, kite, fly!', 'yo-yo': 'Up and down! Up and down!',
};

const toyBox = (sc, table) => sc.add(button('toybox', `${pic('toyback', 'inside')}<span class="kept"></span>${pic('toybox', 'front')}`, 'toy box'), table);
const keepIn = (n, words) => { $('.kept', n).innerHTML = [...new Set(words)].map(w => `<i>${wordArt(w)}</i>`).join(''); };

Scenes.toys = async sc => {
  sc.back.innerHTML = SCENERY.toys();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('toys', TOYS, 6);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'toys', TOYS);

  const table = sc.add(el('div', 'table'));
  const box = toyBox(sc, table);
  const fill = () => keepIn(box, run.list.slice(0, run.i));
  fill();
  if (run.i === 0) await sc.lines(['Toys, toys, toys!', "Let's clean up!"]);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i];
    const row = sc.add(el('div', 'fruits'), table);
    const options = shuffle([word, ...others(TOYS, word, [2, 2, 3, 3, 4, 4][run.i] - 1)]);
    const { nodes, right } = dragRow(sc, {
      row, words: options, art: wordArt, zone: box, quiz: () => quiz,
      onHold: b => box.classList.toggle('waiting', !!b),
      onWrong: () => animate(box, [0, -3, 3, -2, 0].map(r => ({ rotate: `${r}deg` })), 560, { easing: 'ease-in-out' }),
    });
    const target = nodes[options.indexOf(word)];
    quiz = new Quiz(sc, {
      word, target,
      lines: [`${cap(word)}!`, `Put the ${word} in the box!`],
      again: [`${cap(word)}.`, `Put the ${word} in the box!`],
    });
    const stopHand = first ? showHand(sc, target, box) : null;
    await quiz.ask();
    if (stopHand) stopHand();
    const given = await sc.guard(right);

    given.style.opacity = 0; row.classList.add('gone');
    const star = sc.add(el('div', `trick t-${word}`, `<span>${wordArt(word)}</span>`));
    animate(star, [{ scale: '.4' }, { scale: '1' }], 360);
    Sfx.good(); Confetti.burst(20);
    await sc.lines([`Yes! ${cap(word)}!`, TRICK[word]]);
    await yourTurn(sc, word, run.i, star);
    star.style.visibility = 'hidden';
    await fly(sc, wordArt(word), star, $('.kept', box), { ms: 620 });
    star.remove(); row.remove();
    run.i++; Store.save();
    fill(); Sfx.clunk(); hop(box, 4);
    await fly(sc, wordArt(word), box, tray.slot(run.i - 1));
    tray.fill(run.i - 1, word); Sfx.sparkle();
    await Rest.pausePoint(sc);
  }
  await sc.lines(['All clean!']);
  await celebrate(sc, 'toys', run.list);
};
