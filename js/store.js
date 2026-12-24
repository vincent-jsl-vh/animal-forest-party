'use strict';
// Local save. Nothing leaves the device; if storage is blocked the game still runs for the session.

const Store = {
  KEY: 'animal-forest-party.v1',
  s: null,

  defaults() {
    return {
      settings: { accent: 'us', rate: 'slow', rest: 8, mic: 'smart', unlockAll: false },
      words: {},                       // word -> {heard, right, first, said, matched}
      done: {},                        // island or letter stop -> times finished
      met: {},                         // island id (or part) -> word introduction already shown
      mid: {},                         // island id -> {list, i, ...} unfinished run
      party: [],                       // [{id, x, y}] placed decorations, 0..1 of the stage
      rooms: { birthday: [], concert: [], pajama: [] },   // the same for the later parties
      mapAt: 0,                        // island index the bear stands at
      rest: { used: 0, at: 0 },        // seconds played since the last break
    };
  },

  load() {
    const d = this.defaults();
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(this.KEY)); } catch { /* blocked or damaged */ }
    if (saved && typeof saved === 'object') {
      for (const k in d) {
        const v = saved[k];
        if (v == null || typeof v !== typeof d[k] || Array.isArray(v) !== Array.isArray(d[k])) continue;
        d[k] = (typeof v === 'object' && !Array.isArray(v)) ? { ...d[k], ...v } : v;
      }
    }
    this.s = d;
  },

  save() {
    try { localStorage.setItem(this.KEY, JSON.stringify(this.s)); } catch { /* keep playing */ }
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
    const r = this.word(w);
    for (const f of fields) r[f]++;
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
    this.s.done[id] = (this.s.done[id] || 0) + 1;
    delete this.s.mid[id];
    this.save();
  },

  // Least-practised words first, random within ties.
  leastPractised(words) {
    return shuffle(words).sort((a, b) => this.word(a).first - this.word(b).first);
  },
};
