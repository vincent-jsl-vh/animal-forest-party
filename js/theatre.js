'use strict';
// A little theatre stands on every map. Each has its own stage and a song of its own (songs.js), and from the second on a show:
// clothes by the sea, shadows in the tent, puppets in the castle. The three games of the first one can be played in all.
// Only words the child already knows are used; nothing new is learned here and nothing on the map waits for it.

const THEATRES = [
  { name: "Bear's little theater", zh: '小熊小剧场', art: 'map-play', stage: 'stage', host: 'bear', hello: 'Welcome to my little theater!' },
  { name: 'Beach theater', zh: '海边剧场', art: 'map-shore', stage: 'shore', host: 'rabbit', hello: 'Welcome to the beach theater!' },
  { name: 'Tent theater', zh: '帐篷剧场', art: 'map-tent', stage: 'tent', host: 'lion', hello: 'Welcome to the tent theater!' },
  { name: 'Castle theater', zh: '城堡剧场', art: 'map-court', stage: 'court', host: 'cat', hello: 'Welcome to the castle theater!' },
];
let stageAt = 0;                                 // the theatre the child is in

// `page`: the map whose own show this is; the others are played everywhere.
const PLAYS = [
  { id: 'row', page: 0, name: 'Row Your Boat', zh: '划呀划呀划小船', call: 'Row Your Boat!', after: 'bridge', art: 'row' },
  { id: 'oldmac', page: 1, name: 'Old MacDonald', zh: '老麦克唐纳有个农场', call: 'Old MacDonald!', after: 'farm', art: 'oldmac' },
  { id: 'twinkle', page: 2, name: 'Twinkle, Twinkle', zh: '一闪一闪小星星', call: 'Twinkle, Twinkle!', after: 'sky', art: 'twinkle' },
  { id: 'thisway', page: 3, name: 'This Is the Way', zh: '洗手刷牙歌', call: 'This Is the Way!', after: 'hugs', art: 'thisway' },
  { id: 'fashion', page: 1, name: 'Fashion Show', zh: '小动物时装秀', call: 'The fashion show!', after: 'snow', art: 'wardrobe' },
  { id: 'shadow', page: 2, name: 'Shadow Show', zh: '谁的影子', call: 'The shadow show!', after: 'toys', art: 'shadowbox' },
  { id: 'puppet', page: 3, name: 'Puppet Show', zh: '小小木偶戏', call: 'The puppet show!', after: 'hugs', art: 'puppets' },
  { id: 'mix', name: 'Magic Machine', zh: '魔法拼词机', call: 'The magic machine!', after: 'bridge', art: 'mixer' },
  { id: 'boss', name: 'Tell Bear', zh: '小熊听你的', call: 'You tell me!', after: 'beach', art: 'horn' },
  { id: 'story', name: 'Story Time', zh: '会变的小故事', call: 'Story time!', after: 'party', art: 'popbook' },
];
const playOpen = p => Store.s.settings.unlockAll || Store.isDone(p.after);
const playsAt = page => PLAYS.filter(p => p.page == null || p.page === page), playsOpen = page => playsAt(page).filter(playOpen);
// A show that is started directly, by a parent, plays on its own stage.
const enterStage = (sc, id) => { const p = PLAYS.find(x => x.id === id); if (p.page != null) stageAt = p.page; sc.page = stageAt; sc.back.innerHTML = SCENERY.stage(); };

// The words to play with. A parent may start a game before the islands: then the first words must do.
const FIRST_WORDS = [...ANIMALS, ...FRUITS, ...COLORS, ...NUMBERS, ...ACTIONS];
const playWords = () => {
  const known = ALL_WORDS.filter(w => Store.knows(w));
  return known.length >= 15 ? known : [...new Set([...known, ...FIRST_WORDS])];
};
// In random order, but what belongs to the map outside is more often in front.
const MAP_WORDS = [0, 1, 2, 3].map(page => GROUPS.filter(g => ISLANDS.some(x => x.id === g.from && x.page === page)).flatMap(g => g.words));
const homely = (list, home = MAP_WORDS[stageAt]) => { const at = new Map(list.map(w => [w, Math.random() + (home.includes(w) ? 0.6 : 0)])); return [...list].sort((a, b) => at.get(b) - at.get(a)); };

// The theatre on the map. `news` is the game the child has not heard about yet.
function theatreCalls(sc, page, open) {
  const list = playsOpen(page), here = THEATRES[page];
  if (!list.length) return null;
  const b = sc.add(button('playhouse', pic(here.art), here.name));
  b.onclick = () => open(b);
  const seen = Store.s.shows;
  const news = list.find(p => !seen.includes(p.id));
  return { node: b, news, told: () => { Store.s.shows = [...new Set([...seen, ...list.map(p => p.id)])]; Store.save(); } };
}

Scenes.play = async (sc, { from, page = stageAt } = {}) => {
  stageAt = sc.page = page;
  sc.back.innerHTML = SCENERY.stage();
  const here = THEATRES[page], list = playsOpen(page).length ? playsOpen(page) : playsAt(page);
  const ask = async () => { await sc.lines(['What shall we play?']); };
  sc.hud({ repeat: ask });
  const host = sc.add(el('div', 'show-bear is-waving', ANIMAL_ART[here.host]()));
  const row = sc.add(el('div', `shows n${list.length}`));
  let gone = false;
  const cards = list.map((p, i) => {
    const b = button(`show-card${Store.isDone(p.id) ? ' done' : ''}`, `<span class="in">${pic(p.art)}</span>${Store.isDone(p.id) ? `<span class="medal">${DECOR_ART.star()}</span>` : ''}`, p.name);
    row.append(b);
    animate(b, [{ scale: '.2', opacity: 0 }, { scale: '1.07', opacity: 1, offset: 0.7 }, { scale: '1', opacity: 1 }], 520, { delay: i * 130, fill: 'backwards' });
    b.onclick = async () => {
      if (gone || Pause.n) return;
      gone = true;
      sc.hush(); Sfx.good(); hop(b);
      row.classList.add('chosen'); b.classList.add('picked');
      await sc.lines([p.call], { now: true });
      await sc.wait(200);
      Game.go(p.id);
    };
    return b;
  });
  sc.resume = () => { if (!gone) ask(); };
  await sc.wait(500);
  const next = list.findIndex(p => !Store.isDone(p.id));
  if (gone) return;
  if (!(await sc.lines([...(from ? [] : [() => { Sfx.animal(here.host); hop(host, 8); }, here.hello]), 'What shall we play?'])) || gone) return;
  host.classList.remove('is-waving');
  // One after another the games say their names; the first one that is new is shown with the hand.
  for (const [i, p] of list.entries()) {
    hop(cards[i], 6);
    if (!(await sc.lines([p.call])) || gone) return;
  }
  if (!gone) showHand(sc, cards[Math.max(0, next)]);
};

/* ---------- shared by the games ---------- */
// Touch a thing or drag it onto `zone`: both hand it over. `ready()` says whether it may be touched now.
function handOver(b, zone, ready, give) {
  let start = null, dragging = false;
  b.addEventListener('pointerdown', e => {
    if (start || !ready()) return;
    start = { id: e.pointerId, x: e.clientX, y: e.clientY }; dragging = false;
    try { b.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    Sfx.pop();
  });
  b.addEventListener('pointermove', e => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!dragging && Math.hypot(dx, dy) < 9) return;
    dragging = true; b.classList.add('dragging');
    b.style.translate = `${dx}px ${dy}px`;
  });
  const drop = e => {
    if (!start || e.pointerId !== start.id) return;
    start = null; b.classList.remove('dragging');
    if (!dragging) { if (e.type === 'pointerup' && ready()) give(b); return; }
    const from = b.style.translate, f = b.getBoundingClientRect(), z = zone.getBoundingClientRect();
    const near = Math.abs(f.left + f.width / 2 - z.left - z.width / 2) < z.width * 0.6 && Math.abs(f.top + f.height / 2 - z.top - z.height / 2) < z.height * 0.75;
    if (near && e.type === 'pointerup' && ready()) give(b);
    if (b.style.visibility === 'hidden') { b.style.translate = ''; return; }
    b.style.translate = '';
    animate(b, [{ translate: from }, { translate: '0 0' }], 420);
  };
  b.addEventListener('pointerup', drop);
  b.addEventListener('pointercancel', drop);
  b.onclick = e => { if (e.detail === 0 && ready()) give(b); };                  // keyboard
}

// A picture jumps out of somewhere and stands there, big.
const popOut = n => animate(n, [{ scale: '.1', opacity: 0 }, { scale: '1.14', opacity: 1, offset: 0.65 }, { scale: '1', opacity: 1 }], 620);

// A row of cards and a question; nothing is wrong here. `again` gets what the speaker button repeats.
async function pickCard(sc, { cls = '', list, art, question, name = w => w, again }) {
  const row = sc.add(el('div', `tale-row ${cls}`));
  const nodes = list.map((w, i) => {
    const b = button('tale-card', `<span class="in">${art(w)}</span>`, name(w));
    row.append(b);
    animate(b, [{ scale: '.2', opacity: 0 }, { scale: '1.07', opacity: 1, offset: 0.7 }, { scale: '1', opacity: 1 }], 480, { delay: i * 110, fill: 'backwards' });
    return b;
  });
  const ask = () => sc.lines([question]);
  again(ask); sc.resume = ask;
  ask();
  let stop = () => {}, turn = 0;
  const b = await anyTap(sc, nodes, { hint: () => { stop(); stop = showHand(sc, nodes[turn++ % nodes.length]); ask(); }, ms: 8000, alone: 3 });
  stop(); sc.hush(); Sfx.good(); hop(b);
  row.classList.add('chosen'); b.classList.add('picked');
  again(() => {}); sc.resume = () => {};
  return { word: list[nodes.indexOf(b)], node: b, row };
}
const cardsAway = async (sc, row) => { await sc.guard(animate(row, [{ opacity: 1 }, { opacity: 0 }], 240)); row.remove(); };

// The beat to an action, until the returned function is called.
function beatOf(sc, act) {
  let beat = 0;
  const drum = setInterval(() => {
    if (Pause.n || !sc.alive) return;
    if (act === 'sleep') { if (beat % 5 === 0) Sfx.yawn(); }
    else if (act === 'eat') { if (beat % 2 === 0) Sfx.crunch(); }
    else Sfx.marimba([392, 523, 659, 523][beat % 4], 0, 0.24);
    beat++;
  }, 420), stop = () => clearInterval(drum);
  sc.ending.push(stop);
  return stop;
}

// The end of a game in the theatre: applause, and back to the other games.
const curtain = (sc, id, words, art) => celebrate(sc, id, words, art, 'play');
