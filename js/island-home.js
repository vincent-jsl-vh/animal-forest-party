'use strict';
// Island 14: the bear family looks out of the windows. Say hello and get some love.

const CALL = { mom: 'Mom', dad: 'Dad', baby: 'the baby', grandma: 'Grandma', grandpa: 'Grandpa' };

// Somebody at a window, and little hearts that rise from somebody.
const windowArt = (inner, i) => `<span class="room">${pic('pane')}<span class="kin" style="--i:${i}">${inner}</span></span>${pic('frame')}`;
function hearts(sc, node) {
  for (let i = 0; i < 7; i++) {
    const h = sc.add(el('span', 'love', pic('heart')), node);
    h.style.cssText = `left:${10 + Math.random() * 80}%;animation-delay:${i * 0.22}s;--sway:${(Math.random() - 0.5) * 60}%`;
  }
}

Scenes.home = async sc => {
  sc.back.innerHTML = SCENERY.home();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('home', FAMILY, 6);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'home', FAMILY);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i], n = [2, 2, 3, 3, 4, 4][run.i], who = CALL[word];
    const options = shuffle([word, ...others(FAMILY, word, n - 1)]);
    const wall = sc.add(el('div', `windows n${n}`));
    const nodes = options.map((w, i) => {
      const b = button('casement', windowArt(wordArt(w), i), w);
      wall.append(b);
      b.onclick = () => quiz.attempt(w, b);
      return b;
    });
    const target = nodes[options.indexOf(word)];
    quiz = new Quiz(sc, {
      word, target, wrongLine: w => `That's ${CALL[w]}.`,
      lines: [() => Sfx.knock(), `${cap(word)}!`, `Where is ${who}?`],
      again: [`${cap(word)}.`, `Where is ${who}?`],
    });
    if (run.i === 0) await quiz.greet(['Welcome to my home!', 'Say hello to my family!']);
    const stopHand = first ? showHand(sc, target) : null;
    await quiz.ask();
    if (stopHand) stopHand();

    wall.classList.add('chosen'); target.classList.add('picked', 'is-happy');
    hearts(sc, target);
    Sfx.sparkle(); hop($('.kin', target), 10);
    await sc.lines([word === 'baby' ? 'Hello, baby!' : `Hello, ${who}!`, 'I love you!']);
    await yourTurn(sc, word, run.i, target);
    await fly(sc, wordArt(word), $('.room', target), tray.slot(run.i));
    tray.fill(run.i, word); Sfx.sparkle();
    run.i++; Store.save();
    await sc.guard(animate(wall, [{ opacity: 1 }, { opacity: 0 }], 260));
    wall.remove();
    await Rest.pausePoint(sc);
  }
  await celebrate(sc, 'home', run.list);
};
