'use strict';
// Listening to the child. Always resolves, never blocks the game:
//   1. in the voice cave: try to match the word with the browser's speech recognition,
//   2. measure loudness, so any clear voice counts (the other islands do only this),
//   3. no microphone at all -> state 'none' and the game switches to tapping along.

const Mic = {
  state: 'unknown',          // unknown | ok | none
  stream: null, analyser: null, source: null, recogniserDead: false,
  // A page opened by double click may be asked again for every new recording,
  // so there the allowed microphone stays with the page and is only muted in between.
  keep: location.protocol === 'file:',

  get ios() { return /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1); },
  get android() { return /Android/i.test(navigator.userAgent); },
  get Recogniser() {
    if (Store.s.settings.mic !== 'smart' || this.recogniserDead || this.ios) return null;
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  },

  // granted | denied | prompt, without asking anybody.
  async permission() {
    try { return (await navigator.permissions.query({ name: 'microphone' })).state; } catch { return 'prompt'; }
  },
  // Was the microphone allowed before? The birthday candles only listen then, and never ask.
  async allowed() {
    if (Store.s.settings.mic === 'off') return false;
    return !!(this.stream && this.stream.active) || (await this.permission()) === 'granted';
  },
  // How the child can answer right now: 'ok' listens at once, 'ask' needs a touch because the browser will ask, 'none' taps along.
  async way() {
    if (Store.s.settings.mic === 'off' || this.state === 'none' || !navigator.mediaDevices) return 'none';
    if (this.state === 'ok') return 'ok';
    return { granted: 'ok', denied: 'none' }[await this.permission()] || 'ask';
  },
  tune(raw) { return { echoCancellation: !raw, noiseSuppression: !raw, autoGainControl: !raw }; },

  // `raw` keeps the sound of blowing, which noise suppression would remove.
  async open(raw = false) {
    if (Store.s.settings.mic === 'off') return false;
    if (this.stream && this.stream.active) {
      for (const t of this.stream.getTracks()) { t.enabled = true; if (this.keep) t.applyConstraints(this.tune(raw)).catch(() => {}); }
      return true;
    }
    const md = navigator.mediaDevices, asker = Game.scene;
    let answered = false;
    if (!md || !md.getUserMedia) { this.state = 'none'; return false; }
    const ask = md.getUserMedia({ audio: this.tune(raw) })
      .then(stream => {
        answered = true;
        this.stream = stream;
        this.state = 'ok';
        Sfx.unlock();
        if (Sfx.ctx) {
          this.source = Sfx.ctx.createMediaStreamSource(stream);
          this.analyser = Sfx.ctx.createAnalyser();
          this.analyser.fftSize = 1024;
          this.source.connect(this.analyser);
        }
        if (Game.scene !== asker) this.close();          // answered after leaving the scene
        return true;
      })
      .catch(() => { answered = true; this.state = 'none'; return false; });
    // An unanswered permission prompt must not hold the child up, and it comes only once.
    return Promise.race([ask, sleep(15000).then(() => { if (!answered) this.state = 'none'; return false; })]);
  },

  // Resolves true as soon as somebody blows for a moment, false when cancelled or without a microphone.
  async blow(cancelled) {
    if (!(await this.allowed()) || !(await this.open(true)) || !this.analyser) return false;
    const buf = new Float32Array(this.analyser.fftSize);
    let floor = 0.01, strong = 0, n = 0;
    while (!cancelled() && this.analyser) {
      await sleep(40);
      if (!this.analyser) break;
      this.analyser.getFloatTimeDomainData(buf);
      const rms = Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length);
      if (++n < 8) { floor = Math.max(floor, Math.min(0.05, rms)); continue; }
      strong = rms > Math.max(0.05, floor * 3) ? strong + 1 : Math.max(0, strong - 1);
      if (strong >= 6) { this.close(); return true; }
    }
    this.close();
    return false;
  },

  close(forGood = false) {
    if (this.keep && !forGood && this.stream && this.stream.active) { this.stream.getTracks().forEach(t => { t.enabled = false; }); return; }
    if (this.source) this.source.disconnect();
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    this.stream = this.source = this.analyser = null;
  },

  // Which of the words was heard? The word itself wins over what only sounds like it.
  // While the child is still talking, only the word itself counts when there are several to choose from.
  which(words, said, final) {
    const parts = [said, ...said.split(/[^a-z0-9]+/)];
    const near = words.map(w => [w, parts.includes(w) ? 0 : 1 + (SAYABLE[w] || []).findIndex(x => parts.includes(x))])
      .filter(([w, n]) => parts.includes(w) || (n > 0 && (final || words.length === 1)));
    return near.length ? near.sort((a, b) => a[1] - b[1])[0][0] : '';
  },

  // -> {voiced, matched}; `matched` is the word that was understood. `word` may be a list to choose from.
  // cancelled() lets the scene stop listening early.
  async listen(word, { onLevel = () => {}, cancelled = () => false, maxMs = 5200, recognise = true } = {}) {
    const R = recognise ? this.Recogniser : null;
    // Android gives the microphone to one consumer only.
    if (R && this.android) {
      this.close(true);
      const r = await this.recognise(R, word, { onLevel, cancelled, maxMs });
      if (!r.failed) return r;
    }
    if (!(await this.open()) || !this.analyser) return { voiced: false, matched: false, noMic: true };

    let heard = null, stopRecogniser = () => {};
    if (R && !this.android) {
      this.recognise(R, word, { cancelled, maxMs, onStop: f => { stopRecogniser = f; } }).then(r => { heard = r; });
    }
    const buf = new Float32Array(this.analyser.fftSize);
    const t0 = performance.now();
    let last = t0, floor = 0.006, loud = 0, quietSince = 0, voiced = false, matched = false;
    while (!cancelled()) {
      await sleep(40);
      const now = performance.now(), dt = now - last, t = now - t0;
      last = now;
      this.analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      const rms = Math.sqrt(sum / buf.length);
      if (t < 280) { floor = Math.max(0.004, Math.min(0.03, floor * 0.6 + rms * 0.4)); continue; }
      const talking = rms > Math.max(0.016, floor * 2.6);
      onLevel(Math.min(1, rms * 9));
      if (talking) { loud += dt; quietSince = 0; } else if (!quietSince) quietSince = now;
      if (loud > 170) voiced = true;
      if (heard && heard.matched) { matched = heard.matched; voiced = true; break; }
      // Give the recogniser a moment after the child stops talking.
      const patience = R && !heard ? 1500 : 450;
      if (voiced && quietSince && now - quietSince > patience) break;
      if (t > maxMs) break;
    }
    stopRecogniser();
    onLevel(0);
    if (this.ios) this.close();        // iOS plays speech through the quiet earpiece while recording
    return { voiced, matched };
  },

  recognise(R, word, { onLevel = () => {}, cancelled, maxMs, onStop = () => {} }) {
    return new Promise(done => {
      let over = false, voiced = false, rec;
      const finish = r => {
        if (over) return;
        over = true;
        clearTimeout(timer); clearInterval(poll);
        try { rec.abort(); } catch { /* not started */ }
        onLevel(0);
        done(r);
      };
      const timer = setTimeout(() => finish({ voiced, matched: false }), maxMs + 1200);
      const poll = setInterval(() => cancelled() && finish({ voiced, matched: false }), 150);
      onStop(() => finish({ voiced, matched: false }));
      try {
        rec = new R();
        rec.lang = Store.s.settings.accent === 'uk' ? 'en-GB' : 'en-US';
        rec.interimResults = true;
        rec.maxAlternatives = 5;
        rec.onspeechstart = () => { voiced = true; onLevel(0.7); };
        rec.onspeechend = () => onLevel(0.1);
        rec.onresult = e => {
          for (const res of e.results) for (const alt of res) {
            const found = this.which([].concat(word), alt.transcript.toLowerCase().trim(), res.isFinal);
            if (found) return finish({ voiced: true, matched: found });
          }
          if (e.results[e.results.length - 1].isFinal) finish({ voiced: true, matched: false });
        };
        rec.onerror = e => {
          const dead = /network|service-not-allowed|not-allowed|language-not-supported|audio-capture/.test(e.error);
          if (dead) this.recogniserDead = true;
          finish({ voiced, matched: false, failed: dead });
        };
        rec.onend = () => finish({ voiced, matched: false });
        rec.start();
      } catch { this.recogniserDead = true; finish({ voiced: false, matched: false, failed: true }); }
    });
  },
};
