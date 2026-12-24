'use strict';
// Island 19: how do the friends feel? Find the one you hear, and Bear helps with a hug.

const COMFORT = {
  happy: { lines: ['Ha, ha, ha!', "Let's laugh together!"], end: '' },
  sad: { lines: ["Don't be sad!", 'Here is a big hug!'], end: 'Thank you! I feel happy!' },
  angry: { lines: ["It's okay!", 'Breathe in. Breathe out.'], end: 'Thank you! I feel good!' },
  sleepy: { lines: ['Good night!', 'Sleep well!'], end: '' },
  scared: { lines: ["Don't be scared!", 'I am here with you!'], end: 'Thank you! I feel good!' },
};

Scenes.hugs = async sc => {
  sc.back.innerHTML = SCENERY.hugs();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('hugs', FEELINGS, 6);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'hugs', FEELINGS);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i], n = [2, 2, 3, 3, 4, 4][run.i];
    const options = shuffle([word, ...others(FEELINGS, word, n - 1)]);
    // A different animal every time, so the child looks at the face.
    const friends = shuffle(['cat', 'dog', 'rabbit', 'panda', 'lion', 'monkey']);
    const yard = sc.add(el('div', `yard moody n${n}`));
    const nodes = options.map((w, i) => {
      const b = button('beast', `<span class="body">${feelArt(w, friends[i])}</span>`, w);
      yard.append(b);
      b.onclick = () => quiz.attempt(w, b);
      return b;
    });
    const at = options.indexOf(word), target = nodes[at];
    quiz = new Quiz(sc, {
      word, target, wrongLine: thatIs,
      lines: [`${cap(word)}!`, () => Sfx.feeling(word), `Who is ${word}?`],
      again: [`${cap(word)}.`, `Who is ${word}?`],
    });
    if (run.i === 0) await quiz.greet(['Welcome to the hug house!', 'How do you feel?']);
    const stopHand = first ? showHand(sc, target) : null;
    await quiz.ask();
    if (stopHand) stopHand();

    yard.classList.add('chosen'); target.classList.add('picked');
    await sc.lines([`Yes! ${cap(word)}!`]);
    await yourTurn(sc, word, run.i, target);
    // Bear walks in from the nearer side and stands close to the friend.
    const bear = sc.add(el('div', 'hugger', ANIMAL_ART.bear()));
    const a = target.getBoundingClientRect(), b = bear.getBoundingClientRect(), r = sc.root.getBoundingClientRect();
    const left = a.left + a.width / 2 >= r.left + r.width / 2, y = a.bottom - b.bottom;
    const x = Math.max(r.left, Math.min(r.right - b.width, left ? a.left - b.width * 0.62 : a.right - b.width * 0.38)) - b.left;
    bear.style.translate = `${left ? r.left - b.left - b.width : r.right - b.left}px ${y}px`;
    await sc.wait(60);
    bear.style.translate = `${x}px ${y}px`;
    Sfx.whoosh();
    await sc.wait(850);
    bear.classList.add('is-happy'); target.classList.add('hugged');
    for (let i = 0; i < 7; i++) {
      const h = sc.add(el('span', 'love', pic('heart')), target);
      h.style.cssText = `left:${10 + Math.random() * 80}%;animation-delay:${i * 0.22}s;--sway:${(Math.random() - 0.5) * 60}%`;
    }
    Sfx.sparkle();
    await sc.lines(COMFORT[word].lines);
    if (COMFORT[word].end) {
      $('.feel', target).className = 'feel feel-happy is-happy is-open';      // the face cheers up
      Sfx.good(); hop(target, 8); Confetti.burst(16);
      await sc.lines([COMFORT[word].end]);
    } else if (word === 'happy') { hop(target, 10); hop(bear, 10); Sfx.feeling('happy'); await sc.wait(600); }
    await fly(sc, wordArt(word), target, tray.slot(run.i));
    tray.fill(run.i, word); Sfx.sparkle();
    run.i++; Store.save();
    await sc.guard(Promise.all([yard, bear].map(q => animate(q, [{ opacity: 1 }, { opacity: 0 }], 260))));
    yard.remove(); bear.remove();
    await Rest.pausePoint(sc);
  }
  await celebrate(sc, 'hugs', run.list);
};
