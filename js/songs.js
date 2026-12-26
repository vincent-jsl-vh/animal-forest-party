'use strict';
// What the songs of the theatres share: a band that keeps time, a singer whose mouth moves, animals that answer a touch,
// and the wait for the child's choice. The songs themselves are in show-oldmac.js, show-row.js, show-twinkle.js and show-thisway.js;
// all four are old and in the public domain. The voice speaks the words in time, an instrument plays the tune.
//
// A line of a song is { tune, chords, up, say, marks }.
//   tune    one note or "." for every quaver
//   chords  one letter for every beat (4 quavers, or 3 in a swaying song)
//   up      quavers before the bar
//   say     [quaver, words, seconds the words may take]

const AHEAD = 620;                               // ms; the next line is prepared this long before the last one ends
// Root, fifth and chord.
const HARMONY = { G: ['G3', 'D3', 'G3 B3 D4'], C: ['C4', 'G3', 'G3 C4 E4'], D: ['D4', 'A3', 'F#3 A3 D4'], F: ['F3', 'C3', 'F3 A3 C4'] };

// Plays line after line on one clock, so that no line starts late. A break (parent panel, eye rest, hidden page) begins the line anew.
// `quaver` in ms, `beat` in quavers; `soft`: a lullaby on bells, without drums.
function conductor(sc, { quaver = 235, beat = 4, soft = false } = {}) {
  const clock = () => performance.now(), timers = new Set(), hz = Music.hz.bind(Music);
  let end = 0, bus = null;                       // when the last line is over; what everything is played through
  const later = (t, f) => { const id = setTimeout(() => { timers.delete(id); if (sc.alive && !Pause.n) f(); }, Math.max(0, t - clock())); timers.add(id); };
  const quiet = () => {
    timers.forEach(clearTimeout); timers.clear(); end = 0;
    if (!bus) return;
    const old = bus; bus = null;
    old.gain.setTargetAtTime(0, Sfx.ctx.currentTime, 0.04); setTimeout(() => old.disconnect(), 300);
  };
  sc.ending.push(quiet);
  sc.root.style.setProperty('--beat', `${quaver * (beat === 3 ? 3 : 2)}ms`);         // everybody sways with it
  const band = {
    quaver,
    size: 0,                                     // instruments besides the tune, bass and guitar
    score(notes, up, chords, from) {
      if (!Sfx.ctx) return;
      if (!bus) { bus = Sfx.ctx.createGain(); bus.gain.value = 0.9; bus.connect(Sfx.out); }
      const at = k => Math.max(0, from + k * quaver / 1000), all = band.size, off = soft ? [1, 3] : beat === 3 ? [1, 2] : [1, 3];
      notes.forEach((n, i) => {
        if (n === '.') return;
        if (soft) { Sfx.note('bells', hz(n) * 2, at(i - up), 0.8, bus); Sfx.marimba(hz(n), at(i - up), 0.24, bus); } else Sfx.marimba(hz(n), at(i - up), 0.34, bus);
        if (!soft && all > 3 && i >= up) Sfx.note('trumpet', hz(n), at(i - up), 0.34, bus);
      });
      [...chords].forEach((c, h) => {
        const k = h * beat, [root, fifth, chord] = HARMONY[c], tones = chord.split(' ').map(hz);
        Sfx.tone(hz(h % 2 ? fifth : root), { type: 'triangle', at: at(k), d: soft ? 0.6 : 0.32, v: soft ? 0.16 : 0.24, dest: bus });
        if (soft) { [1, 2, 3].forEach(q => Sfx.note('piano', tones[q % 3], at(k + q), 0.34 + all * 0.06, bus)); return; }
        tones.forEach(f => Sfx.note('guitar', f, at(k + 2), 0.55, bus));
        if (all > 0) Sfx.note('drum', 1, at(k + 2), 0.6, bus);
        if (all > 1) Sfx.note('drum', 0, at(k), 0.6, bus);
        if (all > 2) off.forEach((q, i) => Sfx.note('bells', tones[(h + i) % 3] * 4, at(k + q), 0.5, bus));
      });
    },
    // `marks`: [quaver, function]. Resolves AHEAD of the end; the next call goes on without a gap.
    async play(line, { say = [], marks = [], speak = () => {} } = {}) {
      const up = line.up || 0, notes = line.tune.split(' '), long = (notes.length - up) * quaver;
      for (;;) {
        await sc.guard(Pause.gate());
        const fresh = end - up * quaver < clock() + 30, start = fresh ? clock() + 220 + up * quaver : end;
        band.score(notes, up, line.chords, (start - clock()) / 1000);
        if (fresh) { sc.root.classList.remove('on-beat'); later(start, () => sc.root.classList.add('on-beat')); }
        for (const [k, f] of marks) later(start + k * quaver, f);
        for (const [k, text, fit] of say) later(start + k * quaver - 120, () => speak(text, fit));       // a voice needs a moment to begin
        while (!Pause.n && clock() < start + long - AHEAD) await sc.guard(sleep(Math.min(60, start + long - AHEAD - clock())));
        if (!Pause.n) { end = start + long; return; }
        quiet();
      }
    },
    // Until the last note has faded.
    async close() { await sc.guard(sleep(Math.max(0, end - clock()))); await sc.guard(Pause.gate()); sc.root.classList.remove('on-beat'); quiet(); },
  };
  return band;
}

// Counts one bar in, so that the child hears the pace before the first word.
const countIn = (band, node, quavers = 8) => {
  const step = quavers === 6 ? 3 : 2, tick = () => { Sfx.noise({ d: 0.05, v: 0.3, f: 2300, q: 3 }); hop(node, 4); };
  return band.play({ tune: Array(quavers).fill('.').join(' '), chords: '' }, { marks: Array.from({ length: quavers / step }, (_, i) => [i * step, tick]) });
};

// The mouth of `node` is open as long as the voice speaks. `move` is called with every line.
function singerOf(sc, ...nodes) {
  let words = 0;
  return (text, fit) => {
    const mine = ++words;
    sc.say(text, { fit, pitch: 1.2 }).then(() => { if (mine === words) nodes.forEach(n => n.classList.remove('is-open')); });
    nodes.forEach(n => n.classList.add('is-open'));
  };
}

// What the animals say, written. The rabbit says nothing that has a word: it gets a note.
const CRIES = { pig: 'oink', cow: 'moo', sheep: 'baa', horse: 'neigh', hen: 'cluck', cat: 'meow', dog: 'woof', duck: 'quack' };
// A singing animal is a button with a .body inside. It hops, and what it says stands over its head, once on this side and once on that.
function criers(sc, nodes) {
  const shut = {}, turn = {}, heard = {};
  const cry = a => {
    const n = nodes[a], left = (turn[a] = !turn[a]);
    n.classList.add('is-open'); clearTimeout(shut[a]); shut[a] = setTimeout(() => n.classList.remove('is-open'), 340);
    hop($('.body', n), 9);
    const b = sc.add(el('span', `cry${left ? ' left' : ''}`, (CRIES[a] && spell(CRIES[a], false)) || pic('note')), n), way = left ? -1 : 1;
    animate(b, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.2 }, { transform: 'scale(1)', opacity: 1, offset: 0.7 }, { transform: `translate(${way * 22}%, -60%) rotate(${way * 9}deg)`, opacity: 0 }], 1050, { easing: 'ease-out' }).then(() => b.remove());
  };
  // Small hands drum; every animal needs a moment between two sounds.
  const sound = a => { if (performance.now() < (heard[a] || 0)) return; heard[a] = performance.now() + 550; Sfx.animal(a); cry(a); };
  return { cry, sound };
}

// A song that was left goes on where it was: `list` holds what has had its verse already.
const songRun = (id, all) => {
  const mid = Store.s.mid[id];
  return mid && Array.isArray(mid.list) && mid.list.length < all.length && mid.list.every(a => all.includes(a)) ? mid : (Store.s.mid[id] = { list: [], i: 0 });
};

// The music goes round and round with `wait` until one of `nodes` (name -> button) is touched.
// After a while the hand helps, and later one is taken without the child. `other(name)`: a touch at any other time.
function chooser(sc, band, nodes, { wait, done, speak, other = () => {}, taken = () => {} }) {
  const all = Object.keys(nodes), round = wait.tune.split(' ').length * band.quaver;
  const after = ms => Math.max(1, Math.round(ms / round));       // in rounds of the waiting music, short or long
  let choose = null;
  all.forEach(a => { nodes[a].onclick = () => { if (Pause.n) return; if (choose && !done.includes(a)) choose(a); else other(a); }; });
  return async first => {
    const free = all.filter(a => !done.includes(a));
    let who = '', stopHand = () => {};
    choose = a => { who = a; choose = null; stopHand(); sc.hush(); sc.root.classList.remove('choosing'); Sfx.pop(); taken(a); };
    sc.root.classList.add('choosing');
    for (let bar = 0; !who; bar++) {
      const say = bar % after(7500) === 0 && (first || bar) ? [[0, 'Now you choose!']] : [];
      if (bar === after(first ? 1900 : 5600)) stopHand = showHand(sc, nodes[free[0]]);
      if (bar === after(17000)) choose(free[0]);
      await band.play(wait, { say, speak });
    }
    return who;
  };
}
