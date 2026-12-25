'use strict';
// Bear's little theatre stands on every map: three games that play with words the child already knows.
// Nothing new is learned here and nothing on the map waits for it.

const PLAYS = [
  { id: 'mix', name: 'Magic Machine', zh: '魔法拼词机', call: 'The magic machine!', after: 'bridge', art: 'mixer' },
  { id: 'boss', name: 'Tell Bear', zh: '小熊听你的', call: 'You tell me!', after: 'beach', art: 'horn' },
  { id: 'story', name: 'Story Time', zh: '会变的小故事', call: 'Story time!', after: 'party', art: 'popbook' },
];
const playOpen = p => Store.s.settings.unlockAll || Store.isDone(p.after);
const playsOpen = () => PLAYS.filter(playOpen);
PLAYS.forEach(p => { MAP_ART[p.id] = () => pic(p.art); });

// The words to play with. A parent may start a game before the islands: then the first words must do.
const FIRST_WORDS = [...ANIMALS, ...FRUITS, ...COLORS, ...NUMBERS, ...ACTIONS];
const playWords = () => {
  const known = ALL_WORDS.filter(w => Store.knows(w));
  return known.length >= 15 ? known : [...new Set([...known, ...FIRST_WORDS])];
};

// The theatre on the map. `news` is the game the child has not heard about yet.
function theatreCalls(sc, open) {
  const list = playsOpen();
  if (!list.length) return null;
  const b = sc.add(button('playhouse', MAP_ART.play(), "Bear's little theater"));
  b.onclick = () => open(b);
  const seen = Store.s.shows;
  const news = list.find(p => !seen.includes(p.id));
  return { node: b, news, told: () => { Store.s.shows = [...new Set([...seen, ...list.map(p => p.id)])]; Store.save(); } };
}

Scenes.play = async (sc, { from } = {}) => {
  sc.back.innerHTML = SCENERY.stage();
  const list = playsOpen().length ? playsOpen() : PLAYS;
  const ask = async () => { await sc.lines(['What shall we play?']); };
  sc.hud({ repeat: ask });
  const bear = sc.add(el('div', 'show-bear is-waving', ANIMAL_ART.bear()));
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
  if (!(await sc.lines([...(from ? [] : ['Welcome to my little theater!']), 'What shall we play?'])) || gone) return;
  bear.classList.remove('is-waving');
  // One after another the games say their names; the first one that is new is shown with the hand.
  for (const [i, p] of list.entries()) {
    hop(cards[i], 6);
    if (!(await sc.lines([p.call])) || gone) return;
  }
  if (!gone) showHand(sc, cards[Math.max(0, next)]);
};

/* ---------- shared by the three games ---------- */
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

// The end of a game in the theatre: applause, and back to the other games.
const curtain = (sc, id, words, art) => celebrate(sc, id, words, art, 'play');
