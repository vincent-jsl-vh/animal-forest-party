'use strict';
// Old MacDonald, sung on the farm. After "E-I-E-I-O" the music goes round in a circle until the child touches an animal,
// and the song goes on with that one. With every animal one more instrument joins in.

// `say`: what is spoken in a line, for an animal. `cries`: when the animal is heard. The rest is explained in songs.js.
const MAC = {
  farm: { tune: 'G4 . G4 . G4 . D4 . E4 . E4 . D4 . . .', chords: 'GGCG', say: () => [[0, 'Old MacDonald', 1.55], [8, 'had a farm,', 1.5]] },
  eieio: { tune: 'B4 . B4 . A4 . A4 . G4 . . . . . . .', chords: 'GDGG', say: () => [[0, 'E, I, E, I, O!', 2.4]] },
  had: { up: 2, tune: 'D4 . G4 . G4 . G4 . D4 . E4 . E4 . D4 . . .', chords: 'GGCG', say: a => [[-2, 'And on his farm', 1.6], [6, `he had ${withArticle(a)},`, 1.9]] },
  here: { up: 2, tune: 'D4 D4 G4 . G4 . G4 . D4 D4 G4 . G4 . G4 . . .', chords: 'GGGG', cries: [0, 2, 8, 10],
    say: a => { const c = CRIES[a], one = withArticle(c); return [[-2, `With ${one} ${c} here, and ${one} ${c} there,`, 3.7]]; } },
  every: { tune: 'G4 G4 G4 . G4 G4 G4 . G4 G4 G4 G4 G4 . G4 .', chords: 'GGGG', cries: [2, 6, 12, 14],
    say: a => { const c = CRIES[a], one = withArticle(c); return [[0, `Here ${one}, there ${one}, everywhere ${one} ${c},`, 3.6]]; } },
  wait: { tune: '. . . . . . . .', chords: 'GG', say: () => [] },
};
// Everything that is said in the song, for the list of recordings and to get it ready.
const macWords = () => [...new Set(FARM.flatMap(a => Object.values(MAC).flatMap(line => line.say(a).map(s => s[1]))))];

Scenes.oldmac = async sc => {
  enterStage(sc, 'oldmac');
  sc.back.innerHTML = SCENERY.farm();
  sc.hud();
  Voice.prepare(macWords());
  const run = songRun('oldmac', FARM), band = conductor(sc), G = ['G3', 'B3', 'D4', 'G4'];

  const mac = sc.add(button('singer mac', `<span class="body">${ANIMAL_ART.bear(['strawhat'])}<span class="strum">${pic('guitar')}</span></span>`, 'bear'));
  mac.onclick = () => { if (Pause.n) return; G.forEach((n, i) => Sfx.note('guitar', Music.hz(n), i * 0.035, 1.3)); hop($('.body', mac), 7); };
  const nodes = Object.fromEntries(FARM.map((a, i) => [a, sc.add(button(`singer h${i}`, `<span class="body">${ANIMAL_ART[a]()}</span>`, a))]));
  const letters = sc.add(el('div', 'eieio', [...'EIEIO'].map(k => `<span>${wordArt(k)}</span>`).join('')));
  run.list.forEach(a => nodes[a].classList.add('joined'));

  const speak = singerOf(sc, mac), { cry, sound } = criers(sc, nodes);
  const next = chooser(sc, band, nodes, { wait: MAC.wait, done: run.list, speak, other: sound, taken: a => { sound(a); nodes[a].classList.add('front'); } });
  const show = i => { const s = letters.children[i]; s.classList.add('on'); animate(s, [{ scale: '.2' }, { scale: '1.2', offset: 0.6 }, { scale: '1' }], 340); };
  const hide = () => [...letters.children].forEach(s => s.classList.remove('on'));
  const spelling = [...[0, 1, 2, 3, 4].map(i => [i * 2, () => show(i)]), [14, hide]];
  const line = (name, a = FARM[0], marks = []) => band.play(MAC[name], { say: MAC[name].say(a), marks, speak });

  await sc.wait(400);
  await sc.lines(["Let's sing!"]);
  await countIn(band, $('.body', mac));
  while (run.list.length < FARM.length) {
    const first = !run.list.length;
    band.size = run.list.length;
    await line('farm');
    await line('eieio', undefined, spelling);
    const a = await next(first), n = nodes[a], cries = name => MAC[name].cries.map(k => [k, () => cry(a)]);
    Store.count(a, 'heard');
    await line('had', a, [[12, () => { hop($('.body', n), 14); Confetti.burst(14); }]]);
    await line('eieio', a, spelling);
    const stopHand = first ? showHand(sc, n) : () => {};       // touch it, and it is heard for real
    await line('here', a, cries('here'));
    await line('every', a, [...cries('every'), ...run.list.map((b, i) => [8 + i, () => hop($('.body', nodes[b]), 8)])]);
    stopHand();
    await line('farm', a);
    await line('eieio', a, [...spelling, [10, () => sound(a)], [13, () => { n.classList.remove('front'); n.classList.add('joined'); }]]);
    run.list.push(a); Store.save();
    if (Rest.due() && run.list.length < FARM.length) { await band.close(); await Rest.pausePoint(sc); }
  }

  // Everybody once more, one after the other and then together.
  await band.close();
  for (const a of FARM) { sound(a); await sc.wait(330); }
  await sc.wait(700);
  Sfx.clap(); Confetti.burst(60);
  FARM.forEach(a => { nodes[a].classList.add('is-happy'); hop($('.body', nodes[a]), 14); });
  await sc.wait(900);
  await curtain(sc, 'oldmac', FARM, ANIMAL_ART.bear(['strawhat']));
};
