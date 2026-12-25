'use strict';
// The fashion show of the beach theatre. Bear says what the models put on, the child finds it on the rail,
// and then they walk down the red carpet. The last one to be dressed is Bear, just as the child likes.

const PIECES = [2, 2, 3];                        // things to put on, for one model after the other
// `n` different things in different colours, first those that did not come yet.
function lookOf(n, used) {
  const look = [];
  for (const x of shuffle(OUTFIT).sort((a, b) => used.has(a) - used.has(b))) {
    if (look.length < n && !look.some(y => partsOf(y).some(w => partsOf(x).includes(w)))) look.push(x);
  }
  look.forEach(x => used.add(x));
  return look;
}
function newFashion() {
  const known = SITTING.filter(a => a !== 'bear' && playWords().includes(a)), who = homely(known.length < 3 ? SITTING.filter(a => a !== 'bear') : known), used = new Set();
  return { list: PIECES.map((n, i) => ({ who: who[i], look: lookOf(n, used) })), i: 0, n: 0 };
}
const isFashion = m => m && Array.isArray(m.list) && m.list.length === PIECES.length && m.i <= m.list.length && m.n >= 0 && m.list.every(x => x && SITTING.includes(x.who) && Array.isArray(x.look) && x.look.length && x.look.every(t => OUTFIT.includes(t)));

Scenes.fashion = async sc => {
  enterStage(sc, 'fashion');
  let quiz = null, repeat = () => quiz && quiz.repeat();
  sc.hud({ repeat: () => repeat() });
  const mid = Store.s.mid.fashion, run = isFashion(mid) ? mid : (Store.s.mid.fashion = newFashion());
  const tray = new Tray(sc, run.list.length + 1);
  const photo = (i, art) => { const s = tray.slot(i); s.innerHTML = art; s.classList.add('on'); };
  run.list.slice(0, run.i).forEach((m, i) => photo(i, ANIMAL_ART[m.who](m.look.map(wearing))));
  const rail = sc.add(el('div', 'rail', pic('rail')));
  const model = sc.add(button('model', '<span class="body"></span>', 'model')), body = $('.body', model);
  model.style.visibility = 'hidden';

  const enter = async (who, clothes) => {
    model.className = 'model'; model.setAttribute('aria-label', who);
    body.innerHTML = ANIMAL_ART[who](clothes);
    rail.classList.remove('gone');
    await sc.guard(Pictures.ready(model) || Promise.resolve());
    model.style.visibility = '';
    await sc.guard(animate(model, [{ translate: '-70vw 0' }, { translate: '-45vw -4%' }, { translate: '-20vw 0' }, { translate: '-6vw -3%' }, { translate: '0 0' }], 900, { easing: 'ease-out' }));
  };
  // Down the red carpet: first far away, then right in front of us, where the photographers wait.
  const walk = async (i, art) => {
    repeat = () => {}; sc.resume = null; model.onclick = null;
    rail.classList.add('gone');
    Sfx.clap(14, 0.9);
    await sc.lines(['Show time!']);
    model.classList.remove('is-open', 'waiting');
    model.classList.add('walking', 'is-happy');
    const stop = beatOf(sc, 'dance');
    await sc.wait(4300);
    stop();
    for (let k = 0; k < 3; k++) {
      const f = sc.add(el('span', 'flash'), sc.root);
      f.style.cssText = `left:${[16, 78, 50][k]}%;top:${[62, 50, 30][k]}%`;
      Sfx.camera(); hop(model, 5);
      setTimeout(() => f.remove(), 500);
      await sc.wait(380);
    }
    Sfx.clap(); Confetti.burst(46);
    await sc.lines(['Wow! Beautiful!']);
    photo(i, art); tray.slot(i).style.visibility = 'hidden';
    await fly(sc, art, body, tray.slot(i));
    tray.slot(i).style.visibility = ''; Sfx.sparkle();
  };
  const leave = async () => {
    await sc.guard(animate(model, [{ opacity: 1 }, { opacity: 0 }], 260));
    model.style.visibility = 'hidden';
  };

  await sc.wait(400);
  let first = run.i === 0 && run.n === 0;
  for (; run.i < run.list.length; run.i++, run.n = 0, Store.save()) {
    const m = run.list[run.i], clothes = () => m.look.slice(0, run.n).map(wearing);
    await enter(m.who, clothes());
    await sc.lines([() => { Sfx.animal(m.who); hop(model, 6); }, `Hello, ${m.who}!`]);
    while (run.n < m.look.length) {
      const text = m.look[run.n], word = partsOf(text)[1], at = PIECES.slice(0, run.i).reduce((a, b) => a + b, 0) + run.n;
      const order = word === 'bag' ? `Give me the ${text}!` : `Put on the ${text}!`, all = twins(OUTFIT, text, [2, 3, 3, 3, 4, 4, 4][at]);
      const row = sc.add(el('div', `fruits hangers n${all.length}`), rail);
      const { nodes, right } = dragRow(sc, {
        row, words: all, art: wordArt, zone: model, quiz: () => quiz,
        onHold: b => { model.classList.toggle('is-open', !!b); model.classList.toggle('waiting', !!b); },
        onWrong: () => animate(body, [0, -4, 4, -3, 0].map(r => ({ rotate: `${r}deg` })), 560, { easing: 'ease-in-out' }),
      });
      nodes.forEach((b, i) => animate(b, [{ rotate: '0deg', opacity: 0 }, { rotate: '9deg', opacity: 1 }, { rotate: '-6deg' }, { rotate: '3deg' }, { rotate: '0deg' }], 760, { delay: i * 90, fill: 'backwards' }));
      const target = nodes[all.indexOf(text)];
      quiz = new Quiz(sc, { word: text, target, lines: [`${cap(text)}!`, order], again: [order] });
      const asked = quiz.ask(), stop = first ? showHand(sc, target, model) : () => {};
      first = false;
      await asked; stop();
      const given = await sc.guard(right);
      given.style.opacity = 0;
      run.n++; Store.save();
      body.innerHTML = ANIMAL_ART[m.who](clothes());
      model.classList.remove('waiting'); model.classList.add('is-happy');
      Sfx.pop(); Sfx.sparkle(); hop(model, 7); Confetti.burst(12);
      await sc.lines([`I like my ${word}!`]);
      model.classList.remove('is-happy', 'is-open');
      await sc.guard(animate(row, [{ opacity: 1 }, { opacity: 0 }], 200));
      row.remove();
    }
    await walk(run.i, ANIMAL_ART[m.who](clothes()));
    await yourTurn(sc, m.look[m.look.length - 1], run.i, model);
    await leave();
    await Rest.pausePoint(sc);
  }

  // Bear, and the child is the designer. Every kind of thing hangs there in one colour; the other colour comes when it is taken.
  const kinds = CLOTHES.map(w => shuffle(OUTFIT.filter(x => partsOf(x)[1] === w))), on = {};
  const dressed = () => Object.values(on).map(wearing);
  await enter('bear', []);
  const row = sc.add(el('div', 'fruits hangers n5'), rail), go = sc.add(button('round go', ICONS.play, 'Go on'));
  go.style.visibility = 'hidden';
  let ended = false, idle = 0, stopHand = () => {}, timer = 0, end;
  const finished = new Promise(r => { end = r; });
  const pieces = kinds.map(([shown, other], k) => {
    const b = button('fruit', wordArt(shown), shown);
    row.append(b);
    let now = shown, next = other;
    handOver(b, model, () => !ended && !Pause.n, () => {
      idle = 0; stopHand(); later();
      const kind = partsOf(now)[1];
      on[kind] = now;
      body.innerHTML = ANIMAL_ART.bear(dressed());
      model.classList.add('is-happy'); Sfx.pop(); Sfx.sparkle(); hop(model, 6);
      const said = now;
      [now, next] = [next, now];
      b.innerHTML = wordArt(now); b.setAttribute('aria-label', now);
      animate(b, [{ scale: '.3' }, { scale: '1.1' }, { scale: '1' }], 380);
      Store.count(said, 'heard');
      sc.lines([`${cap(said)}!`], { now: true });
      if (go.style.visibility) { go.style.visibility = ''; popOut(go); }
    });
    return b;
  });
  const ask = () => sc.lines(['Now you choose!']);
  // Without a touch the hand shows a piece, later the button; in the end Bear simply goes.
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (ended || !sc.alive) return;
      if (Pause.n) { later(); return; }
      stopHand();
      if (++idle > 3) { end(); return; }
      stopHand = go.style.visibility ? showHand(sc, pieces[idle % pieces.length], model) : showHand(sc, go);
      if (go.style.visibility) ask();
      later();
    }, 9000);
  };
  sc.ending.push(() => clearTimeout(timer));
  repeat = sc.resume = ask;
  go.onclick = () => { if (!Pause.n) end(); };
  sc.lines([() => { Sfx.animal('bear'); hop(model, 6); }, 'Now you choose!']);
  later();
  await sc.guard(finished);
  ended = true; clearTimeout(timer); stopHand(); go.remove(); sc.hush();
  if (!Object.keys(on).length) { on.hat = kinds[0][0]; body.innerHTML = ANIMAL_ART.bear(dressed()); }
  row.classList.add('gone');
  await walk(run.list.length, ANIMAL_ART.bear(dressed()));
  await curtain(sc, 'fashion', run.list.flatMap(m => m.look), ANIMAL_ART.bear(dressed()));
};
