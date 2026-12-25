'use strict';
// Local save. Nothing leaves the device; if storage is blocked the game still runs for the session.

// The postman brings a word back 1, 2, 4, 7, 15 and 30 days after it was learned.
// These are the days between two visits; when nothing is missed they add up to exactly that.
const WAITS = [1, 1, 2, 3, 8, 15];
const MAIL_MAX = 5, MAIL_MIN = 3;                // letters a day

const Store = {
  KEY: 'animal-forest-party.v1',
  s: null,

  defaults() {
    return {
      settings: { accent: 'us', rate: 'slow', rest: 8, mic: 'smart', spell: 'on', unlockAll: false },
      words: {},                       // word -> {heard, right, first, said, matched}
      done: {},                        // island or letter stop -> times finished
      met: {},                         // island id (or part) -> word introduction already shown
      mid: {},                         // island id -> {list, i, ...} unfinished run
      party: [],                       // [{id, x, y}] placed decorations, 0..1 of the stage
      rooms: { birthday: [], concert: [], pajama: [] },   // the same for the later parties
      mapAt: 0,                        // island index the bear stands at
      rest: { used: 0, at: 0 },        // seconds played since the last break
      cards: {},                       // word -> {step, last, due}: visits done, day of the last one, day of the next (0 = learned by heart)
      shows: [],                       // games of the little theatre that were announced on the map
      tales: {},                       // what a story brought -> times seen
      grew: {},                        // island -> day of its newest star (see grow.js)
      flies: {},                       // island -> small visitors that came because the child spoke
      pals: [],                        // new friends who have moved in, in the order they came
      growCall: 0,                     // day on which the map last said that something is growing
      mail: { day: 0, list: [], open: 0, i: 0, called: false },   // today's letters: opened, found again, duck announced
    };
  },

  load() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(this.KEY)); } catch { /* blocked or damaged */ }
    this.adopt(saved);
  },
  adopt(saved) {
    const d = this.defaults();
    if (saved && typeof saved === 'object') {
      for (const k in d) {
        const v = saved[k];
        if (v == null || typeof v !== typeof d[k] || Array.isArray(v) !== Array.isArray(d[k])) continue;
        d[k] = (typeof v === 'object' && !Array.isArray(v)) ? { ...d[k], ...v } : v;
      }
    }
    if (d.settings.accent !== 'us' && d.settings.accent !== 'uk') d.settings.accent = 'us';
    if (d.settings.rate !== 'slow' && d.settings.rate !== 'normal') d.settings.rate = 'slow';
    d.pals = FRIENDS.filter(f => d.pals.includes(f)).sort((a, b) => d.pals.indexOf(a) - d.pals.indexOf(b));
    this.s = d;
    // Words from before the postman came: all are ready for a first visit, five a day.
    const today = this.today();
    for (const w in d.words) if (d.words[w].right > 0 && KIND[w] && !d.cards[w]) d.cards[w] = { step: 0, last: today - 1, due: today };
  },

  save() {
    try { localStorage.setItem(this.KEY, JSON.stringify(this.s)); return true; } catch { return false; /* keep playing */ }
  },
  // Puts a checked backup (see backup.js) in place of everything; false when the browser does not keep it.
  // The clock of the eye break belongs to this sitting, so it runs on.
  restore(save) {
    this.adopt({ ...save, rest: this.s.rest });
    return this.save();
  },

  reset() {
    const settings = this.s.settings;
    this.s = this.defaults();
    this.s.settings = { ...settings, unlockAll: false };
    this.save();
  },

  word(w) {
    return this.s.words[w] || (this.s.words[w] = { heard: 0, right: 0, first: 0, said: 0, matched: 0 });
  },
  count(w, ...fields) {
    if (w.includes(', ')) { w.split(', ').forEach(x => this.count(x, ...fields)); return; }      // "red hat, blue scarf"
    w = DOING[w] || w;                           // "dancing" is the word "dance"
    const parts = partsOf(w);                    // "two cats" counts for both words
    if (parts.length > 1) { parts.forEach(x => this.count(x, ...fields)); return; }
    if (!KIND[w] && !ABC[w]) return;             // a gift, a balloon: nothing that is taught
    const r = this.word(w);
    for (const f of fields) r[f]++;
    // The first right answer makes a card for the postman. Letters have none.
    if (fields.includes('right') && KIND[w] && !this.s.cards[w]) this.s.cards[w] = { step: 0, last: this.today(), due: this.today() + 1 };
    this.save();
  },

  // Words for the little theatre: found at least once or taught on a finished island,
  // or everything when a parent opened all islands.
  knows(w) { return this.s.settings.unlockAll || !!(this.s.words[w] && this.s.words[w].right > 0) || this.isDone(GROUPS.find(g => g.words.includes(w)).from); },

  /* ---------- the postman's calendar ---------- */
  // Days are counted by the clock on the wall, so a new day starts at midnight here.
  today() { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 60000) / 864e5); },
  // Words that are due, the one that has waited longest for its interval first.
  dueWords() {
    const t = this.today(), c = this.s.cards;
    for (const w in c) if (c[w].last > t) { if (c[w].due) c[w].due -= c[w].last - t; c[w].last = t; }     // the clock was set back
    return this.byWaiting(Object.keys(c).filter(w => KIND[w] && c[w].due && c[w].due <= t));
  },
  byWaiting(words) {
    const t = this.today(), wait = w => { const c = this.s.cards[w]; return (t - c.last) / (c.due ? Math.max(1, c.due - c.last) : 60); };
    return shuffle(words).sort((a, b) => wait(b) - wait(a));
  },
  knownByHeart() { return Object.keys(this.s.cards).filter(w => KIND[w] && !this.s.cards[w].due); },
  // Today's letters, or null when there are none (any more). At most five, however long the child was away;
  // when only one or two are due, words from earlier days fill the bag up to three.
  mailToday() {
    const t = this.today(), m = this.s.mail;
    if (m.day === t && m.list.length) return m.i < m.list.length ? m : null;
    const due = this.dueWords();
    if (!due.length) return null;
    // Up to three places are for words on their very first visit, because new words fade fastest;
    // the others go to whatever has waited longest, so nothing is forgotten in the bag.
    const fresh = due.filter(w => !this.s.cards[w].step).slice(0, MAIL_MIN);
    const list = [...fresh, ...due.filter(w => !fresh.includes(w))].slice(0, MAIL_MAX);
    if (list.length < MAIL_MIN) list.push(...this.byWaiting(Object.keys(this.s.cards).filter(w => KIND[w] && !list.includes(w) && this.s.cards[w].last < t)).slice(0, MAIL_MIN - list.length));
    if (list.length < MAIL_MIN) return null;
    this.s.mail = { day: t, list: shuffle(list), open: 0, i: 0, called: false };
    this.save();
    return this.s.mail;
  },
  // Found at once: the next visit is further away. Otherwise the word comes again tomorrow and takes one step back.
  reviewed(w, atOnce) {
    const c = this.s.cards[w], t = this.today();
    if (!c) return;
    if (!atOnce) { c.step = Math.max(0, c.step - 1); c.due = t + 1; }
    else if (c.due && c.due <= t) { c.step++; c.due = c.step < WAITS.length ? t + WAITS[c.step] : 0; }
    c.last = t;                                  // a word that only filled the bag keeps its day
    this.save();
  },

  isDone(id) { return !!this.s.done[id]; },
  // Islands open one after another, a letter stop or a party opens with the island before it.
  // Letters never block the way. A parent can open everything.
  isOpen(place) {
    if (this.s.settings.unlockAll || place.i === 0 || this.isDone(place.id)) return true;
    return this.isDone(ISLANDS[place.after ?? place.i - 1].id);
  },
  // Where to go next. A new party on this map comes before one on another map,
  // and when everything is done there is always the party of this map.
  nextPlace(page) {
    const next = ROUTE.find(x => !this.isDone(x.id));
    if (next && !next.party) return next;
    const here = partyOf(page);
    return next && (this.isDone(here.id) || !this.isOpen(here)) ? next : here;
  },
  finish(id) {
    const isle = id.replace(/-[23]$/, '');
    if (!this.isDone(id) && GROWS.includes(isle)) this.s.grew[isle] = this.today();
    this.s.done[id] = (this.s.done[id] || 0) + 1;
    delete this.s.mid[id];
    this.save();
  },

  /* ---------- islands that grow ---------- */
  // The first game of an island gives its first star, the games `meadow-2` and `meadow-3` the other two.
  starsOf(id) { return !this.isDone(id) ? 0 : !this.isDone(`${id}-2`) ? 1 : this.isDone(`${id}-3`) ? 3 : 2; },
  mapDone(page) { return ISLANDS.every(x => x.page !== page || this.isDone(x.id)); },
  // Days until the next star can be played: 0 is today, null means not yet (or no more).
  // No star opens before all islands of the map are finished, not even when a parent has opened everything.
  growsIn(id) {
    const n = this.starsOf(id), t = this.today();
    if (!GROWS.includes(id) || !n || n > 2 || !this.mapDone(ISLANDS.find(x => x.id === id).page)) return null;
    if (this.s.grew[id] > t) this.s.grew[id] = t;                        // the clock was set back
    return this.s.settings.unlockAll || !this.s.grew[id] ? 0 : Math.max(0, this.s.grew[id] + GROW_DAYS[n] - t);
  },
  ripe(id) { return this.growsIn(id) === 0; },
  // The game behind an island on the map: one that was left halfway, the next star, or the one played least.
  gameOf(id) {
    if (!GROWS.includes(id) || !this.isDone(id)) return id;
    const ripe = this.ripe(id), games = [id, `${id}-2`, `${id}-3`].slice(0, this.starsOf(id) + (ripe ? 1 : 0));
    return games.slice(1).find(g => this.s.mid[g]) || (ripe ? games[games.length - 1] : games.reduce((a, b) => (this.s.done[b] < this.s.done[a] ? b : a)));
  },

  // Least-practised words first, random within ties.
  leastPractised(words) {
    return shuffle(words).sort((a, b) => this.word(a).first - this.word(b).first);
  },
};
