'use strict';
// Row, Row, Row Your Boat, on the lake of the first map. The bear rows alone; at the pier the child chooses who comes along.
// A touch on the boat is one more stroke of the oar.

const CREW = ['cat', 'duck', 'dog', 'rabbit'];
const ROW = {
  row: { tune: 'C4 . . C4 . . C4 . D4 E4 . .', chords: 'CCCC', say: [[0, 'Row, row, row your boat,', 2.4]] },
  stream: { tune: 'E4 . D4 E4 . F4 G4 . . . . .', chords: 'CGCC', say: [[0, 'gently down the stream.', 2.1]] },
  merrily: { tune: 'C5 C5 C5 G4 G4 G4 E4 E4 E4 C4 C4 C4', chords: 'CCCC', say: [[0, 'Merrily, merrily, merrily, merrily,', 2.5]] },
  dream: { tune: 'G4 . F4 E4 . D4 C4 . . . . .', chords: 'GGCC', say: [[0, 'life is but a dream!', 2.1]] },
  wait: { tune: '. . . . . .', chords: 'CC' },
};
const rowWords = () => Object.values(ROW).flatMap(l => (l.say || []).map(s => s[1]));

Scenes.row = async sc => {
  enterStage(sc, 'row');
  sc.back.innerHTML = SCENERY.bridge();
  sc.hud();
  Voice.prepare(rowWords());
  const run = songRun('row', CREW), band = conductor(sc, { quaver: 230, beat: 3 });

  const jetty = sc.add(el('div', 'jetty off', pic('pier')));
  const vessel = sc.add(el('div', 'vessel', `<span class="hull-in">${pic('rowboatin')}</span>`));
  const inner = sc.add(el('div', 'benches'), vessel);
  const paddle = sc.add(button('paddle', `<span class="hull-out">${pic('rowboat')}</span><span class="oar">${pic('oar')}</span>`, 'boat'), vessel);
  const bear = sc.add(button('singer rower', `<span class="body">${ANIMAL_ART.bear(['strawhat'])}</span>`, 'bear'), inner);
  const nodes = Object.fromEntries(CREW.map((a, i) => [a, sc.add(button(`singer at${i}`, `<span class="body">${ANIMAL_ART[a]()}</span>`, a), jetty)]));
  const sit = a => {
    const n = nodes[a], k = run.list.indexOf(a);
    n.classList.remove(`at${CREW.indexOf(a)}`); n.classList.add('seated', `seat${k < 0 ? run.list.length : k}`); inner.append(n);
  };
  run.list.forEach(sit);

  /* on the water */
  // Things drift past as long as the boat is under way; what is nearer is bigger and faster.
  let away = false, turn = 0;
  const drift = () => {
    if (!sc.alive || Pause.n || !away) return;
    const k = turn++, near = k % 3 === 1, n = sc.add(el('i', `drifting${near ? ' near' : ''}`, k % 4 === 3 ? pic(k % 8 === 3 ? 'visitor-fish-coral' : 'visitor-fish-gold') : pic('lily')));
    animate(n, [{ translate: '0 0' }, { translate: 'calc(var(--u) * -190) 0' }], near ? 5200 : 8200, { easing: 'linear' }).then(() => n.remove());
  };
  sc.every(1500, drift);
  let last = 0;
  const stroke = (mine = true) => {
    if (Pause.n || performance.now() - last < 260) return;
    last = performance.now();
    if (mine) Sfx.splash();
    animate(vessel, [{ translate: '0 0' }, { translate: 'calc(var(--u) * 3.4) calc(var(--u) * -.6)', offset: 0.35 }, { translate: '0 0' }], 720, { easing: 'ease-in-out' });
    for (let i = 0; i < 7; i++) {
      const d = sc.add(el('i', 'splash-drop'), vessel), x = (i - 3) * 2.2 - 3, h = 7 + (i % 3) * 3;
      d.style.setProperty('--s', 0.7 + (i % 3) * 0.3);
      animate(d, [{ translate: '0 0', opacity: 1 }, { translate: `calc(var(--u) * ${x * 0.7}) calc(var(--u) * ${-h})`, opacity: 1, offset: 0.45 }, { translate: `calc(var(--u) * ${x * 1.3}) calc(var(--u) * 2)`, opacity: 0 }], 620, { easing: 'ease-out' }).then(() => d.remove());
    }
  };
  paddle.onclick = () => stroke();

  const speak = singerOf(sc, bear), { cry, sound } = criers(sc, nodes);
  bear.onclick = () => { if (Pause.n) return; Sfx.animal('bear'); hop($('.body', bear), 7); };
  // From the pier into the boat, in one jump.
  const board = a => {
    const n = nodes[a], from = n.getBoundingClientRect();
    sound(a); sit(a);
    const to = n.getBoundingClientRect(), k = from.width / to.width, x = from.left + from.width / 2 - to.left - to.width / 2, y = from.bottom - to.bottom;
    animate(n, [{ transform: `translate(${x}px, ${y}px) scale(${k})` }, { transform: `translate(${x * 0.45}px, ${Math.min(y, 0) - to.height * 0.5}px) scale(${(1 + k) / 2})`, offset: 0.5 }, { transform: 'none' }], 820, { easing: 'ease-in-out' })
      .then(() => { if (sc.alive) stroke(); });
  };
  const next = chooser(sc, band, nodes, { wait: ROW.wait, done: run.list, speak, other: sound, taken: board });

  const here = () => [bear, ...run.list.map(a => nodes[a])];
  const verse = async who => {
    const all = who ? [...here(), nodes[who]] : here(), up = n => hop($('.body', n), 10);
    const line = (name, marks = []) => band.play(ROW[name], { say: ROW[name].say, marks, speak });
    await line('row', [[0, () => { away = true; jetty.classList.add('gone'); }], ...[0, 3, 6].map(k => [k, () => stroke(false)])]);
    await line('stream', [[6, () => (who ? cry(who) : up(bear))]]);
    await line('merrily', [0, 3, 6, 9].map((k, i) => [k, () => up(all[i % all.length])]));
    const more = run.list.length + (who ? 1 : 0) < CREW.length;
    await line('dream', [[0, () => all.forEach((n, i) => { const h = sc.add(el('i', 'cry dreaming', pic(i % 2 ? 'note' : 'heart')), n); animate(h, [{ transform: 'translateY(40%) scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.35 }, { transform: 'translateY(-90%) rotate(12deg)', opacity: 0 }], 1900, { easing: 'ease-out', delay: i * 120, fill: 'backwards' }).then(() => h.remove()); })],
      [4, () => { if (!more) return; jetty.classList.add('off'); jetty.classList.remove('gone'); }], [6, () => { if (!more) return; jetty.classList.remove('off'); }], [10, () => { away = !more; }]]);
  };

  await sc.wait(400);
  await sc.lines(["Let's sing!"]);
  const stopFirst = showHand(sc, paddle);
  await countIn(band, $('.body', bear), 6);
  if (!run.list.length) await verse('');
  else jetty.classList.remove('off');
  stopFirst();
  while (run.list.length < CREW.length) {
    band.size = run.list.length + 1;
    const a = await next(!run.list.length);
    Store.count(a, 'heard');
    await verse(a);
    run.list.push(a); Store.save();
    if (Rest.due() && run.list.length < CREW.length) { await band.close(); await Rest.pausePoint(sc); }
  }

  await band.close();
  for (const a of CREW) { sound(a); await sc.wait(330); }
  await sc.wait(600);
  Sfx.clap(); Confetti.burst(60);
  here().forEach(n => { n.classList.add('is-happy'); hop($('.body', n), 14); });
  await sc.wait(900);
  await curtain(sc, 'row', [...CREW, 'boat'], ANIMAL_ART.bear(['strawhat']));
};
