'use strict';
// Island 11: find the animal and take its picture.

// "Say cheese!" The camera flashes and the photo comes out. `inner` is everybody who is on it.
async function takePhoto(sc, inner, cls = '') {
  await sc.lines(['Say cheese!']);
  Sfx.camera();
  const flash = sc.add(el('div', 'flash'), sc.root);
  animate(flash, [{ opacity: 0.95 }, { opacity: 0 }], 620, { easing: 'ease-out' }).then(() => flash.remove());
  const photo = sc.add(el('div', 'photo is-happy', `<span class="shot ${cls}"><img class="bg" src="${IMG('bg-zoo')}" alt="" draggable="false">${inner}</span>`));
  animate(photo, [{ scale: '.4', opacity: 0 }, { scale: '1', opacity: 1 }], 520);
  Confetti.burst(20);
  return photo;
}

Scenes.zoo = async sc => {
  sc.back.innerHTML = SCENERY.zoo();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('zoo', ZOO, 6);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'zoo', ZOO);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i], n = [2, 2, 3, 3, 4, 4][run.i];
    const options = shuffle([word, ...others(ZOO, word, n - 1)]);
    const yard = sc.add(el('div', `yard n${n}`));
    const nodes = options.map((w, i) => {
      const b = button('beast', `<span class="body">${ANIMAL_ART[w]()}</span>`, w);
      b.style.setProperty('--i', i);
      yard.append(b);
      b.onclick = () => quiz.attempt(w, b);
      return b;
    });
    const target = nodes[options.indexOf(word)];
    quiz = new Quiz(sc, {
      word, target,
      lines: [`${cap(word)}!`, () => { Sfx.animal(word); }, `Where is the ${word}?`],
      again: [`${cap(word)}.`, `Where is the ${word}?`],
    });
    if (run.i === 0) await quiz.greet(['Welcome to the zoo!', "Let's take some photos!"]);
    const stopHand = first ? showHand(sc, target) : null;
    await quiz.ask();
    if (stopHand) stopHand();

    yard.classList.add('chosen'); target.classList.add('picked', 'is-happy');
    hop(target, 8);
    const photo = await takePhoto(sc, ANIMAL_ART[word]());
    await sc.lines([() => { Sfx.animal(word); }, `Yes! ${cap(withArticle(word))}!`, 'What a nice photo!']);
    await yourTurn(sc, word, run.i, photo);
    await fly(sc, wordArt(word), photo, tray.slot(run.i));
    tray.fill(run.i, word); Sfx.sparkle();
    run.i++; Store.save();
    await sc.guard(Promise.all([animate(photo, [{ opacity: 1 }, { opacity: 0 }], 260), animate(yard, [{ opacity: 1 }, { opacity: 0 }], 260)]));
    photo.remove(); yard.remove();
    await Rest.pausePoint(sc);
  }
  await celebrate(sc, 'zoo', run.list);
};
