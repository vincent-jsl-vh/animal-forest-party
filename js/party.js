'use strict';
// Parties: decorate the place with everything collected, then press the big button.

// The part all parties share: stickers, the basket and the button.
// `keep` holds the list of placed stickers under `key`; `start` runs when the button is pressed.
function partyRoom(sc, { keep, key, icon = ICONS.note, need = 5, sides = false, invite = false, start }) {
  const lawn = sc.add(el('div', 'lawn'));
  const dock = sc.add(el('div', 'dock'));
  const go = sc.add(button('round party-go', icon, 'Start the party'), sc.root);
  const MAX = 24, room = { on: false, lawn, dock, go };
  const s = Store.s;
  const sets = PARTY_SETS.filter(p => (p.items ? s.settings.unlockAll || Store.isDone(p.from) : learnedLetters().length));
  if (!sets.length) sets.push(PARTY_SETS[0]);
  if (s.pals.length) sets.unshift({ from: '', icon: s.pals[s.pals.length - 1], items: s.pals });      // friends who came for a brave voice
  const nodeOf = new Map();                      // placed item -> its element

  const speakItem = (w, n) => {
    const loud = ['animal', 'vehicle', 'sea', 'feeling'].includes(kindOf(w));
    if (loud) Sfx.word(w); else Sfx.pop();
    hop(n);
    const text = kindOf(w) === 'color' ? `${cap(w)}! A ${w} balloon.` : `${cap(w)}!`;
    setTimeout(() => sc.alive && sc.say(text), loud ? 420 : 0);
  };
  const ready = room.ready = () => go.classList.toggle('glow', !room.on && keep[key].length >= need);

  /* placed stickers: x, y are 0..1 of the stage */
  function place(item, { fresh = false } = {}) {
    const n = button(`sticker k-${kindOf(item.id)} d-${item.id}`, `<span>${wordArt(item.id)}</span>`, item.id);
    const put = () => { n.style.left = `${item.x * 100}%`; n.style.top = `${item.y * 100}%`; n.style.zIndex = Math.round(item.y * 100); };
    put();
    n.style.setProperty('--d', `${(-Math.random()).toFixed(2)}s`);
    lawn.append(n); nodeOf.set(item, n);
    let start = null, moved = false;
    n.grab = e => {
      start = { id: e.pointerId, x: e.clientX, y: e.clientY }; moved = false;
      try { n.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      n.classList.add('held');
    };
    n.follow = e => {
      const r = sc.stage.getBoundingClientRect();
      item.x = Math.min(0.97, Math.max(0.03, (e.clientX - r.left) / r.width));
      item.y = Math.min(0.97, Math.max(0.05, (e.clientY - r.top) / r.height));
      put(); n.style.zIndex = 200;
      dock.classList.toggle('drop', overDock(e));
    };
    n.addEventListener('pointerdown', e => { if (!start) n.grab(e); });
    n.addEventListener('pointermove', e => {
      if (!start || e.pointerId !== start.id) return;
      if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 9) return;
      moved = true; n.follow(e);
    });
    const end = e => {
      if (!start || e.pointerId !== start.id) return;
      start = null; n.classList.remove('held'); dock.classList.remove('drop'); put();
      if (!moved && !n.justMade) { speakItem(item.id, n); return; }
      n.justMade = false;
      if (overDock(e)) { remove(item, n); return; }        // back into the basket
      Sfx.tap(); Store.save();
    };
    n.addEventListener('pointerup', end);
    n.addEventListener('pointercancel', end);
    n.onclick = e => { if (e.detail === 0) speakItem(item.id, n); };
    if (fresh) {
      keep[key].push(item);
      if (keep[key].length > MAX) remove(keep[key][0], nodeOf.get(keep[key][0]));
      Store.save(); ready();
      if (keep[key].length >= need) setTimeout(call, 2600);
    }
    return n;
  }
  // Once per visit the voice and the hand point at the button.
  function call() {
    if (!invite || room.called || room.on || !sc.alive || Pause.n) return;
    room.called = true;
    sc.lines(["Let's start the party!"]);
    showHand(sc, go);
  }
  function remove(item, n) {
    keep[key] = keep[key].filter(x => x !== item); nodeOf.delete(item);
    Store.save(); Sfx.pop(); ready();
    animate(n, [{ scale: '1' }, { scale: '0' }], 200).then(() => n.remove());
  }
  const overDock = e => { const r = dock.getBoundingClientRect(); return e.clientY > r.top + 6; };

  function spotFor(id) {
    const hanging = kindOf(id) === 'color' || ['star', 'flag', 'lantern', 'plane', 'kite', 'sun', 'moon', 'cloud', 'rain'].includes(id);
    const tall = sc.stage.clientHeight > sc.stage.clientWidth;
    const side = Math.random() < 0.5 ? 0.06 + Math.random() * 0.2 : 0.74 + Math.random() * 0.2;
    if (sides && !hanging) { const edge = (tall ? 0.12 : 0.08) + Math.random() * 0.16; return { x: Math.random() < 0.5 ? edge : 1 - edge, y: (tall ? 0.62 : 0.6) + Math.random() * 0.12 }; }      // the middle belongs to the show
    return hanging
      ? { x: side, y: 0.16 + Math.random() * 0.24 }
      : { x: 0.08 + Math.random() * 0.84, y: (tall ? 0.6 : 0.62) + Math.random() * 0.1 };
  }

  /* the basket at the bottom */
  // Letters come in groups of five: another tap on their basket shows the next group.
  function showSet(k, part = 0) {
    const letters = learnedLetters(), parts = Math.ceil(letters.length / 5);
    const items = sets[k].items || letters.slice(part * 5, part * 5 + 5);
    dock.innerHTML = '';
    const tabs = sc.add(el('div', 'tabs'), dock), shelf = sc.add(el('div', 'shelf'), dock);
    // Four baskets at a time; the arrow brings the next ones.
    const many = sets.length > 4, page = many ? Math.floor(k / 4) : 0;
    dock.classList.toggle('many', many);
    if (sets.length > 1) sets.forEach((p, i) => {
      if (many && Math.floor(i / 4) !== page) return;
      const t = button(`tab${i === k ? ' on' : ''}`, wordArt(p.items || i !== k ? p.icon : letters[(part + 1) % parts * 5]), !p.items ? 'Letters' : p.from ? ISLANDS.find(x => x.id === p.from).name : 'New friends');
      t.onclick = () => { Sfx.tap(); showSet(i, i === k && !p.items ? (part + 1) % parts : 0); };
      tabs.append(t);
    });
    if (many) {
      const more = sc.add(button('tab more', ICONS.play, 'More things'), tabs), next = (page + 1) * 4;
      more.onclick = () => { Sfx.pop(); showSet(next < sets.length ? next : 0); };
    }
    for (const id of items) {
      const b = button(`pickup k-${kindOf(id)}`, wordArt(id), id);
      shelf.append(b);
      let start = null;
      b.addEventListener('pointerdown', e => {
        start = { id: e.pointerId, x: e.clientX, y: e.clientY };
        try { b.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      });
      b.addEventListener('pointermove', e => {
        if (!start || e.pointerId !== start.id || Math.hypot(e.clientX - start.x, e.clientY - start.y) < 9) return;
        start = null;
        const item = { id, x: 0.5, y: 0.5 }, n = place(item, { fresh: true });
        n.justMade = true;
        n.grab(e); n.follow(e);
        Sfx.pop(); sc.say(`${cap(id)}!`);
      });
      const auto = () => { const n = place({ id, ...spotFor(id) }, { fresh: true }); speakItem(id, n); };
      b.addEventListener('pointerup', e => { if (start && e.pointerId === start.id) { start = null; auto(); } });
      b.addEventListener('pointercancel', () => { start = null; });
      b.onclick = e => { if (e.detail === 0) auto(); };
    }
  }

  go.onclick = () => start(room);
  keep[key] = keep[key].filter(i => i && kindOf(i.id) && ALL_WORDS.concat(DECOR, LETTERS, FRIENDS).includes(i.id) && i.x >= 0 && i.y >= 0).slice(-MAX);
  keep[key].forEach(i => place(i));
  showSet(0); ready();
  // The first words, and the hand that shows how a sticker gets out of the basket.
  room.welcome = async (again, first) => {
    await sc.wait(500);
    if (room.on) return;
    if (keep[key].length) { await sc.lines(again); if (keep[key].length >= need) call(); return; }
    setTimeout(call, 30000);
    await sc.lines(first);
    if (!room.on && !keep[key].length) showHand(sc, $('.pickup', dock), lawn);
  };
  return room;
}

Scenes.party = sc => {
  sc.back.innerHTML = SCENERY.party();
  sc.hud();
  sc.add(el('div', 'house', PROPS.treehouse()));
  let stopTimer = 0;
  const room = partyRoom(sc, { keep: Store.s, key: 'party', start: party });
  async function party() {
    if (room.on) return endParty();
    room.on = sc.busy = true; room.go.classList.remove('glow');
    sc.root.classList.add('party-on');
    Music.start(); Sfx.cheer(); Confetti.burst(140);
    const rain = setInterval(() => { if (!Pause.n) Confetti.burst(26, { rain: true }); }, 1300);
    sc.ending.push(() => clearInterval(rain));
    stopTimer = setTimeout(() => sc.alive && room.on && endParty(), 30000);
    party.rain = rain;
    if (!Store.isDone('party')) Store.finish('party');
    await sc.lines(["It's party time!", "Let's dance!"]);
  }
  async function endParty() {
    if (!room.on) return;
    room.on = sc.busy = false;
    clearTimeout(stopTimer); clearInterval(party.rain);
    Music.stop(); sc.root.classList.remove('party-on');
    room.ready();
    await sc.lines(['What a great party!', 'I love you, friends!']);
  }
  sc.ending.push(() => { clearTimeout(stopTimer); Music.stop(); });

  room.welcome(['Welcome back to the party house!'], ["This is our party house!", "Let's make it pretty!"]);
};

/* ---------- the three later parties ---------- */
// While the show runs, the basket is away and `repeat` says the question again.
function showOn(sc, room, song, repeat) {
  room.on = sc.busy = true;
  room.go.classList.remove('glow');
  sc.root.classList.add('show-on');
  if (repeat) sc.hud({ home: false, repeat });
  if (song) Music.start(song);
}
// Confetti and dancing friends for a while.
async function danceFor(sc, ms) {
  sc.root.classList.add('party-on');
  const rain = setInterval(() => { if (!Pause.n) Confetti.burst(22, { rain: true }); }, 1300);
  sc.ending.push(() => clearInterval(rain));
  await sc.wait(ms);
  clearInterval(rain);
  sc.root.classList.remove('party-on');
}
// The show is over: the party counts as done and an arrow leads on. The basket may come back for more decorating.
function showOver(sc, room, { again = true } = {}) {
  const id = sc.name, firstTime = !Store.isDone(id), repeat = $('.repeat', sc.root);
  Store.finish(id);
  if (repeat) repeat.remove();
  sc.resume = null; sc.busy = false;
  if (again) { room.on = false; sc.root.classList.remove('show-on'); room.ready(); }
  const old = $('.party-next', sc.root);
  if (old) old.remove();
  const next = sc.add(button('round go party-next', ICONS.play, 'Go on'), sc.root);
  Sfx.pop(); showHand(sc, next);
  next.onclick = async () => { next.disabled = true; await Rest.pausePoint(sc); Game.go('map', { from: id, unlocked: firstTime }); };
}
// Waits until one of `nodes` is tapped. After a while `hint` runs, later the game goes on alone.
function anyTap(sc, nodes, { hint = () => {}, ms = 8000, alone = 2 } = {}) {
  return sc.guard(new Promise(done => {
    let timer = 0, n = 0;
    const end = b => { clearTimeout(timer); nodes.forEach(x => { x.onclick = null; }); done(b); };
    const later = () => {
      timer = setTimeout(() => {
        if (!sc.alive) return;
        if (Pause.n) { later(); return; }
        if (++n >= alone) { end(nodes[0]); return; }
        hint(); later();
      }, ms);
    };
    nodes.forEach(b => { b.onclick = () => { if (!Pause.n) end(b); }; });
    sc.ending.push(() => clearTimeout(timer));
    later();
  }));
}
