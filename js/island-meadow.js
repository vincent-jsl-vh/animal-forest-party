'use strict';
// Island 1: hide and seek. Animals peek out of the grass; find the one you hear.

// Restores an unfinished run or plans a new one: every word once, then one more
// of the least practised, never twice in a row.
function planRun(id, words, rounds) {
  const mid = Store.s.mid[id];
  if (mid && Array.isArray(mid.list) && mid.i < mid.list.length) return mid;
  const list = shuffle(words);
  for (const w of Store.leastPractised(words)) if (list.length < rounds && w !== list[list.length - 1]) list.push(w);
  return (Store.s.mid[id] = { list: list.slice(0, rounds), i: 0 });
}
const others = (all, word, n) => shuffle(all.filter(w => w !== word)).slice(0, n);

Scenes.meadow = async sc => {
  sc.back.innerHTML = SCENERY.meadow();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('meadow', ANIMALS, 6);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'meadow', ANIMALS);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i];
    const n = [2, 2, 3, 3, 4, 4][run.i];
    const hiding = shuffle([word, ...others(ANIMALS, word, n - 1)]);
    const covers = shuffle(['bush', 'stump', 'grass', 'rock']);
    const field = sc.add(el('div', `field n${n}`));
    const spots = hiding.map((w, i) => {
      const b = button('spot', `<span class="hider">${ANIMAL_ART[w]()}</span><span class="cover">${PROPS[covers[i]]()}</span>`, w);
      b.style.setProperty('--i', i);
      field.append(b);
      b.onclick = () => quiz.attempt(w, b);
      return b;
    });
    const target = spots[hiding.indexOf(word)];
    const call = () => { Sfx.animal(word); animate($('.cover', target), [0, -3, 3, -2, 0].map(r => ({ rotate: `${r}deg` })), 640, { easing: 'ease-in-out' }); };
    quiz = new Quiz(sc, {
      word, target,
      lines: [`${cap(word)}!`, call, `Where is the ${word}?`],
      again: [`${cap(word)}.`, `Where is the ${word}?`],
    });
    if (run.i === 0) await quiz.greet(["Let's play hide and seek!"]);
    const stopHand = first ? showHand(sc, target) : null;
    await quiz.ask();
    if (stopHand) stopHand();

    field.classList.add('found'); target.classList.add('out');
    const hider = $('.hider', target);
    hider.classList.add('is-open');
    Sfx.pop(); Confetti.burst(26);
    await sc.lines([() => { Sfx.animal(word); hop(hider, 18); }, `Yes! ${cap(word)}!`, `Hello, ${word}!`]);
    await yourTurn(sc, word, run.i, hider);
    hider.classList.remove('is-open'); hider.classList.add('is-happy');
    await fly(sc, wordArt(word), hider, tray.slot(run.i));
    tray.fill(run.i, word); Sfx.sparkle();
    run.i++; Store.save();
    await sc.guard(animate(field, [{ opacity: 1 }, { opacity: 0 }], 260));
    field.remove();
    await Rest.pausePoint(sc);
  }
  await celebrate(sc, 'meadow', run.list);
};
