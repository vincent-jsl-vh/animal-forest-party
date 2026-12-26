'use strict';
// Speech (pre-baked voice MP3s with browser speechSynthesis fallback) and synthesised sound effects.

// While an overlay (parent panel, rest screen) is open, game speech and timers wait here.
const Pause = {
  n: 0, queue: [],
  on() { this.n++; Voice.stop(); Music.pause(true); },
  off() {
    if (!this.n || --this.n) return;
    Music.pause(false);
    const q = this.queue; this.queue = [];
    q.forEach(f => f());
    if (Game.scene && Game.scene.resume) Game.scene.resume();
  },
  gate() { return this.n ? new Promise(r => this.queue.push(r)) : Promise.resolve(); },
};

const Voice = {
  supported: 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window,
  VOICES: {
    us: { label: '甜美绘本 · Leda', role: 'Leda' },
    uk: { label: '俏皮小熊 · Puck', role: 'Puck' },
  },
  PROBE: 'Hello! Where is the duck?',
  // 10 ms silent 8 kHz 16-bit mono PCM WAV used to gesture-unlock the single reusable <audio> on iOS Safari.
  SILENT: 'data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  voices: [], bad: new Set(), missing: new Set(), cur: null, player: null, utterance: null,
  unlocked: false, unlocking: false, playingFile: false, token: 0,
  baked: { us: null, uk: null },       // null = unchecked, true = MP3 ready, false = missing
  probing: {}, fileFails: { us: 0, uk: 0 }, lastSource: null,

  init() {
    if (this.supported) {
      const load = () => { this.voices = speechSynthesis.getVoices() || []; };
      load();
      if (speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', load);
      else speechSynthesis.onvoiceschanged = load;
    }
    this.probe();
    if (typeof addEventListener === 'function') {
      // iOS Safari may require touchend/click (not only pointerdown) to activate HTMLMediaElement.
      const wake = () => { if (!this.unlocked) this.unlock(); };
      addEventListener('touchend', wake, true);
      addEventListener('click', wake, true);
      addEventListener('online', () => {
        this.missing.clear();
        this.fileFails = { us: 0, uk: 0 };
        if (this.baked.us === false) this.baked.us = null;
        if (this.baked.uk === false) this.baked.uk = null;
      });
      addEventListener('pagehide', () => this.stop());
    }
  },

  ensurePlayer() {
    if (!this.player && typeof Audio !== 'undefined') {
      const a = new Audio();
      a.preload = 'auto';
      a.setAttribute('playsinline', '');
      this.player = a;
    }
    return this.player;
  },

  // Unlock the single reusable <audio> inside a user gesture so async Voice.say() works on iOS/iPadOS Safari.
  unlock() {
    if (this.unlocked || this.unlocking || this.playingFile) return;
    const a = this.ensurePlayer();
    if (!a) return;
    const tok = ++this.token;
    this.unlocking = true;
    a.onloadedmetadata = a.onplaying = a.onended = a.onerror = a.onstalled = null;
    a.muted = false;
    a.src = this.SILENT;
    try {
      const p = a.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.unlocked = true;
          if (this.token === tok) {
            this.unlocking = false;
            try { a.pause(); } catch {}
          }
        }).catch(() => {
          if (this.token === tok) this.unlocking = false;
        });
      } else {
        this.unlocked = true;
        this.unlocking = false;
        try { a.pause(); } catch {}
      }
    } catch {
      if (this.token === tok) this.unlocking = false;
    }
  },

  accentOf(accent) {
    const a = accent || (typeof Store !== 'undefined' && Store.s && Store.s.settings ? Store.s.settings.accent : 'us');
    return a === 'uk' ? 'uk' : 'us';
  },

  // Must match slug(text) in tools/voices-gemini.py identically.
  slug(text) {
    const s = String(text);
    return s.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') + (s.endsWith('!') ? '!' : '');
  },

  file(text, accent) {
    const s = this.slug(text);
    return s ? `voice/${this.accentOf(accent)}/${s}.mp3` : '';
  },

  // "Say: red bus!" -> "Say:", "Red bus!". Only pauses are cut, so the pieces sound like the whole sentence.
  clauses(text) { return (text.match(/[^.!?:]+[.!?:]+/g) || [text]).map(t => cap(t.trim())); },

  // What to play for a sentence: its own recording, or its clauses when all of those are recorded.
  takes(text, accent) {
    const a = this.accentOf(accent), has = t => RECORDED[a].has(this.slug(t)) && !this.missing.has(this.file(t, a));
    const parts = has(text) ? [] : this.clauses(text);
    return parts.length > 1 && parts.every(has) ? parts : [text];
  },

  // Before a song: what is recorded is fetched, what is not goes to the browser voice at once. Both save the wait at the first note.
  prepare(texts) {
    const a = this.accentOf(), web = /^http/.test(location.protocol);
    for (const t of texts) {
      if (!RECORDED[a].has(this.slug(t))) this.missing.add(this.file(t, a));
      else if (web) fetch(this.file(t, a)).catch(() => {});
    }
  },

  hasBaked(accent) {
    return this.baked[this.accentOf(accent)] === true;
  },

  // Probe whether pre-baked MP3s exist for `accent`.
  // Uses HTTP HEAD on http(s):// (works on iOS Safari without user gesture); falls back to <audio> on file://.
  probe(accent) {
    const a = this.accentOf(accent);
    if (this.baked[a] !== null) return Promise.resolve(this.baked[a]);
    if (this.probing[a]) return this.probing[a];
    const url = this.file(this.PROBE, a);
    if (!url) { this.baked[a] = false; return Promise.resolve(false); }

    const probeAudio = () => {
      if (typeof Audio === 'undefined') return Promise.resolve(false);
      return new Promise(done => {
        let settled = false;
        const el = new Audio();
        el.preload = 'metadata';
        const finish = val => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          el.onloadedmetadata = el.oncanplay = el.onerror = null;
          try { el.pause(); el.removeAttribute('src'); el.load(); } catch {}
          done(val);
        };
        // Timeout stays indeterminate (null) so mobile preload throttling does not falsely mark files missing.
        const timer = setTimeout(() => finish(null), 3000);
        el.onloadedmetadata = () => finish(true);
        el.oncanplay = () => finish(true);
        el.onerror = () => finish(false);
        el.src = url;
        try { el.load(); } catch {}
      });
    };

    const probeHttp = () => {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 3000) : 0;
      const opts = ctrl ? { method: 'HEAD', signal: ctrl.signal } : { method: 'HEAD' };
      return fetch(url, opts).then(res => {
        if (res.ok) return true;
        if (res.status === 405 || res.status === 501) {
          const getOpts = ctrl ? { headers: { Range: 'bytes=0-0' }, signal: ctrl.signal } : { headers: { Range: 'bytes=0-0' } };
          return fetch(url, getOpts).then(r => {
            if (r.body && r.body.cancel) r.body.cancel().catch(() => {});
            return r.ok;
          });
        }
        return false;
      }).catch(err => {
        if (err && err.name === 'AbortError') return null;
        return probeAudio();
      }).finally(() => clearTimeout(timer));
    };

    const isFile = typeof location !== 'undefined' && location.protocol === 'file:';
    const run = (!isFile && typeof fetch === 'function') ? probeHttp() : probeAudio();
    this.probing[a] = run.then(val => {
      if (val !== null && this.baked[a] !== true) this.baked[a] = val;
      delete this.probing[a];
      return this.baked[a];
    });
    return this.probing[a];
  },

  english() { return this.voices.filter(v => /^en([-_]|$)/i.test(v.lang)); },

  choose(accent) {
    const want = this.accentOf(accent) === 'uk' ? /^en[-_]GB/i : /^en[-_]US/i;
    const score = v => {
      let n = want.test(v.lang) ? 100 : 0;
      if (/natural|neural|premium|enhanced/i.test(v.name)) n += 40;
      if (/\b(ana|maisie|jenny|aria|sonia|libby|samantha|ava|allison|kate|serena|martha)\b/i.test(v.name)) n += 20;
      if (/google/i.test(v.name)) n += 12;
      if (/multilingual/i.test(v.name)) n -= 15;
      if (/zira|hazel|susan/i.test(v.name)) n += 8;
      if (/\b(albert|bad news|bahh|bells|boing|bubbles|cellos|wobble|fred|good news|jester|organ|superstar|trinoids|whisper|zarvox|ralph|junior|kathy|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i.test(v.name)) n -= 60;
      return n;
    };
    return this.english().filter(v => !this.bad.has(v.voiceURI)).sort((a, b) => score(b) - score(a))[0] || null;
  },

  stop() {
    this.token++;
    this.unlocking = false;
    this.playingFile = false;
    if (this.player) {
      const a = this.player;
      a.onloadedmetadata = a.onplaying = a.onended = a.onerror = a.onstalled = null;
      try { a.pause(); } catch {}
    }
    const f = this.cur;
    this.cur = null;
    if (f) f(false);
    if (this.supported) speechSynthesis.cancel();
  },

  // Resolves true when the line was finished, false when something interrupted it.
  async say(text, o = {}) {
    const takes = this.takes(text, o.accent);
    if (takes.length > 1 && /^http/.test(location.protocol)) takes.slice(1).forEach(t => fetch(this.file(t, o.accent)).catch(() => {}));   // no wait between the pieces
    for (const t of takes) if (!(await this.play(t, o))) return false;
    return true;
  },

  // `fit`: the words of a song have this many seconds, whatever pace the parent has chosen.
  async play(text, { slow = false, pitch = 1.12, force = false, accent, fit = 0 } = {}) {
    while (!force && Pause.n) await Pause.gate();
    this.stop();
    const acc = this.accentOf(accent);
    const isSlow = Store.s.settings.rate === 'slow';
    const within = (v, low, high) => Math.min(high, Math.max(low, v));
    const synthRate = fit ? within(text.length * 0.07 / fit, 0.8, 1.3) : (isSlow ? 0.74 : 0.94) * (slow ? 0.78 : 1);
    let fileRate = isSlow ? (slow ? 0.82 : 0.86) : (slow ? 0.88 : 1);
    const guess = 400 + text.length * 70 / synthRate;
    const url = this.file(text, acc);
    const tryFile = !!url && !this.missing.has(url) && typeof Audio !== 'undefined' && !(this.baked[acc] === false && (this.fileFails[acc] || 0) >= 3);
    Music.duck(true);
    return new Promise(done => {
      let over = false, fellBack = false, loadTimer = 0, startTimer = 0, watchdog = 0, tries = 0, tok = 0;
      const active = () => !over && !fellBack && this.token === tok;
      const detachAudio = () => {
        if (!tok || this.token !== tok) return;
        this.playingFile = false;
        const a = this.player;
        if (!a) return;
        a.onloadedmetadata = a.onplaying = a.onended = a.onerror = a.onstalled = null;
        try { a.pause(); } catch {}
      };
      const finish = ok => {
        if (over) return;
        over = true;
        clearTimeout(loadTimer); clearTimeout(startTimer); clearTimeout(watchdog);
        detachAudio();
        if (this.cur === finish) this.cur = null;
        Music.duck(false);
        done(ok);
      };
      this.cur = finish;

      const paced = t0 => {
        clearTimeout(startTimer); clearTimeout(watchdog);
        const spent = t0 ? performance.now() - t0 : 0;
        if (spent > guess * 0.25) finish(true); else watchdog = setTimeout(finish, guess - spent, true);
      };

      const speakSynth = () => {
        if (over) return;
        this.lastSource = this.supported ? 'synth' : 'silent';
        if (!this.supported) { watchdog = setTimeout(finish, guess, true); return; }
        const speak = () => {
          if (over) return;
          const mine = ++tries, live = () => mine === tries && !over;
          const v = this.choose(acc);
          const u = new SpeechSynthesisUtterance(text);
          if (v) u.voice = v;
          u.lang = v ? v.lang.replace('_', '-') : (acc === 'uk' ? 'en-GB' : 'en-US');
          u.rate = synthRate; u.pitch = pitch;
          // Network voices can hang or fail offline: drop that voice and try the next one once.
          const nextVoice = () => {
            if (!live()) return;
            if (v && mine < 3) {
              this.bad.add(v.voiceURI);
              tries++;
              speechSynthesis.cancel();
              setTimeout(speak, 60);
            } else paced(0);
          };
          u.onstart = () => { if (live()) clearTimeout(startTimer); };
          const t0 = performance.now();
          // Without a usable voice some browsers "finish" at once; keep the pace of a spoken line.
          u.onend = () => { if (live()) paced(t0); };
          u.onerror = e => {
            if (!live()) return;
            if (e.error === 'interrupted' || e.error === 'canceled') finish(false);
            else if (e.error === 'not-allowed') paced(0);
            else nextVoice();
          };
          this.utterance = u;          // Chrome drops end events of collected utterances
          speechSynthesis.speak(u);
          clearTimeout(startTimer); clearTimeout(watchdog);
          startTimer = setTimeout(nextVoice, 2600);
          watchdog = setTimeout(() => live() && finish(true), guess * 2 + 3500);
        };
        setTimeout(speak, 40);         // cancel() then speak() in one tick is lost in Chrome
      };

      if (!tryFile) { speakSynth(); return; }

      const fallback = (countFail = false, markMissing = false) => {
        if (!active()) return;
        fellBack = true;
        if (countFail) this.fileFails[acc] = (this.fileFails[acc] || 0) + 1;
        if (markMissing && (typeof navigator === 'undefined' || navigator.onLine !== false)) this.missing.add(url);
        clearTimeout(loadTimer); clearTimeout(watchdog);
        detachAudio();
        speakSynth();
      };

      const applyRate = el => {
        el.preservesPitch = true;
        if ('webkitPreservesPitch' in el) el.webkitPreservesPitch = true;
        if ('mozPreservesPitch' in el) el.mozPreservesPitch = true;
        el.defaultPlaybackRate = fileRate;
        el.playbackRate = fileRate;
      };

      const a = this.ensurePlayer();
      if (!a) { speakSynth(); return; }
      tok = ++this.token;
      this.unlocking = false;
      this.playingFile = true;
      a.onloadedmetadata = a.onplaying = a.onended = a.onerror = a.onstalled = null;
      try { a.pause(); } catch {}
      a.muted = false;
      a.volume = 1;
      a.preload = 'auto';
      a.onloadedmetadata = () => {
        if (!active()) return;
        this.baked[acc] = true;
        this.fileFails[acc] = 0;
        this.missing.delete(url);
        if (fit && a.duration > 0) fileRate = within(a.duration / fit, 0.8, 1.32);
        applyRate(a);
        if (Number.isFinite(a.duration) && a.duration > 0) {
          clearTimeout(watchdog);
          watchdog = setTimeout(() => { if (active()) finish(true); }, Math.max(2500, Math.ceil((a.duration / fileRate) * 1000) + 3500));
        }
      };
      a.onplaying = () => {
        if (!active()) return;
        clearTimeout(loadTimer);
        if (Math.abs(a.playbackRate - fileRate) > 0.001) applyRate(a);
        this.unlocked = true;
        this.lastSource = 'file';
        this.baked[acc] = true;
        this.fileFails[acc] = 0;
        this.missing.delete(url);
      };
      a.onended = () => {
        if (!active()) return;
        finish(true);
      };
      a.onerror = () => {
        if (!active()) return;
        const missing = !a.error || a.error.code === 4;
        fallback(true, missing);
      };
      a.src = url;
      applyRate(a);
      loadTimer = setTimeout(() => fallback(false, false), 4500);
      watchdog = setTimeout(() => { if (active()) finish(true); }, guess * 2 + 4500);
      try {
        const p = a.play();
        if (p && typeof p.catch === 'function') {
          p.catch(err => {
            if (!active()) return;
            if (err && err.name === 'NotAllowedError') {
              this.unlocked = false;
              fallback(false, false);
            } else if (err && err.name === 'AbortError') {
              fallback(false, false);
            } else {
              fallback(true, !!(err && err.name === 'NotSupportedError'));
            }
          });
        }
      } catch {
        fallback(true, false);
      }
    });
  },
};

const Sfx = {
  ctx: null, out: null, noiseBuf: null,

  unlock() {
    Voice.unlock();
    if (!this.ctx) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      const c = this.ctx = new A();
      const comp = c.createDynamicsCompressor();
      this.out = c.createGain(); this.out.gain.value = 0.7;
      this.out.connect(comp); comp.connect(c.destination);
      const b = this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  },

  env(node, t, a, v, d, dest) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    node.connect(g); g.connect(dest || this.out);
    return g;
  },
  // curve: list of [seconds, frequency]
  tone(curve, { type = 'sine', at = 0, a = 0.006, d = 0.3, v = 0.3, filters = [], vib = 0, vibHz = 6, dest } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator();
    if (typeof curve === 'number') curve = [[0, curve]];
    o.type = type;
    o.frequency.setValueAtTime(curve[0][1], t);
    for (const [s, f] of curve.slice(1)) o.frequency.exponentialRampToValueAtTime(f, t + s);
    if (vib) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = vibHz; lg.gain.value = vib;
      l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + a + d + 0.1);
    }
    const end = t + a + d + 0.05;
    if (!filters.length) this.env(o, t, a, v, d, dest);
    for (const [ft, f, q, gain] of filters) {
      const b = c.createBiquadFilter();
      b.type = ft; b.frequency.value = f; b.Q.value = q;
      o.connect(b); this.env(b, t, a, v * (gain || 1), d, dest);
    }
    o.start(t); o.stop(end);
  },
  noise({ at = 0, a = 0.004, d = 0.1, v = 0.2, type = 'bandpass', f = 2000, q = 1, dest } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + at, n = c.createBufferSource(), b = c.createBiquadFilter();
    n.buffer = this.noiseBuf; n.loop = true;
    b.type = type; b.frequency.value = f; b.Q.value = q;
    n.connect(b); this.env(b, t, a, v, d, dest);
    n.start(t, Math.random() * 0.8); n.stop(t + a + d + 0.05);
  },
  marimba(f, at = 0, v = 0.34, dest) {
    this.tone(f, { at, d: 0.42, v, dest });
    this.tone(f * 3.93, { at, d: 0.09, v: v * 0.28, dest });
  },

  pop() { this.tone([[0, 380], [0.07, 900]], { d: 0.09, v: 0.3 }); },
  tap() { this.marimba(660, 0, 0.2); },
  camera() { this.noise({ d: 0.04, v: 0.3, f: 3200 }); this.noise({ at: 0.09, d: 0.06, v: 0.24, f: 2100 }); this.tone([[0, 1500], [0.05, 900]], { type: 'square', d: 0.05, v: 0.05 }); },
  knock() { [0, 0.2, 0.4].forEach(at => { this.tone([[0, 260], [0.06, 150]], { type: 'triangle', at, d: 0.1, v: 0.42 }); this.noise({ at, d: 0.03, v: 0.14, f: 900 }); }); },
  rain() { this.noise({ a: 0.5, d: 3, v: 0.07, f: 3600, q: 0.4 }); for (let i = 0; i < 14; i++) this.tone([[0, 900 + Math.random() * 700], [0.05, 500]], { at: 0.3 + i * 0.19 + Math.random() * 0.1, d: 0.06, v: 0.07 }); },
  whoosh() { this.noise({ a: 0.12, d: 0.22, v: 0.1, f: 900, q: 0.8 }); },
  soft() { this.marimba(330, 0, 0.2); this.marimba(294, 0.13, 0.17); },
  good() { [523, 659, 784, 1047].forEach((f, i) => this.marimba(f, i * 0.085, 0.3)); },
  sparkle() { [1319, 1568, 1976, 2349, 2637].forEach((f, i) => this.tone(f, { at: i * 0.055, d: 0.32, v: 0.1 })); },
  crunch() {
    [0, 0.24, 0.48].forEach(at => {
      this.noise({ at, d: 0.07, v: 0.4, f: 1700, q: 0.7 });
      this.noise({ at: at + 0.035, d: 0.05, v: 0.26, f: 3400, q: 1 });
    });
  },
  clunk() { this.tone([[0, 210], [0.09, 120]], { type: 'triangle', d: 0.14, v: 0.4 }); this.noise({ d: 0.05, v: 0.16, f: 700 }); },
  splash() { this.noise({ a: 0.02, d: 0.35, v: 0.13, f: 1100, q: 0.6 }); this.tone([[0, 300], [0.12, 720]], { at: 0.05, d: 0.12, v: 0.12 }); },
  creak() { this.tone([[0, 150], [0.35, 330]], { type: 'sawtooth', a: 0.05, d: 0.35, v: 0.07, filters: [['bandpass', 800, 5]] }); },
  clap(n = 26, long = 1.3) { for (let i = 0; i < n; i++) this.noise({ at: Math.random() * long, d: 0.035, v: 0.1 + Math.random() * 0.08, f: 1100 + Math.random() * 900, q: 1.6 }); },
  cheer() {
    this.clap();
    this.noise({ a: 0.25, d: 1.1, v: 0.045, f: 1300, q: 0.5 });
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.marimba(f, i * 0.12, 0.26));
  },
  yawn() { this.tone([[0, 240], [0.5, 400], [1.5, 150]], { type: 'triangle', a: 0.3, d: 1.3, v: 0.16, vib: 5, vibHz: 4 }); },

  bubble(i = 0) { this.tone([[0, 420 + i * 70], [0.09, 980 + i * 90]], { d: 0.1, v: 0.24 }); this.noise({ d: 0.06, v: 0.05, f: 2600 }); },
  sneeze() { this.tone([[0, 300], [0.12, 620]], { type: 'triangle', a: 0.05, d: 0.12, v: 0.16 }); this.noise({ at: 0.16, a: 0.01, d: 0.34, v: 0.4, f: 2400, q: 0.5 }); this.tone([[0, 520], [0.25, 190]], { type: 'triangle', at: 0.16, d: 0.26, v: 0.22 }); },
  vehicle(w) {
    const S = 'sawtooth', horn = (f, at, d) => [1, 1.26].forEach(k => this.tone(f * k, { type: S, at, a: 0.02, d, v: 0.2, filters: [['lowpass', 1500, 1]] }));
    if (w === 'car') { horn(440, 0, 0.13); horn(440, 0.24, 0.22); }
    else if (w === 'bus') { horn(262, 0, 0.42); this.noise({ at: 0.55, a: 0.02, d: 0.3, v: 0.1, f: 3200, q: 0.6 }); }
    else if (w === 'train') {
      [523, 659, 784].forEach(f => { this.tone(f, { type: 'triangle', a: 0.05, d: 0.3, v: 0.12 }); this.tone(f, { type: 'triangle', at: 0.42, a: 0.05, d: 0.5, v: 0.12 }); });
      [0.95, 1.15, 1.35, 1.55].forEach(at => this.noise({ at, a: 0.01, d: 0.13, v: 0.26, f: 900, q: 0.7 }));
    } else if (w === 'boat') { this.tone([[0, 128], [0.8, 122]], { type: S, a: 0.08, d: 0.8, v: 0.5, filters: [['lowpass', 520, 1]] }); this.noise({ at: 0.6, a: 0.2, d: 0.7, v: 0.08, f: 900, q: 0.5 }); }
    else { this.tone([[0, 105], [0.5, 150], [1.3, 230]], { type: S, a: 0.25, d: 1.1, v: 0.28, vib: 9, vibHz: 28, filters: [['lowpass', 900, 1]] }); this.noise({ a: 0.5, d: 0.9, v: 0.07, f: 1500, q: 0.4 }); }
  },
  // The sound that belongs to a word.
  word(w) { const k = kindOf(w), f = { animal: 'animal', vehicle: 'vehicle', sea: 'sea', feeling: 'feeling' }[k]; if (f) this[f](w); else this.sparkle(); },

  sea(w) {
    if (w === 'whale') { this.tone([[0, 150], [0.5, 310], [1.1, 210], [1.7, 120]], { a: 0.2, d: 1.5, v: 0.34, vib: 7, vibHz: 5 }); this.tone([[0, 300], [0.5, 620], [1.1, 420], [1.7, 240]], { a: 0.25, d: 1.4, v: 0.08, vib: 12, vibHz: 5 }); }
    else if (w === 'dolphin') { [0, 0.07, 0.13, 0.19, 0.24, 0.29].forEach(at => this.noise({ at, d: 0.02, v: 0.22, f: 4200, q: 3 })); this.tone([[0, 1200], [0.16, 2500], [0.34, 1500]], { at: 0.4, a: 0.03, d: 0.32, v: 0.13 }); this.tone([[0, 1400], [0.2, 2900]], { at: 0.8, a: 0.03, d: 0.24, v: 0.12 }); }
    else if (w === 'crab') [0, 0.16, 0.42, 0.58].forEach(at => { this.noise({ at, d: 0.035, v: 0.36, f: 1900, q: 2 }); this.tone([[0, 900], [0.03, 500]], { type: 'triangle', at, d: 0.04, v: 0.2 }); });
    else if (w === 'octopus') [0, 0.12, 0.22, 0.36, 0.46, 0.6].forEach((at, i) => this.tone([[0, 300 + i * 60], [0.09, 760 + i * 80]], { at, d: 0.1, v: 0.2 }));
    else { this.splash(); this.tone([[0, 240], [0.2, 330], [0.5, 220]], { type: 'triangle', at: 0.4, a: 0.05, d: 0.45, v: 0.2 }); }
  },
  feeling(w) {
    if (w === 'happy') [0, 0.14, 0.28, 0.42].forEach((at, i) => this.tone([[0, 620 + (i % 2) * 130], [0.09, 460]], { type: 'triangle', at, a: 0.01, d: 0.1, v: 0.26 }));
    else if (w === 'sad') this.tone([[0, 440], [0.35, 392], [0.9, 247]], { type: 'triangle', a: 0.08, d: 0.95, v: 0.22, vib: 7, vibHz: 5 });
    else if (w === 'angry') [0, 0.42].forEach(at => this.tone([[0, 120], [0.12, 165], [0.34, 105]], { type: 'sawtooth', at, a: 0.03, d: 0.34, v: 0.4, vib: 18, vibHz: 28, filters: [['lowpass', 700, 1]] }));
    else if (w === 'sleepy') this.yawn();
    else this.tone([[0, 520], [0.2, 660], [0.8, 480]], { type: 'triangle', a: 0.05, d: 0.85, v: 0.2, vib: 45, vibHz: 13 });
  },
  pull(i = 0) { this.tone([[0, 160 + i * 40], [0.22, 260 + i * 60]], { type: 'sawtooth', a: 0.03, d: 0.22, v: 0.1, filters: [['bandpass', 700, 3]] }); this.noise({ d: 0.16, v: 0.1, f: 700, q: 0.7 }); },
  match() { this.noise({ a: 0.02, d: 0.28, v: 0.16, f: 3000, q: 0.5 }); this.tone([[0, 500], [0.2, 900]], { at: 0.05, d: 0.18, v: 0.08 }); },
  puff() { this.noise({ a: 0.04, d: 0.3, v: 0.2, f: 900, q: 0.5 }); },
  // A quiet firework: it whistles up and rustles, without a bang.
  firework() { this.tone([[0, 420], [0.3, 1100]], { a: 0.05, d: 0.26, v: 0.05 }); this.noise({ at: 0.3, a: 0.02, d: 0.5, v: 0.06, f: 2600, q: 0.4 }); [1319, 1760, 2093, 2637].forEach((f, i) => this.tone(f, { at: 0.34 + i * 0.07, d: 0.5, v: 0.045 })); },
  // One line of the birthday song (four in all), three seconds long. The melody is in the public domain.
  birthday(k) {
    const G = 392, A = 440, B = 494, C = 523, D = 587, E = 659, F = 698, H = 784, time = [0, 0.375, 0.5, 1, 1.5, 2, 2.5];
    const line = [[G, G, A, G, C, B], [G, G, A, G, D, C], [G, G, H, E, C, B, A], [F, F, E, C, D, C]][k];
    line.forEach((f, i) => this.marimba(f, time[i], 0.26));
    [[131, 131, 196], [196, 196, 131], [131, 131, 175], [175, 131, 131]][k].forEach((f, i) => { const at = 0.5 + i * 0.75; this.tone(f, { type: 'triangle', at, d: 0.4, v: 0.15 }); });
  },
  // One note of a band instrument.
  note(kind, f, at = 0, v = 1, dest) {
    if (kind === 'drum') {
      if (f < 1) { this.tone([[0, 150], [0.12, 55]], { at, d: 0.2, v: 0.5 * v, dest }); return; }
      this.noise({ at, d: 0.1, v: 0.2 * v, f: 1900, q: 0.6, dest }); this.tone([[0, 240], [0.05, 170]], { type: 'triangle', at, d: 0.09, v: 0.2 * v, dest });
    } else if (kind === 'piano') { this.tone(f, { type: 'triangle', at, d: 0.55, v: 0.2 * v, dest }); this.tone(f * 2, { at, d: 0.25, v: 0.07 * v, dest }); }
    else if (kind === 'guitar') { this.tone(f, { type: 'sawtooth', at, a: 0.004, d: 0.42, v: 0.16 * v, filters: [['lowpass', Math.min(2400, f * 5), 1]], dest }); this.tone(f, { type: 'triangle', at, d: 0.3, v: 0.12 * v, dest }); }
    else if (kind === 'trumpet') this.tone([[0, f * 0.97], [0.04, f]], { type: 'sawtooth', at, a: 0.035, d: 0.26, v: 0.17 * v, vib: f * 0.008, vibHz: 6, filters: [['lowpass', 1900, 1.4]], dest });
    else { this.tone(f, { at, d: 0.7, v: 0.13 * v, dest }); this.tone(f * 2.76, { at, d: 0.2, v: 0.05 * v, dest }); }
  },
  solo(kind) {
    const hz = Music.hz.bind(Music), run = (l, step, v = 1.3) => l.split(' ').forEach((n, i) => n !== '.' && this.note(kind, hz(n), i * step, v));
    if (kind === 'drum') [0, 1, 1, 0, 1, 0, 1, 1].forEach((f, i) => this.note(kind, f, i * 0.13, 1.2));
    else if (kind === 'piano') run('C4 E4 G4 C5 G4 E4 C4', 0.12);
    else if (kind === 'guitar') run('E3 A3 C4 E4 . C4 E4 A4', 0.11, 1.5);
    else if (kind === 'trumpet') run('G4 . C5 C5 C5 . E5 . C5', 0.12, 1.2);
    else run('C6 G5 E6 C6 G6 E6 C7', 0.1, 1.2);
  },
  cork() { this.tone([[0, 220], [0.06, 1100]], { d: 0.09, v: 0.45 }); this.noise({ d: 0.05, v: 0.2, f: 900 }); },

  animal(w) {
    const S = 'sawtooth';
    if (w === 'pig') {
      [0, 0.27, 0.5].forEach((at, i) => {
        this.tone([[0, 190], [0.08, 330 + i * 20], [0.17, 180]], { type: S, at, a: 0.02, d: 0.17, v: 0.5, vib: 40, vibHz: 42, filters: [['bandpass', 800, 3], ['bandpass', 1900, 5, 0.6]] });
        this.noise({ at, d: 0.12, v: 0.07, f: 1200 });
      });
      return;
    }
    if (w === 'lion') { this.tone([[0, 92], [0.25, 150], [0.7, 128], [1.2, 70]], { type: S, a: 0.12, d: 1.1, v: 0.55, vib: 16, vibHz: 24, filters: [['lowpass', 620, 2], ['bandpass', 1100, 3, 0.4]] }); this.noise({ a: 0.15, d: 0.9, v: 0.12, f: 500, q: 0.6 }); return; }
    if (w === 'monkey') { [0, 0.2, 0.4, 0.58].forEach((at, i) => this.tone([[0, 420 + i * 60], [0.07, 820 + i * 70], [0.15, 460]], { at, type: 'triangle', a: 0.015, d: 0.15, v: 0.36, filters: [['bandpass', 1000, 2]] })); return; }
    if (w === 'elephant') { this.tone([[0, 330], [0.15, 620], [0.55, 560], [0.95, 720], [1.15, 420]], { type: S, a: 0.05, d: 1.1, v: 0.34, vib: 26, vibHz: 19, filters: [['bandpass', 1100, 2], ['bandpass', 2400, 4, 0.5]] }); return; }
    if (w === 'panda') { this.tone([[0, 300], [0.1, 420], [0.3, 280]], { type: S, a: 0.03, d: 0.3, v: 0.3, vib: 18, vibHz: 13, filters: [['bandpass', 760, 3]] }); [0.5, 0.72, 0.94].forEach(at => this.noise({ at, d: 0.07, v: 0.2, f: 1800, q: 1.4 })); return; }
    if (w === 'zebra') { [0, 0.24, 0.48].forEach((at, i) => this.tone([[0, 700 - i * 40], [0.07, 1080 - i * 50], [0.19, 520]], { type: S, at, a: 0.02, d: 0.18, v: 0.32, vib: 34, vibHz: 22, filters: [['bandpass', 1500, 3]] })); return; }
    if (w === 'cow') { this.tone([[0, 125], [0.3, 178], [0.9, 160], [1.3, 112]], { type: S, a: 0.14, d: 1.15, v: 0.5, vib: 3, filters: [['lowpass', 560, 2], ['bandpass', 1050, 5, 0.35]] }); return; }
    if (w === 'sheep') { this.tone([[0, 390], [0.12, 440], [0.75, 370]], { type: S, a: 0.04, d: 0.75, v: 0.34, vib: 38, vibHz: 9, filters: [['bandpass', 1050, 3], ['bandpass', 2300, 5, 0.6]] }); return; }
    if (w === 'horse') { this.tone([[0, 640], [0.12, 1150], [0.5, 800], [1.05, 380]], { type: S, a: 0.05, d: 1, v: 0.3, vib: 75, vibHz: 12, filters: [['bandpass', 1500, 2], ['bandpass', 2800, 4, 0.5]] }); return; }
    if (w === 'hen') {
      [0, 0.17, 0.34].forEach(at => this.tone([[0, 520], [0.04, 760], [0.09, 470]], { type: S, at, a: 0.008, d: 0.09, v: 0.42, filters: [['bandpass', 1300, 4]] }));
      this.tone([[0, 560], [0.12, 980], [0.36, 620]], { type: S, at: 0.52, a: 0.03, d: 0.34, v: 0.42, vib: 24, vibHz: 14, filters: [['bandpass', 1450, 4]] });
      return;
    }
    if (w === 'cat') {
      this.tone([[0, 430], [0.18, 780], [0.4, 700], [0.75, 400]], { type: S, a: 0.09, d: 0.66, v: 0.3, vib: 14, filters: [['bandpass', 1150, 3], ['bandpass', 2500, 5, 0.5]] });
    } else if (w === 'dog') {
      [0, 0.3].forEach(at => {
        this.tone([[0, 330], [0.05, 420], [0.16, 170]], { type: S, at, a: 0.012, d: 0.16, v: 0.5, filters: [['lowpass', 1300, 1]] });
        this.noise({ at, d: 0.09, v: 0.14, f: 900 });
      });
    } else if (w === 'duck') {
      [0, 0.23, 0.44].forEach((at, i) => this.tone([[0, 330 - i * 14], [0.15, 235]], { type: S, at, a: 0.014, d: 0.15, v: 0.6, filters: [['bandpass', 1250, 6], ['bandpass', 2600, 8, 0.6]] }));
    } else if (w === 'bear') {
      this.tone([[0, 105], [0.25, 135], [0.8, 78]], { type: S, a: 0.1, d: 0.72, v: 0.6, vib: 22, vibHz: 27, filters: [['lowpass', 620, 1]] });
    } else if (w === 'rabbit') {
      [0, 0.17, 0.42].forEach((at, i) => this.tone([[0, 920 + i * 130], [0.07, 1650], [0.13, 1250]], { at, d: 0.11, v: 0.17 }));
      [0.05, 0.32].forEach(at => this.tone([[0, 180], [0.12, 420]], { at: at + 0.35, d: 0.12, v: 0.14 }));
    }
  },
};

// Small original tunes, one for each party.
const Music = {
  on: false, bus: null, step: 0, next: 0, timer: 0, ducked: false, paused: false,
  LEAD: 'E4 . G4 A4 G4 . E4 . C4 . E4 G4 E4 . D4 . F4 . A4 C5 A4 . F4 . D4 . G4 A4 B4 . G4 . C5 . A4 G4 E4 . G4 . A4 . F4 A4 C5 . A4 . G4 E4 D4 E4 G4 . B4 D5 C5 . G4 E4 C4 . . .'.split(' '),
  BASS: ['C3', 'C3', 'F3', 'G3', 'C3', 'F3', 'G3', 'C3'],
  song: 'forest', parts: new Set(),               // `parts`: the instruments that play in the band
  SONGS: {
    // treehouse: marimba
    forest: { beat: 0.19, step(m, s, at) {
      const i = s % m.LEAD.length, n = m.LEAD[i], root = m.hz(m.BASS[i >> 3]);
      if (n !== '.') Sfx.marimba(m.hz(n), at, 0.26, m.bus);
      if (i % 4 === 0) Sfx.tone(root, { type: 'triangle', at, d: 0.3, v: 0.26, dest: m.bus });
      if (i % 4 === 2) Sfx.tone(root * 1.5, { type: 'triangle', at, d: 0.18, v: 0.15, dest: m.bus });
      if (i % 2) Sfx.noise({ at, d: 0.04, v: 0.05, type: 'highpass', f: 6000, dest: m.bus });
    } },
    // beach: plucked strings over a swaying bass
    beach: { beat: 0.165,
      lead: 'G4 . B4 D5 . D5 B4 . C5 . E5 . D5 . B4 . A4 . C5 E5 . E5 C5 . D5 . F5 . D5 B4 G4 . G4 . B4 D5 . G5 D5 . E5 . C5 . G5 . E5 . D5 . C5 B4 . A4 B4 . G4 . B4 . G4 . . .'.split(' '),
      bass: ['G3', 'C3', 'A3', 'D3', 'G3', 'C3', 'D3', 'G3'],
      step(m, s, at) {
        const i = s % 64, n = this.lead[i], root = m.hz(this.bass[i >> 3]);
        if (n !== '.') Sfx.note('guitar', m.hz(n), at, 1.35, m.bus);
        if ([0, 3, 6].includes(i % 8)) Sfx.tone(root / (root > 180 ? 2 : 1), { type: 'triangle', at, d: 0.28, v: 0.26, dest: m.bus });
        Sfx.noise({ at, d: 0.035, v: [0.07, 0.03, 0.03, 0.06][i % 4], type: 'highpass', f: 5200, dest: m.bus });
      } },
    // clouds: every animal on the stage adds its instrument
    band: { beat: 0.2,
      chords: [['C4', 'E4', 'G4'], ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4'], ['G3', 'B3', 'D4']],
      horn: 'G4 . . E4 G4 . C5 . A4 . . E4 A4 . C5 . F4 . A4 . C5 . A4 . G4 . B4 . D5 . . .'.split(' '),
      step(m, s, at) {
        const i = s % 32, c = this.chords[i >> 3].map(n => m.hz(n)), k = i % 8, on = p => m.parts.has(p);
        if (k % 4 === 0) Sfx.tone(c[0] / 2, { type: 'triangle', at, d: 0.2, v: 0.16, dest: m.bus });
        if (on('drum')) { if (k === 0 || k === 3 || k === 4) Sfx.note('drum', 0, at, 0.8, m.bus); if (k === 2 || k === 6) Sfx.note('drum', 1, at, 0.8, m.bus); }
        if (on('piano') && (k === 0 || k === 3 || k === 6)) c.forEach(f => Sfx.note('piano', f, at, 0.6, m.bus));
        if (on('guitar')) Sfx.note('guitar', c[[0, 1, 2, 1, 0, 2, 1, 2][k]] * (k > 3 ? 1 : 0.5), at, 0.75, m.bus);
        if (on('trumpet') && this.horn[i] !== '.') Sfx.note('trumpet', m.hz(this.horn[i]), at, 0.75, m.bus);
        if (on('bells') && (k % 2 === 1)) Sfx.note('bells', c[(i >> 1) % 3] * 4, at, 0.55, m.bus);
      } },
    // stars: a slow music box
    night: { beat: 0.34,
      lead: 'E5 . . D5 C5 . G4 . . . A4 . C5 . . . F5 . . E5 D5 . A4 . . . B4 . D5 . . . E5 . . G5 E5 . C5 . . . A4 . F5 . . . E5 . D5 . C5 . B4 . C5 . . . . . . .'.split(' '),
      bass: ['C3', 'A3', 'F3', 'G3', 'C3', 'F3', 'G3', 'C3'],
      step(m, s, at) {
        const i = s % 64, n = this.lead[i], root = m.hz(this.bass[i >> 3]);
        if (n !== '.') Sfx.note('bells', m.hz(n), at, 1.1, m.bus);
        if (i % 2 === 0) Sfx.tone(root * [1, 1.5, 2, 1.5][i % 8 >> 1], { at, a: 0.02, d: 0.7, v: 0.1, dest: m.bus });
      } },
  },
  hz(n) {
    const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[n[0]];
    return 440 * 2 ** ((semis + (n[1] === '#') + (n[n.length - 1] - 4) * 12 - 9) / 12);
  },
  start(song = 'forest') {
    this.song = song;
    if (this.on || !Sfx.ctx) return;
    this.on = true; this.step = 0; this.next = Sfx.ctx.currentTime + 0.08;
    this.bus = Sfx.ctx.createGain();
    this.bus.connect(Sfx.out);
    this.level();
    this.timer = setInterval(() => this.fill(), 60);
  },
  stop() {
    if (!this.on) return;
    this.on = false; clearInterval(this.timer);
    this.bus.gain.setTargetAtTime(0, Sfx.ctx.currentTime, 0.15);
  },
  level() {
    if (this.bus) this.bus.gain.setTargetAtTime(this.paused ? 0 : this.ducked ? 0.22 : 0.75, Sfx.ctx.currentTime, 0.08);
  },
  duck(v) { this.ducked = v; if (this.on) this.level(); },
  pause(v) { this.paused = v; if (this.on) this.level(); },
  fill() {
    const c = Sfx.ctx, song = this.SONGS[this.song];
    if (this.next < c.currentTime - 1) this.next = c.currentTime + 0.05;   // back from a sleeping tab
    while (this.next < c.currentTime + 0.25) {
      song.step(this, this.step, Math.max(0, this.next - c.currentTime));
      this.next += song.beat; this.step++;
    }
  },
};
