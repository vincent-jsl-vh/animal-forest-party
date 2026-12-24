'use strict';
// The child gives the orders: says "jump", and Bear jumps. The four cards show what Bear can do.
// The browser tries to understand which of the four words it was. When it cannot (or there is no
// microphone), Bear asks "Which one?" and a touch on the card is just as good.

// How Bear obeys. Each entry gets the scene, Bear's box and the word; clothes stay on (`worn`).
const OBEY = {
  action: async (p, w) => {
    p.pose(actArt(w, 'bear', p.worn));
    let beat = 0;
    const drum = setInterval(() => {
      if (Pause.n || !p.sc.alive) return;
      if (w === 'sleep') { if (beat % 4 === 0) Sfx.yawn(); }
      else if (w === 'eat') { if (beat % 2 === 0) Sfx.crunch(); }
      else Sfx.marimba([392, 523, 659, 523][beat % 4], 0, 0.24);
      beat++;
    }, 420);
    p.sc.ending.push(() => clearInterval(drum));
    await p.sc.lines([`Look! I can ${w}!`, DO_IT[w][1]]);
    await p.sc.wait(500);
    clearInterval(drum);
  },
  clothes: async (p, w, card) => {
    await fly(p.sc, wordArt(w), card, p.bear, { ms: 620 });
    p.worn.push(w); p.stand('is-happy');
    Sfx.sparkle(); hop(p.bear, 8);
    await p.sc.lines([`I like my ${w}!`]);
  },
  sky: async (p, w) => {
    const show = el('div', `sky-show on-${w}`, SKY_SHOW[w]());
    p.sc.back.append(show); p.later.push(() => show.remove());
    p.stand(SKY_MOOD[w]);
    if (w === 'rain') { p.bear.append(el('span', 'brolly', pic('umbrella'))); Sfx.rain(); } else Sfx.sparkle();
    await p.sc.lines(SKY_SAYS[w]);
    await p.sc.wait(700);
  },
  feeling: async (p, w) => {
    p.pose(feeling(w, creature('bear', p.worn, '', FEEL_FACE[w] ? '' : w)));
    Sfx.feeling(w);
    await p.sc.wait(500);
    await p.sc.lines([`I'm ${w}!`]);
    await p.sc.wait(500);
    if (['sad', 'angry', 'scared'].includes(w)) {            // only playing: he laughs again at once
      p.pose(feeling('happy', creature('bear', p.worn)));
      Sfx.feeling('happy');
      await p.sc.lines(["Ha, ha! Now I'm happy!"]);
    }
  },
  food: async (p, w, card) => {
    const plate = p.sc.add(el('div', 'boss-meal', wordArt(w)), p.bear);
    plate.style.visibility = 'hidden';
    await fly(p.sc, wordArt(w), card, plate, { ms: 620 });
    plate.style.visibility = ''; plate.classList.add('bitten');
    p.bear.classList.add('is-chewing');
    Sfx.crunch();
    await p.sc.lines(['Yum, yum!', () => Sfx.crunch(), 'Thank you!']);
    p.bear.classList.remove('is-chewing');
    plate.remove();
  },
  animal: async (p, w) => {
    const guest = p.sc.add(el('div', 'boss-guest', ANIMAL_ART[w]()));
    p.later.push(() => guest.remove());
    Sfx.whoosh();
    await p.sc.wait(650);
    p.stand('is-waving'); guest.classList.add('is-open');
    await p.sc.lines([() => { Sfx.animal(w); hop(guest, 10); }, `Hello, ${w}!`]);
    await p.sc.wait(400);
  },
  vehicle: async (p, w) => {
    const ride = p.sc.add(el('div', 'boss-ride', pic(w)), p.sc.root);
    p.later.push(() => ride.remove());
    p.stand('is-waving'); Sfx.vehicle(w);
    await p.sc.lines([`Go, ${w}, go!`]);
    await p.sc.wait(1200);
  },
};
OBEY.fruit = OBEY.food;
const soundsLike = (a, b) => (SAYABLE[a] || []).includes(b) || (SAYABLE[b] || []).includes(a);

// Four words for one round: different kinds, not two that sound alike, at least one action.
function bossCards(words, used) {
  const free = words.filter(w => !used.includes(w)), from = free.length >= 8 ? free : words, cards = [];
  const add = list => { const w = shuffle(list).find(x => !cards.includes(x) && !cards.some(c => soundsLike(c, x))); if (w) cards.push(w); };
  add(from.filter(w => kindOf(w) === 'action'));
  for (const k of shuffle(Object.keys(OBEY).filter(x => x !== 'action'))) if (cards.length < 4) add(from.filter(w => kindOf(w) === k));
  while (cards.length < 4 && cards.length < words.length) { const n = cards.length; add(words); if (cards.length === n) break; }
  return shuffle(cards);
}

Scenes.boss = async sc => {
  sc.back.innerHTML = SCENERY.stage();
  let repeat = () => {};
  sc.hud({ repeat: () => repeat() });
  const words = playWords().filter(w => OBEY[kindOf(w)]), ROUNDS = 5, done = [];
  const tray = new Tray(sc, ROUNDS);
  const bear = sc.add(el('div', 'boss-bear', ANIMAL_ART.bear()));
  // The performer: Bear, what he wears, and what has to be tidied up after an act.
  const p = {
    sc, bear, worn: [], later: [],
    pose(html) { bear.className = 'boss-bear'; bear.innerHTML = html; },
    stand(mood = '') { bear.className = `boss-bear ${mood}`; bear.innerHTML = ANIMAL_ART.bear(this.worn); },
    tidy() { this.later.splice(0).forEach(f => f()); this.stand(); },
  };
  const talk = sc.add(button('round talk boss-talk', `<span class="ring"></span>${ICONS.mic}`, 'Say a word'));
  const level = v => talk.style.setProperty('--level', v.toFixed(2));
  await sc.wait(400);
  bear.classList.add('is-waving');
  await sc.lines(['Now you tell me!', "You say it, and I'll do it!"]);
  bear.classList.remove('is-waving');

  let way = await sc.guard(Mic.way());
  if (way === 'ask') {
    // The browser will ask for the microphone, so a touch comes first.
    talk.classList.add('ready');
    const stop = showHand(sc, talk), touch = new Promise(r => { talk.onclick = () => r(true); });
    repeat = () => sc.lines(['Tap here!']);
    repeat();
    const ok = await sc.guard(Promise.race([touch, sleep(14000).then(() => false)]));
    stop(); talk.classList.remove('ready'); talk.onclick = null;
    way = ok && (await sc.guard(Mic.open())) ? 'ok' : 'none';
    await sc.guard(Pause.gate());
  }
  talk.classList.toggle('gone', way !== 'ok');

  for (let round = 0; round < ROUNDS; round++) {
    const list = bossCards(words, done), row = sc.add(el('div', 'orders'));
    let chosen = '', touched = () => {}, redo = false;
    const nodes = list.map((w, i) => {
      const b = button('order', `<span class="in">${wordArt(w)}</span>`, w);
      row.append(b);
      animate(b, [{ scale: '.2', opacity: 0 }, { scale: '1.07', opacity: 1, offset: 0.7 }, { scale: '1', opacity: 1 }], 460, { delay: i * 90, fill: 'backwards' });
      b.onclick = () => { if (chosen || Pause.n) return; chosen = w; Sfx.pop(); hop(b); touched(true); };
      return b;
    });
    // A touch is possible all the time, also while Bear is still talking.
    const touch = new Promise(r => { touched = r; });
    const first = async ps => sc.guard(Promise.race([touch, ps]));
    const name = () => sc.lines(list.flatMap((w, i) => [() => { if (!chosen) hop(nodes[i], 7); }, `${cap(w)}!`]), { now: true });
    repeat = () => { redo = true; };
    sc.resume = () => { redo = true; };
    let spoke = false, understood = false;

    await sc.guard(Pictures.ready(row) || Promise.resolve());
    if (round < 2) await first(name());                      // the first times Bear shows what there is
    for (let n = 0; n < 5 && !chosen; n++) {
      if (redo) { redo = false; await first(name()); if (chosen) break; }
      await first(sc.lines([n ? 'Tell me!' : pick(['What shall I do?', 'Tell me what to do!'])]));
      if (chosen || redo) continue;
      if (way === 'ok') {
        await sc.wait(200);
        talk.classList.add('listening');
        const r = await sc.guard(Mic.listen(list, { maxMs: 6000, onLevel: level, cancelled: () => !sc.alive || Pause.n > 0 || redo || !!chosen }));
        talk.classList.remove('listening'); level(0);
        await sc.guard(Pause.gate());
        if (r.noMic) { way = 'none'; talk.classList.add('gone'); }
        spoke = spoke || r.voiced;
        if (chosen || redo) continue;
        if (r.matched) { chosen = r.matched; understood = true; break; }
      }
      // Heard, but which one? Or nothing at all: then a finger helps.
      const stop = showHand(sc, nodes[(round + n) % nodes.length]);
      await first(sc.lines(spoke ? ['I hear you! Which one?', 'Show me!'] : ['Tap one!']));
      await first(sc.wait(way === 'ok' && !spoke ? 3200 : 6500));
      stop();
      if (n === 1 && !chosen) redo = true;                   // he names them once more
    }
    sc.hush();
    const word = chosen || list[0], card = nodes[list.indexOf(word)];
    chosen = word;
    repeat = () => sc.lines([`${cap(word)}!`]);
    row.classList.add('chosen'); card.classList.add('picked');
    // Chosen with the finger and not a sound yet: "Say: jump!" Any voice will do, and silence too.
    if (!spoke) {
      if (way === 'ok') {
        await sc.lines([`${cap(word)}!`, `Say: ${word}!`], { now: true });
        await sc.wait(200);
        talk.classList.add('listening');
        const r = await sc.guard(Mic.listen(word, { recognise: false, maxMs: 4200, onLevel: level, cancelled: () => !sc.alive || Pause.n > 0 }));
        talk.classList.remove('listening'); level(0);
        await sc.guard(Pause.gate());
        spoke = r.voiced;
      } else await sc.lines([`${cap(word)}!`, 'Say it with me!', `${cap(word)}!`], { now: true });
    }
    if (way === 'ok') Mic.close();
    if (spoke) Store.count(word, 'said', ...(understood ? ['matched'] : []));
    Store.count(word, 'heard');
    Sfx.good(); Confetti.burst(understood ? 26 : 14);
    await sc.lines([understood ? `${cap(word)}! Okay!` : 'Okay!'], { now: true });
    await OBEY[kindOf(word)](p, word, card);
    await fly(sc, wordArt(word), card, tray.slot(round));
    tray.fill(round, word); Sfx.sparkle();
    done.push(word);
    await sc.guard(animate(row, [{ opacity: 1 }, { opacity: 0 }], 240));
    row.remove(); p.tidy();
    await Rest.pausePoint(sc);
  }
  sc.resume = null; talk.remove();
  await sc.lines([pick(['That was fun!', 'You are a great boss!'])]);
  await curtain(sc, 'boss', done, ANIMAL_ART.bear(p.worn));
};
