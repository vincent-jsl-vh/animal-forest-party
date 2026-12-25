'use strict';
// Island 9: action words. Find who is doing it, then stand up and do it together.

const DO_IT = {
  jump: ["Stand up! Let's jump!", 'Jump, jump, jump!'],
  run: ["Stand up! Let's run!", 'Run, run, run!'],
  dance: ["Stand up! Let's dance!", 'Dance, dance, dance!'],
  sleep: ["Shh! Let's sleep.", 'Sleep, sleep. Wake up!'],
  eat: ["Mmm! Let's eat!", 'Eat, eat! Yum, yum!'],
};

// Three friends on the sand do it, and the child does it with them. `words` come one after the other.
async function doTogether(sc, words, star, invite = DO_IT[words[0]][0]) {
  const pals = shuffle(ANIMALS.filter(a => a !== star)), troupe = sc.add(el('div', 'sand troupe'));
  for (const [k, word] of words.entries()) {
    troupe.innerHTML = [pals[0], star, pals[1]].map(a => `<div class="actor">${actArt(word, a)}</div>`).join('');
    if (!k) await sc.lines([invite]);
    let beat = 0;
    const drum = setInterval(() => {
      if (Pause.n || !sc.alive) return;
      if (word === 'sleep') { if (beat % 4 === 0) Sfx.yawn(); }
      else if (word === 'eat') { if (beat % 2 === 0) Sfx.crunch(); }
      else Sfx.marimba([392, 523, 659, 523][beat % 4], 0, 0.24);
      beat++;
    }, 420);
    sc.ending.push(() => clearInterval(drum));
    await sc.wait(900);
    await sc.lines([DO_IT[word][1]]);
    await sc.wait(1300);
    clearInterval(drum);
  }
  Sfx.good();
  await sc.lines(['Great job!']);
  return troupe;
}

Scenes.beach = async sc => {
  sc.back.innerHTML = SCENERY.beach();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('beach', ACTIONS, 6);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'beach', ACTIONS);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i], n = [2, 2, 3, 3, 4, 4][run.i];
    const options = shuffle([word, ...others(ACTIONS, word, n - 1)]);
    const actors = shuffle(ANIMALS);                       // the animal changes, so the action is what counts
    const sand = sc.add(el('div', `sand n${n}`));
    const nodes = options.map((w, i) => {
      const b = button('actor', actArt(w, actors[i]), w);
      sand.append(b);
      b.onclick = () => quiz.attempt(w, b);
      return b;
    });
    const target = nodes[options.indexOf(word)], star = actors[options.indexOf(word)];
    quiz = new Quiz(sc, {
      word, target,
      lines: [`${cap(word)}!`, `Show me ${word}!`],
      again: [`${cap(word)}.`, `Show me ${word}!`],
    });
    if (run.i === 0) await quiz.greet(["Let's play on the beach!"]);
    const stopHand = first ? showHand(sc, target) : null;
    await quiz.ask();
    if (stopHand) stopHand();

    sand.classList.add('chosen'); target.classList.add('picked');
    Confetti.burst(20);
    await sc.lines([`Yes! ${cap(word)}!`]);
    sand.remove();
    const troupe = await doTogether(sc, [word], star);
    await yourTurn(sc, word, run.i, troupe.children[1]);
    await fly(sc, wordArt(word), troupe.children[1], tray.slot(run.i));
    tray.fill(run.i, word); Sfx.sparkle();
    run.i++; Store.save();
    await sc.guard(animate(troupe, [{ opacity: 1 }, { opacity: 0 }], 260));
    troupe.remove();
    await Rest.pausePoint(sc);
  }
  await celebrate(sc, 'beach', run.list);
};
