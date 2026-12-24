'use strict';
// Island 3: build the bridge. Three coloured planks, then three counted stepping stones.

Scenes.bridge = async sc => {
  sc.back.innerHTML = SCENERY.bridge();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  let run = Store.s.mid.bridge;
  if (!run || !Array.isArray(run.list) || run.i >= run.list.length) {
    // Red and one come back in the voice cave, so the first visit always teaches them.
    const fresh = !Store.isDone('bridge');
    const three = (all, must) => {
      const l = Store.leastPractised(all).slice(0, 3);
      if (fresh && !l.includes(must)) l[2] = must;
      return shuffle(l);
    };
    run = Store.s.mid.bridge = { list: [...three(COLORS, 'red'), ...three(NUMBERS, 'one')], i: 0, walker: pick(ANIMALS) };
  }
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));

  sc.stage.classList.add('valley');
  const piece = w => (kindOf(w) === 'color' ? PLANK_ART(w) : NUMBER_ART(w));
  sc.add(el('div', 'bank left')); sc.add(el('div', 'bank right'));
  sc.add(el('div', 'arc', pic('rainbow')));
  const deck = sc.add(el('div', 'deck', run.list.map((w, i) => `<i class="gap ${kindOf(w)}${i < run.i ? ' laid' : ''}">${i < run.i ? piece(w) : ''}</i>`).join('')));
  const walker = sc.add(el('div', 'walker', ANIMAL_ART[run.walker]()));
  const walkTo = i => walker.style.setProperty('--at', i);
  walkTo(run.i);

  await sc.wait(350);
  if (run.i === 0) await sc.lines(["Let's make a bridge!"]);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i], kind = kindOf(word), all = kind === 'color' ? COLORS : NUMBERS;
    await meet(sc, `bridge-${kind}`, all);
    const gap = deck.children[run.i];
    gap.classList.add('here');
    const choices = shuffle([word, ...others(all, word, run.i % 3 === 0 ? 1 : 2)]);
    if (kind === 'number') choices.sort((a, b) => numberValue(a) - numberValue(b));
    const row = sc.add(el('div', 'planks'));
    const nodes = choices.map((w, i) => {
      const b = button('plank', piece(w), w);
      b.style.setProperty('--i', i);
      row.append(b);
      b.onclick = () => quiz.attempt(w, b);
      return b;
    });
    const target = nodes[choices.indexOf(word)];
    quiz = new Quiz(sc, {
      word, target,
      lines: kind === 'color' ? [`${cap(word)}!`, `Find the ${word} one.`] : [`${cap(word)}!`, `Find number ${word}.`],
      again: kind === 'color' ? [`${cap(word)}.`, `Find the ${word} one.`] : [`${cap(word)}.`, `Find number ${word}.`],
    });
    const stopHand = first ? showHand(sc, target) : null;
    await quiz.ask();
    if (stopHand) stopHand();

    row.classList.add('chosen');
    target.style.visibility = 'hidden';
    if (kind === 'number') {
      // The stone comes close, and the child counts its flowers.
      const stone = sc.add(el('div', 'count-stone', piece(word)));
      stone.style.visibility = 'hidden'; row.style.opacity = 0;
      await fly(sc, piece(word), target, stone, { ms: 520 });
      stone.style.visibility = '';
      await countFlowers(sc, stone);
      stone.style.visibility = 'hidden';
      await fly(sc, piece(word), stone, gap, { ms: 680 });
      stone.remove();
    } else await fly(sc, piece(word), target, gap, { ms: 680 });
    gap.innerHTML = piece(word); gap.classList.remove('here'); gap.classList.add('laid');
    (kind === 'color' ? Sfx.clunk : Sfx.splash).call(Sfx); hop(gap, 10);
    tray.fill(run.i, word);
    run.i++; Store.save();
    walkTo(run.i); walker.classList.add('is-happy'); hop(walker, 10);
    await sc.lines([`Yes! ${cap(word)}!`]);
    row.remove();
    await yourTurn(sc, word, run.i - 1, walker);
    await Rest.pausePoint(sc);
  }

  await crossBridge(sc, walker, run.walker, run.list.length + 3);
  await celebrate(sc, 'bridge', run.list);
};

// The rainbow appears and everybody runs across.
async function crossBridge(sc, walker, who, far) {
  sc.busy = true;
  walker.classList.add('is-open');
  await sc.lines(['The bridge is ready!']);
  sc.stage.classList.add('rainbow'); Sfx.sparkle();
  await sc.lines(['Look! A rainbow!']);
  const friends = shuffle(ANIMALS.filter(a => a !== who));
  walker.style.setProperty('--at', far);
  friends.forEach((a, i) => {
    const n = sc.add(el('div', 'walker runner is-happy', ANIMAL_ART[a]()));
    n.style.setProperty('--at', -3);
    setTimeout(() => { if (sc.alive) { n.style.setProperty('--at', far); Sfx.marimba([523, 587, 659, 784][i]); } }, 260 + i * 520);
  });
  await sc.lines(['Go, go, go!']);
  await sc.wait(3600);
}

// Every touch lights the nearest flower and says the next number, in any order the child likes.
// Without a touch the hand shows it again, and later the flowers light up by themselves.
function countFlowers(sc, stone) {
  const left = $$('.pebble', stone), total = left.length;
  const ask = [total > 1 ? 'Tap the flowers!' : 'Tap the flower!'];
  let idle = 0, alone = false, talk = sc.lines(["Let's count!", ...ask]), stopHand = showHand(sc, left[0]);
  sc.resume = () => { if (left.length) sc.lines(ask); };
  return sc.guard(new Promise(done => {
    const light = p => {
      const n = total - left.length;
      left.splice(left.indexOf(p), 1);
      idle = 0; stopHand();
      p.classList.add('lit'); Sfx.marimba(523 * 2 ** ([0, 2, 4, 5, 7][n] / 12));
      const count = () => sc.say(`${cap(NUMBERS[n])}!`);
      talk = n ? talk.then(count) : count();             // quick fingers do not swallow a number
      if (!left.length) { clearInterval(watch); sc.resume = null; talk.then(done); }
    };
    stone.onpointerdown = e => {
      if (Pause.n || !left.length) return;
      const far = p => { const r = p.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY); };
      alone = false;
      light(left.reduce((a, b) => (far(b) < far(a) ? b : a)));
    };
    const watch = setInterval(() => {
      if (Pause.n) return;
      idle++;
      if (alone ? idle >= 2 : idle >= 14) { alone = true; light(left[0]); }
      else if (idle === 7) { stopHand(); stopHand = showHand(sc, left[0]); sc.lines(ask); }
    }, 700);
    sc.ending.push(() => clearInterval(watch));
  }));
}
