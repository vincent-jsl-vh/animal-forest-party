'use strict';
// Scene handling, shared play helpers (quiz, helping hand, tray, celebration, breaks).

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
function el(tag, cls, html, attrs) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
}
const button = (cls, html, label) => el('button', cls, html, { type: 'button', 'aria-label': label });
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

// Web animation that always settles, even when the page is not being painted.
function animate(node, frames, ms, opts = {}) {
  const a = node.animate(frames, { duration: ms, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'none', ...opts });
  return Promise.race([a.finished.catch(() => {}), sleep(ms + (opts.delay || 0) + 150)]);
}
// These use `transform`, because `translate` holds the layout position of many elements.
const wiggle = n => animate(n, [0, -5, 5, -4, 3, 0].map(r => ({ transform: `rotate(${r}deg)` })), 520, { easing: 'ease-in-out' });
const hop = (n, up = 14) => animate(n, [
  { transform: 'none' }, { transform: 'translateY(2%) scale(1.06,.92)' }, { transform: `translateY(-${up}%) scale(.96,1.06)` },
  { transform: 'scale(1.05,.94)' }, { transform: 'none' }], 620, { easing: 'ease-out' });

const Scenes = {};
const Game = {
  scene: null,
  go(name, data = {}) {
    if (this.scene) this.scene.destroy();
    Voice.stop(); Mic.close();
    const sc = this.scene = new Scene(name);
    document.body.dataset.scene = name;
    $('#app').replaceChildren(sc.root);
    Scenes[name](sc, data);
    return sc;
  },
};

class Scene {
  constructor(name) {
    this.name = name; this.alive = true; this.ending = []; this.seq = 0;
    this.root = el('section', `scene scene-${name}`);
    this.back = el('div', 'back'); this.stage = el('div', 'stage');
    this.root.append(this.back, this.stage);
  }
  destroy() {
    this.alive = false;
    this.ending.forEach(f => f());
  }
  // Awaiting a guarded promise simply never continues once the scene is gone.
  guard(p) { return new Promise(r => p.then(v => { if (this.alive) r(v); })); }
  wait(ms) { return this.guard(sleep(ms).then(() => Pause.gate())); }
  // Newer speech always wins: `seq` tells an older run of lines that it has been replaced.
  say(text, o) { this.seq++; this.light(text); return this.guard(Voice.say(text, o)); }
  // A written word on the screen stirs while it is being said.
  light(text) {
    const said = ` ${text.toLowerCase().replace(/[^a-z -]/g, '')} `;
    for (const n of $$('.spell', this.root)) {
      if (said.includes(` ${n.dataset.word} `)) animate(n.firstChild, [{ scale: '1' }, { scale: '1.16', offset: 0.35 }, { scale: '1' }], 800);
    }
  }
  hush() { this.seq++; Voice.stop(); }
  async lines(list, o) {
    const mine = ++this.seq, late = o && o.now ? null : Pictures.ready(this.root);
    // Never talk about a picture that is not there yet. `now` is for answers to a tap.
    if (late) { await this.guard(late); if (mine !== this.seq) return false; }
    for (const t of list) {
      if (typeof t === 'function') { t(); await this.wait(750); }
      else {
        this.light(t);
        if (!(await this.guard(Voice.say(t, o)))) return false;
        await this.wait(160);
      }
      if (mine !== this.seq) return false;
    }
    return true;
  }
  every(ms, f) { const t = setInterval(f, ms); this.ending.push(() => clearInterval(t)); }
  add(node, parent = this.stage) { parent.append(node); return node; }

  hud({ home = true, repeat = null } = {}) {
    if (home) {
      const b = this.add(button('round home', ICONS.map, 'Back to the map'), this.root);
      let armed = 0;                         // two taps, so a stray palm does not leave the game
      b.onclick = () => {
        if (Date.now() - armed < 3500) { Sfx.whoosh(); Game.go('map', { page: this.page }); return; }
        armed = Date.now(); Sfx.tap(); b.classList.add('armed');
        setTimeout(() => b.classList.remove('armed'), 3500);
      };
    }
    if (repeat) {
      const b = this.add(button('round repeat', ICONS.speaker, 'Listen again'), this.root);
      b.onclick = () => { hop(b); (this.again || repeat)(); };     // `again` belongs to "Your turn!"
    }
  }
}

/* ---------- progress tray ---------- */
class Tray {
  constructor(sc, n, filled = []) {
    this.root = sc.add(el('div', `progress${n > 6 ? ' many' : ''}`, '<i></i>'.repeat(n)), sc.root);
    filled.forEach((w, i) => this.fill(i, w));
  }
  slot(i) { return this.root.children[i]; }
  fill(i, w) { const s = this.slot(i); s.innerHTML = wordArt(w); s.classList.add('on'); }
}

// Copy a picture and fly it from one element to another.
async function fly(sc, html, from, to, { ms = 760, shrink = true } = {}) {
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), r = sc.root.getBoundingClientRect();
  const n = sc.add(el('div', 'flying', html), sc.root);
  Object.assign(n.style, { left: `${a.left - r.left}px`, top: `${a.top - r.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
  const k = shrink ? Math.min(b.width / a.width, b.height / a.height) : 1;
  await sc.guard(animate(n, [
    { transform: 'translate(0,0) scale(1)' },
    { transform: `translate(${dx * 0.45}px,${dy * 0.45 - Math.min(90, r.height * 0.12)}px) scale(${(1 + k) / 2 + 0.12})`, offset: 0.5 },
    { transform: `translate(${dx}px,${dy}px) scale(${k})` }], ms, { easing: 'ease-in-out', fill: 'forwards' }));
  n.remove();
}

/* ---------- see-through helping hand ---------- */
function showHand(sc, target, dropOn = null) {
  const h = sc.add(el('div', 'hand', PROPS.hand()), sc.root);
  let on = true;
  const stop = () => { if (!on) return; on = false; h.remove(); sc.root.removeEventListener('pointerdown', stop, true); };
  sc.root.addEventListener('pointerdown', stop, true);
  (async () => {
    while (on && sc.alive) {
      const r = sc.root.getBoundingClientRect(), a = target.getBoundingClientRect();
      const x = a.left - r.left + a.width * 0.52, y = a.top - r.top + a.height * 0.55;
      if (dropOn) {
        const b = dropOn.getBoundingClientRect();
        const X = b.left - r.left + b.width * 0.5, Y = b.top - r.top + b.height * 0.5;
        await animate(h, [
          { transform: `translate(${x}px,${y + 40}px) scale(1.15)`, opacity: 0 },
          { transform: `translate(${x}px,${y}px) scale(1)`, opacity: 0.78, offset: 0.18 },
          { transform: `translate(${x}px,${y}px) scale(.88)`, opacity: 0.78, offset: 0.28 },
          { transform: `translate(${X}px,${Y}px) scale(.88)`, opacity: 0.78, offset: 0.76 },
          { transform: `translate(${X}px,${Y}px) scale(1.1)`, opacity: 0 }], 2300, { easing: 'ease-in-out' });
      } else {
        await animate(h, [
          { transform: `translate(${x + 26}px,${y + 44}px) scale(1.1)`, opacity: 0 },
          { transform: `translate(${x}px,${y}px) scale(1)`, opacity: 0.78, offset: 0.35 },
          { transform: `translate(${x}px,${y}px) scale(.82)`, opacity: 0.78, offset: 0.52 },
          { transform: `translate(${x}px,${y}px) scale(1)`, opacity: 0.78, offset: 0.7 },
          { transform: `translate(${x + 14}px,${y + 24}px) scale(1.05)`, opacity: 0 }], 1500, { easing: 'ease-in-out' });
      }
      await sleep(260);
    }
  })();
  return stop;
}

/* ---------- one question ---------- */
// No red cross, no timer. Wrong: gentle wiggle and the word again. Twice wrong
// (or a long silence): the right answer starts to glow.
class Quiz {
  // `target` may be several nodes (two ears); `wrongLine` says what was touched instead.
  constructor(sc, { word, lines, again, target, onGlow, wrongLine }) {
    Object.assign(this, { sc, word, lines, again, targets: [].concat(target), onGlow, wrongLine, wrong: 0, idle: 0, over: false, timer: 0 });
    this.given = new Set();                      // what was right already, when a question asks for more than one thing
    sc.quiz = this;
    this.result = new Promise(r => { this.resolve = r; });
    sc.resume = () => { if (!this.over) this.repeat(); };
    sc.ending.push(() => { this.over = true; clearTimeout(this.timer); });
  }
  // Opening words while everything already stands on the stage; touches count only afterwards.
  async greet(lines) {
    this.asleep = true;
    await this.sc.lines(lines);
    this.asleep = false;
  }
  async ask() {
    Store.count(this.word, 'heard');
    await this.sc.lines(this.lines);
    this.nudgeLater();
    return this.result;
  }
  nudgeLater() {
    clearTimeout(this.timer);
    if (this.over) return;
    this.timer = setTimeout(() => {
      if (this.over) return;
      if (Pause.n) return this.nudgeLater();
      if (++this.idle >= 2) this.glow();
      this.repeat();
    }, 8000);
  }
  async repeat(extra = []) {
    if (this.over || this.asleep) return;
    await this.sc.lines([...extra, ...this.again], { slow: true });
    this.nudgeLater();
  }
  glow() {
    this.targets.forEach(n => n.classList.add('glow'));
    if (this.onGlow) this.onGlow();
  }
  attempt(word, node) {
    if (this.over || Pause.n) return false;
    if (this.asleep || this.given.has(word)) { hop(node, 5); return false; }      // the other eye, or the same one again
    this.sc.hush();
    if (word === this.word) {
      this.over = true; clearTimeout(this.timer);
      this.targets.forEach(n => n.classList.remove('glow'));
      Store.count(word, 'right', ...(this.wrong || this.idle >= 2 ? [] : ['first']));
      Sfx.good();
      this.resolve(this.wrong);
      return true;
    }
    this.wrong++; this.idle = 0;
    Sfx.soft(); wiggle(node);
    if (this.wrong >= 2) this.glow();
    const extra = this.wrongLine ? [this.wrongLine(word)].filter(Boolean) : [];
    setTimeout(() => this.sc.alive && this.repeat(extra), 420);
    return false;
  }
}

/* ---------- a row of things to hand over ---------- */
// Drag a thing onto `zone`, or tap it and then tap the zone. `quiz()` is the running question.
function dragRow(sc, { row, words, art, zone, quiz, onHold = () => {}, onWrong = () => {} }) {
  let held = null, given;
  const right = new Promise(r => { given = r; });
  const hold = b => {
    if (held === b) return;
    if (held) held.classList.remove('held');
    held = b;
    if (b) b.classList.add('held');
    onHold(b);
  };
  const home = b => {
    const from = getComputedStyle(b).translate;
    b.style.translate = '';
    return animate(b, [{ translate: from === 'none' ? '0 0' : from }, { translate: '0 0' }], 420);
  };
  const give = b => {
    if (quiz().over) return;
    if (quiz().attempt(b.dataset.word, b)) { hold(null); given(b); return; }
    hold(null); home(b); onWrong(b);
  };
  const nodes = words.map(w => {
    const b = button('fruit', art(w), w);
    b.dataset.word = w;
    row.append(b);
    let start = null, dragging = false;
    b.addEventListener('pointerdown', e => {
      if (quiz().over || quiz().asleep || Pause.n || start) return;
      start = { id: e.pointerId, x: e.clientX, y: e.clientY }; dragging = false;
      try { b.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      const again = held === b;
      hold(b); Sfx.pop();
      if (!again) sc.say(`${cap(w)}!`);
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
      if (!dragging) { quiz().nudgeLater(); return; }        // a tap: it stays picked up
      const f = b.getBoundingClientRect(), a = zone.getBoundingClientRect();
      const dx = f.left + f.width / 2 - a.left - a.width / 2, dy = f.top + f.height / 2 - a.top - a.height * 0.45;
      if (e.type === 'pointerup' && Math.hypot(dx / (a.width * 0.72), dy / (a.height * 0.58)) < 1) give(b);
      else { home(b); quiz().nudgeLater(); }                 // dropped half way: still picked up, one tap finishes it
    };
    b.addEventListener('pointerup', drop);
    b.addEventListener('pointercancel', drop);
    b.onclick = e => { if (e.detail === 0 && !quiz().asleep) { hold(b); sc.say(`${cap(w)}!`); } };   // keyboard
    return b;
  });
  zone.onclick = () => {
    if (quiz().over || quiz().asleep) return;
    if (!held) { quiz().repeat(); return; }
    const b = held, f = b.getBoundingClientRect(), a = zone.getBoundingClientRect();
    if (b.dataset.word === quiz().word) b.style.translate = `${a.left + a.width / 2 - f.left - f.width / 2}px ${a.top + a.height * 0.45 - f.top - f.height / 2}px`;
    give(b);
  };
  return { nodes, right };
}

/* ---------- meet the new words before the first question ---------- */
async function meet(sc, key, words) {
  if (Store.s.met[key]) return;
  const box = sc.add(el('div', 'meet')), row = sc.add(el('div', 'meet-row', words.map(() => '<i></i>').join('')), box);
  for (const [i, w] of words.entries()) {
    // When its first letter is already known, the card shows it.
    const letter = w[0].toUpperCase(), known = learnedLetters().includes(letter);
    const card = button(`meet-item k-${kindOf(w)}`, wordArt(w) + (known ? `<span class="badge">${wordArt(letter)}</span>` : '') + spell(w), w);
    card.classList.toggle('with-word', !!$('.spell', card));
    const named = () => card.classList.add('named');        // first the picture and the sound, then the word
    box.append(card);
    Sfx.pop();
    animate(card, [{ scale: '.2', opacity: 0 }, { scale: '1.08', opacity: 1, offset: 0.7 }, { scale: '1', opacity: 1 }], 520);
    let tapped;
    const tap = new Promise(r => { tapped = r; });
    card.onclick = () => tapped(true);
    const noise = () => { if (kindOf(w) === 'animal') card.classList.add('is-open'); Sfx.word(w); hop(card); };
    Store.count(w, 'heard');
    const talk = sc.lines([introOf(w), noise, ...(known ? [`${letter}!`] : []), named, `${cap(w)}.`], { slow: true });
    const early = await sc.guard(Promise.race([tap, talk.then(() => false)]));
    let stopHand = () => {};
    if (!early) {
      if (i === 0) stopHand = showHand(sc, card);
      await sc.guard(Promise.race([tap, sleep(6000)]));
      await sc.guard(Pause.gate());
    }
    stopHand();
    card.classList.remove('is-open'); card.classList.add('is-happy');
    Sfx.tap(); hop(card); named();
    await sc.say(`${cap(w)}!`);
    await fly(sc, wordArt(w), card, row.children[i], { ms: 520 });
    row.children[i].innerHTML = wordArt(w);
    card.remove();
  }
  Store.s.met[key] = true; Store.save();
  await sc.wait(300);
  await sc.guard(animate(box, [{ opacity: 1 }, { opacity: 0 }], 300));
  box.remove();
}

/* ---------- confetti ---------- */
const Confetti = {
  bits: [], running: false,
  burst(n = 90, { rain = false } = {}) {
    if (calm.matches) n = Math.round(n / 4);
    const W = innerWidth, H = innerHeight, colors = Object.values(PAINT).map(p => p[0]).concat('#fff3dc');
    for (let i = 0; i < n; i++) {
      this.bits.push(rain
        ? { x: Math.random() * W, y: -20 - Math.random() * H * 0.4, vx: 0, vy: 1.5 + Math.random() * 2 }
        : { x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.5, vx: (Math.random() - 0.5) * W * 0.022, vy: -H * (0.008 + Math.random() * 0.018) });
      Object.assign(this.bits[this.bits.length - 1], { c: pick(colors), s: 5 + Math.random() * 8, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.25, leaf: Math.random() < 0.4 });
    }
    this.run();
  },
  run() { if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(t => this.frame(t)); } },
  // A soft firework at x, y (page pixels) in the form of a circle, a heart or a star.
  firework(x, y, form = 'circle') {
    const n = calm.matches ? 18 : 54, size = Math.min(innerWidth, innerHeight) * 0.0095, colors = shuffle(Object.values(PAINT)).slice(0, 2);
    for (let i = 0; i < n; i++) {
      const t = i / n * Math.PI * 2;
      let dx = Math.cos(t), dy = Math.sin(t);
      if (form === 'heart') { dx = Math.sin(t) ** 3 * 1.05; dy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 15; }
      if (form === 'star') {                         // walk along the ten edges of a star
        const e = i / n * 10, a = Math.floor(e), p = q => { const r = q % 2 ? 0.45 : 1.15, w = q * Math.PI / 5 - Math.PI / 2; return [Math.cos(w) * r, Math.sin(w) * r]; };
        const [A, B] = [p(a), p(a + 1)]; dx = A[0] + (B[0] - A[0]) * (e - a); dy = A[1] + (B[1] - A[1]) * (e - a);
      }
      for (const [k, c, s] of [[1, colors[0][2], 4.2], [0.55, colors[1][2], 3.2]]) this.bits.push({ x, y, vx: dx * size * k, vy: dy * size * k, c, s, life: 1, long: 88 + Math.random() * 26 });
    }
    this.run();
  },
  frame(now) {
    const cv = $('#confetti'), g = cv.getContext('2d'), k = Math.min(3, (now - this.last) / 16.7);
    this.last = now;
    if (cv.width !== innerWidth || cv.height !== innerHeight) { cv.width = innerWidth; cv.height = innerHeight; }
    g.clearRect(0, 0, cv.width, cv.height);
    for (const b of this.bits) {
      if (b.life) {                                  // a spark of a firework: it slows down and fades
        b.life = Math.max(0, b.life - k / b.long); b.vx *= 0.95 ** k; b.vy = b.vy * 0.95 ** k + 0.02 * k;
        b.x += b.vx * k; b.y += b.vy * k;
        g.globalAlpha = Math.min(1, b.life * 1.6); g.fillStyle = b.c;
        g.beginPath(); g.arc(b.x, b.y, b.s * (0.5 + b.life * 0.5), 0, 7); g.fill(); g.globalAlpha = 1;
        continue;
      }
      b.vy = Math.min(b.vy + 0.16 * k, 4.2); b.vx *= 0.985 ** k;
      b.x += (b.vx + Math.sin(b.a) * 0.9) * k; b.y += b.vy * k; b.a += b.va * k;
      g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = b.c;
      if (b.leaf) { g.beginPath(); g.ellipse(0, 0, b.s, b.s * 0.5, 0, 0, 7); g.fill(); } else g.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66);
      g.restore();
    }
    this.bits = this.bits.filter(b => b.y < cv.height + 30 && b.life !== 0);
    if (this.bits.length) requestAnimationFrame(t => this.frame(t)); else { this.running = false; g.clearRect(0, 0, cv.width, cv.height); }
  },
};

/* ---------- island finished ---------- */
async function celebrate(sc, id, words, bearArt = ANIMAL_ART.bear(), next = 'map') {
  const firstTime = !Store.isDone(id);
  Store.finish(id);
  sc.resume = null;
  const box = sc.add(el('div', 'finale'), sc.root);
  const bear = el('div', 'finale-bear is-open', bearArt);
  const prizes = el('div', 'finale-prizes', [...new Set(words)].map((w, i) => `<span style="--i:${i}">${wordArt(w)}</span>`).join(''));
  box.append(prizes, bear);
  Sfx.cheer(); Confetti.burst(130);
  await sc.wait(700);
  await sc.lines(['Hooray! You did it!', 'Great job!']);
  const go = sc.add(button('round go', ICONS.play, 'Go on'), box);
  Sfx.pop();
  const stop = showHand(sc, go);
  await sc.guard(Promise.race([new Promise(r => { go.onclick = r; }), sleep(12000)]));
  stop();
  await Rest.pausePoint(sc);
  Game.go(next, { from: id, unlocked: firstTime });
}

/* ---------- gentle eye breaks ---------- */
const Rest = {
  open: false,
  init() {
    const r = Store.s.rest;
    if (Date.now() - r.at > 10 * 60000) r.used = 0;     // away for ten minutes counts as a break
    setInterval(() => {
      if (document.hidden || Pause.n || !Game.scene || Game.scene.name === 'title') return;
      const s = Store.s.rest;
      s.used++; s.at = Date.now();
      if (s.used % 10 === 0) Store.save();
      if (!this.due()) return;
      // Between questions when possible; at the latest 75 seconds later.
      const free = (['map', 'play', 'party'].includes(Game.scene.name) || PARTIES.some(p => p.id === Game.scene.name)) && !Game.scene.busy;
      if (free || s.used > Store.s.settings.rest * 60 + 75) this.show();
    }, 1000);
  },
  due() { const m = Store.s.settings.rest; return m > 0 && Store.s.rest.used >= m * 60; },
  async pausePoint(sc) { if (this.due()) await sc.guard(this.show()); },
  show() {
    if (this.open) return this.promise;
    this.open = true;
    Pause.on();
    const box = el('div', 'rest', `<div class="back">${SCENERY.night()}</div><div class="moon"><div class="moon-bear">${ANIMAL_ART.bear()}</div></div><div class="zzz"><b>z</b><b>z</b><b>z</b></div>`, { role: 'dialog', 'aria-label': 'Time to rest' });
    $('#app').append(box);
    const bear = $('.moon-bear', box);
    let closed = false;
    (async () => {
      await sleep(700);
      bear.classList.add('is-yawning'); Sfx.yawn();
      await sleep(1900);
      bear.classList.remove('is-yawning'); bear.classList.add('is-sleepy');
      if (!closed) await Voice.say("I'm sleepy. Let's rest our eyes.", { slow: true, force: true });
      if (!closed) await Voice.say('See you soon! Good night!', { slow: true, force: true });
    })();
    this.promise = new Promise(done => {
      setTimeout(() => {
        const b = button('round wake', PROPS.sun(), 'Wake up and play');
        box.append(b);
        b.onclick = () => {
          closed = true;
          Store.s.rest = { used: 0, at: Date.now() }; Store.save();
          this.open = false; box.remove(); Sfx.good();
          Pause.off(); done();
        };
      }, 6000);
    });
    return this.promise;
  },
};
