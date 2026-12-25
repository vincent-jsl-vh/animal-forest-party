'use strict';
// Save file for parents: write the progress into a file, and check a file before it may replace anything.
// A file comes from outside, so only known fields with the right kind of value get through; `read` never touches the store.

const Backup = {
  APP: 'animal-forest-party', VERSION: 1, MAX: 1 << 20,

  text() { return JSON.stringify({ app: this.APP, version: this.VERSION, savedAt: new Date().toISOString(), save: Store.s }, null, 1); },
  name() {
    const d = new Date(), two = n => String(n).padStart(2, '0');
    return `animal-forest-party-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.json`;
  },

  // iPhone and iPad: the share sheet, because a game on the home screen cannot download. Everywhere else: a download.
  // Resolves to 'shared', 'saved', or '' when the parent closed the share sheet.
  async write() {
    const file = new File([this.text()], this.name(), { type: 'application/json' });
    if (Mic.ios && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return ''; }
    }
    const url = URL.createObjectURL(file), a = el('a', '', '', { href: url, download: file.name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return 'saved';
  },

  // Returns {save, at}, or throws an Error whose message can be shown to the parent.
  async read(file) {
    if (file.size > this.MAX) throw new Error('这个文件太大，不是游戏的进度备份。');
    let text, data;
    try { text = await file.text(); } catch { throw new Error('没能读取这个文件，请再选一次。'); }
    try { data = JSON.parse(text); } catch { throw new Error('这个文件不是进度备份，或者已经损坏。'); }
    if (!this.isMap(data) || data.app !== this.APP) throw new Error('这个文件不是动物森林的进度备份。');
    if (data.version !== this.VERSION) throw new Error('这个备份的版本和现在的游戏不一样，请刷新网页，更新游戏后再试。');
    const save = this.clean(data.save), at = new Date(data.savedAt);
    return { save, at: isNaN(at) ? null : at };
  },

  isMap: x => !!x && typeof x === 'object' && !Array.isArray(x),

  // A copy with nothing but what the game knows. Damaged progress is refused as a whole; a word that
  // this version does not have, or a setting it does not offer, is left out.
  clean(s) {
    const bad = () => { throw new Error('这个备份的内容已经损坏，不能用来恢复。'); };
    const whole = n => (Number.isSafeInteger(n) ? n : bad()), count = n => (whole(n) >= 0 ? n : bad());
    const map = (x, each, known = k => /^[\w -]{1,40}$/.test(k)) => {
      if (x === undefined) return {};
      if (!this.isMap(x)) bad();
      return Object.fromEntries(Object.entries(x).filter(([k]) => known(k)).map(([k, v]) => [k, each(v)]));
    };
    const isWord = w => ALL_WORDS.includes(w), isLetter = k => LETTERS.includes(k);
    const list = x => (x === undefined ? [] : Array.isArray(x) ? x : bad());
    const fields = (names, each) => v => (this.isMap(v) ? Object.fromEntries(names.map(n => [n, each(v[n])])) : bad());
    if (!this.isMap(s) || !this.isMap(s.words) || !this.isMap(s.done)) bad();

    const cards = map(s.cards, fields(['step', 'last', 'due'], whole), isWord);
    if (Object.values(cards).some(c => c.step < 0)) bad();
    const sticker = w => isWord(w) || isLetter(w) || DECOR.includes(w) || FRIENDS.includes(w), side = n => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : bad());
    const stickers = x => list(x).map(p => (this.isMap(p) ? p : bad())).filter(p => sticker(p.id)).slice(0, 24).map(p => ({ id: p.id, x: side(p.x), y: side(p.y) }));
    const rooms = s.rooms === undefined ? {} : this.isMap(s.rooms) ? s.rooms : bad();
    const offers = { accent: ['us', 'uk'], rate: ['slow', 'normal'], rest: [0, 5, 8, 10, 15], mic: ['smart', 'level', 'off'], spell: ['on', 'off'], unlockAll: [true, false] };
    const settings = this.isMap(s.settings) ? s.settings : {}, m = s.mail;
    const out = {
      settings: Object.fromEntries(Object.keys(offers).filter(k => offers[k].includes(settings[k])).map(k => [k, settings[k]])),
      words: map(s.words, fields(['heard', 'right', 'first', 'said', 'matched'], count), w => isWord(w) || isLetter(w)),
      done: map(s.done, count),
      met: map(s.met, Boolean),
      party: stickers(s.party),
      rooms: { birthday: stickers(rooms.birthday), concert: stickers(rooms.concert), pajama: stickers(rooms.pajama) },
      mapAt: ISLANDS[s.mapAt] ? whole(s.mapAt) : 0,
      cards,
      shows: list(s.shows).filter(id => PLAYS.some(p => p.id === id)),
      tales: map(s.tales, count),
      grew: map(s.grew, whole),
      flies: map(s.flies, count),
      pals: list(s.pals).filter(f => FRIENDS.includes(f)),
      growCall: Number.isSafeInteger(s.growCall) ? s.growCall : 0,
    };
    // Rounds left halfway (`mid`) are not taken over: the island simply starts a new round.
    // Today's letters are, so that the duck does not come twice, but only when every letter has its card.
    if (this.isMap(m) && Array.isArray(m.list) && m.list.length <= MAIL_MAX && m.list.every(w => isWord(w) && cards[w])
      && [m.day, m.open, m.i].every(n => Number.isSafeInteger(n) && n >= 0) && m.i <= m.list.length && m.open <= m.list.length) {
      out.mail = { day: m.day, list: [...m.list], open: m.open, i: m.i, called: !!m.called };
    }
    return out;
  },

  // One line for the parent to compare two saves.
  sum(s) {
    const words = ALL_WORDS.filter(w => s.words[w] && s.words[w].right).length, isles = ISLANDS.filter(x => s.done[x.id]).length;
    return `${words} 个词听对过，玩完 ${isles} 座岛，${Object.values(s.cards).filter(c => !c.due).length} 个词已经记牢`;
  },
};
