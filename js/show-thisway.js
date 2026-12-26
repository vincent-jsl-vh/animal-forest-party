'use strict';
// This Is the Way, a song for the morning. The child chooses a thing, the bear shows what one does with it,
// and every touch on the bear helps: more foam, a bite, a page.

// `does`: the words of the song. `first`: the words begin with two short notes ("put on"). `word`: what the child knows of it.
const WAYS = {
  soap: { art: 'soapbar', does: 'wash our hands', word: 'hands' },
  brush: { art: 'toothbrush', does: 'brush our teeth', word: 'mouth' },
  bread: { art: 'bread', does: 'eat our bread', word: 'bread' },
  shoes: { art: 'shoes', does: 'put on our shoes', word: 'shoes', short: true },
  book: { art: 'book', does: 'read our book', word: 'book' },
};
const WAY = {
  way: { tune: w => (w.short ? 'G4 G4 G4 G4 . B4 D5 D5 B4 G4 . .' : 'G4 G4 G4 G4 . B4 D5 . B4 G4 . .'), chords: 'GGGG', say: w => [[0, `This is the way we ${w.does},`, 2.15]] },
  again: { tune: w => (w.short ? 'A4 A4 A4 A4 . . F#4 F#4 E4 D4 . .' : 'A4 . A4 A4 . . F#4 . E4 D4 . .'), chords: 'DDDD', say: w => [[0, `${w.does}, ${w.does},`, 2.4]] },
  early: { up: 1, tune: () => 'B4 A4 . A4 D4 . F#4 G4 . . G4 . .', chords: 'DDGG', say: () => [[-1, 'so early in the morning!', 2.3]] },
};
const wayWords = () => [...new Set(Object.values(WAYS).flatMap(w => Object.values(WAY).flatMap(l => l.say(w).map(s => s[1]))))];

Scenes.thisway = async sc => {
  enterStage(sc, 'thisway');
  sc.back.innerHTML = SCENERY.hugs();
  sc.hud();
  Voice.prepare(wayWords());
  const things = Object.keys(WAYS), run = songRun('thisway', things), band = conductor(sc, { quaver: 215, beat: 3 });

  const bear = sc.add(button('singer way-bear', `<span class="body">${ANIMAL_ART.bear(['shoes'])}<span class="gear"></span></span>`, 'bear'));
  const friends = ['rabbit', 'cat'].map((a, i) => {
    const b = sc.add(button(`singer joined way-pal pal${i}`, `<span class="body">${ANIMAL_ART[a]()}</span>`, a));
    b.onclick = () => { if (Pause.n) return; Sfx.animal(a); hop($('.body', b), 8); };
    return b;
  });
  const nodes = Object.fromEntries(things.map((t, i) => [t, sc.add(button(`way-item i${i}`, `<span class="body">${pic(WAYS[t].art)}</span><span class="medal">${DECOR_ART.star()}</span>`, WAYS[t].does))]));
  run.list.forEach(t => nodes[t].classList.add('way-done'));
  if (run.list.includes('shoes')) bear.classList.add('shod');
  const gear = $('.gear', bear), speak = singerOf(sc, bear);

  /* what the bear does with it */
  const SHOW = {
    soap: `<i class="g-soap">${pic('soapbar')}</i><i class="g-foam a">${pic('foam')}</i><i class="g-foam b">${pic('foam')}</i>`,
    brush: `<i class="g-foam c">${pic('foam')}</i><i class="g-brush">${pic('toothbrush')}</i>`,
    bread: `<i class="g-bread">${pic('bread')}</i>`, shoes: '', book: `<i class="g-book">${pic('book')}</i>`,
  };
  const SOUND = {
    soap: i => Sfx.bubble(i % 4), brush: () => [0, 0.1, 0.2].forEach(at => Sfx.noise({ at, a: 0.02, d: 0.07, v: 0.13, f: 3800, q: 1.2 })),
    bread: () => Sfx.crunch(), shoes: () => Sfx.clunk(), book: () => Sfx.noise({ a: 0.05, d: 0.2, v: 0.12, f: 2600, q: 0.6 }),
  };
  let now = '', n = 0, last = 0;
  // What flies about when it is touched: bubbles, crumbs, or notes.
  const puff = () => {
    const what = { soap: 'soap', brush: 'soap', bread: 'crumb', shoes: 'note', book: 'note' }[now];
    for (let i = 0; i < 3; i++) {
      const b = sc.add(el('i', `suds${what === 'crumb' ? ' crumb' : ''}`, what === 'crumb' ? '' : pic(what)), bear), x = (Math.random() - 0.5) * 34, y = what === 'crumb' ? 10 : -14 - Math.random() * 16;
      b.style.setProperty('--s', (0.6 + Math.random() * 0.7).toFixed(2));
      animate(b, [{ translate: '0 0', scale: '.3', opacity: 0 }, { translate: `calc(var(--u) * ${(x * 0.6).toFixed(1)}) calc(var(--u) * ${(y * 0.6).toFixed(1)})`, scale: '1', opacity: 1, offset: 0.4 }, { translate: `calc(var(--u) * ${x.toFixed(1)}) calc(var(--u) * ${y.toFixed(1)})`, scale: '1.1', opacity: 0 }], 1300, { easing: 'ease-out' }).then(() => b.remove());
    }
  };
  const act = (mine = true) => {
    if (Pause.n || !now || performance.now() - last < (mine ? 180 : 0)) return;
    last = performance.now(); n++;
    if (mine) SOUND[now](n);
    puff();
    if (now === 'shoes') hop($('.body', bear), 9);
    if (now === 'bread' && gear.firstChild) gear.style.setProperty('--left', Math.max(0.45, 1 - n * 0.06).toFixed(2));
  };
  bear.onclick = () => { if (Pause.n) return; if (now) act(); else { Sfx.animal('bear'); hop($('.body', bear), 7); } };
  const begin = t => {
    now = t; n = 0; gear.style.setProperty('--left', 1); gear.innerHTML = SHOW[t];
    bear.classList.add(`does-${t}`); bear.classList.toggle('is-chewing', t === 'bread');
    if (t === 'shoes') { bear.classList.add('shod'); hop($('.body', bear), 10); }
    act();
  };
  const finish = t => { now = ''; gear.innerHTML = ''; bear.classList.remove(`does-${t}`, 'is-chewing'); nodes[t].classList.remove('taken'); nodes[t].classList.add('way-done'); Sfx.sparkle(); hop(nodes[t], 10); };

  // The thing flies from its card to the bear.
  const take = t => { nodes[t].classList.add('taken'); fly(sc, pic(WAYS[t].art), nodes[t], $('.gear', bear), { ms: 620, shrink: false }).then(() => begin(t)); };
  const peek = t => { if (now) return; hop($('.body', nodes[t]), 10); SOUND[t](1); };
  const next = chooser(sc, band, nodes, { wait: { tune: '. . . . . .', chords: 'GG' }, done: run.list, speak, other: peek, taken: take });

  await sc.wait(400);
  await sc.lines(["Let's sing!"]);
  await countIn(band, $('.body', bear), 6);
  while (run.list.length < things.length) {
    const first = !run.list.length;
    band.size = run.list.length;
    const t = await next(first), w = WAYS[t];
    if (t !== 'brush') Store.count(w.word, 'heard');
    const line = (name, marks = []) => { const l = WAY[name]; return band.play({ up: l.up, tune: l.tune(w), chords: l.chords }, { say: l.say(w), marks, speak }); };
    const beats = [0, 6].map(q => [q, () => act(false)]), cheer = [[0, () => friends.forEach(b => hop($('.body', b), 9))]];
    await line('way');
    const stopHand = first ? showHand(sc, bear) : () => {};       // touch the bear, and he does it even more
    await line('again', beats);
    await line('way', [...beats, ...cheer]);
    await line('early', beats);
    await line('way', beats);
    await line('again', [...beats, ...cheer]);
    await line('way', beats);
    stopHand();
    await line('early', [[6, () => { finish(t); Confetti.burst(16); }]]);
    run.list.push(t); Store.save();
    if (Rest.due() && run.list.length < things.length) { await band.close(); await Rest.pausePoint(sc); }
  }

  await band.close();
  Sfx.clap(); Confetti.burst(60);
  [bear, ...friends].forEach(b => { b.classList.add('is-happy'); hop($('.body', b), 14); });
  await sc.wait(1000);
  await curtain(sc, 'thisway', Object.values(WAYS).map(w => w.word), ANIMAL_ART.bear(['shoes']));
};
