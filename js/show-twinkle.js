'use strict';
// Twinkle, Twinkle, Little Star, at night in front of the tent. Every star is a note: first the stars light up by themselves,
// then the child touches them. Whichever star it is, the next note of the tune sounds, so the song always comes out right.

const TWINKLE = {
  star: { tune: 'C4 . C4 . G4 . G4 . A4 . A4 . G4 . . .', chords: 'CCFC', say: [[0, 'Twinkle, twinkle, little star,', 3.6]] },
  wonder: { tune: 'F4 . F4 . E4 . E4 . D4 . D4 . C4 . . .', chords: 'FCGC', say: [[0, 'how I wonder what you are!', 3.6]] },
  high: { tune: 'G4 . G4 . F4 . F4 . E4 . E4 . D4 . . .', chords: 'CFCG', say: [[0, 'Up above the world so high,', 3.6]] },
  diamond: { tune: 'G4 . G4 . F4 . F4 . E4 . E4 . D4 . . .', chords: 'CFCG', say: [[0, 'like a diamond in the sky!', 3.6]] },
};
const twinkleWords = () => Object.values(TWINKLE).flatMap(l => l.say.map(s => s[1]));

Scenes.twinkle = async sc => {
  enterStage(sc, 'twinkle');
  sc.back.innerHTML = SCENERY.pajama();
  sc.hud();
  Voice.prepare(twinkleWords());
  const band = conductor(sc, { quaver: 250, soft: true }), hz = Music.hz.bind(Music);
  // Two lines of seven notes; the higher the note, the higher the star.
  const rows = [TWINKLE.star, TWINKLE.wonder].map(l => l.tune.split(' ').filter(n => n !== '.')), PITCH = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5 };

  const pad = sc.add(el('div', 'sky-pad'));
  const stars = rows.flatMap((line, r) => line.map((n, i) => {
    const b = sc.add(button('star-note', `<span class="body">${pic('star')}</span>`, 'star'));
    b.style.cssText = `--i:${i};--r:${r};--p:${PITCH[n[0]]};--d:-${((i * 0.37 + r * 0.6) % 1.6).toFixed(2)}s`;
    return b;
  }));
  const choir = ['cat', 'bear', 'rabbit'].map((a, i) => {
    const b = sc.add(button(`singer sleepyhead c${i}`, `<span class="body">${ANIMAL_ART[a](['nightcap'])}</span>`, a));
    b.onclick = () => { if (Pause.n) return; Sfx.animal(a); hop($('.body', b), 8); };
    return b;
  });
  const speak = singerOf(sc, ...choir);

  // A touch on the empty sky: a small light, and a note that fits everywhere.
  let k = 0, last = 0;
  pad.addEventListener('pointerdown', e => {
    if (Pause.n || performance.now() - last < 120) return;
    last = performance.now();
    const r = pad.getBoundingClientRect(), n = sc.add(el('i', 'glint', pic('visitor-twinkle')));
    n.style.left = `${e.clientX - r.left}px`; n.style.top = `${e.clientY - r.top}px`;
    Sfx.note('bells', hz(['C6', 'E6', 'G6', 'C7', 'G6', 'E6'][k++ % 6]), 0, 0.7);
    animate(n, [{ scale: '.2', opacity: 0 }, { scale: '1.1', opacity: 1, offset: 0.25 }, { scale: '.6', opacity: 0 }], 1300, { easing: 'ease-out' }).then(() => n.remove());
  });

  const shine = b => { b.classList.add('shining'); animate($('.body', b), [{ scale: '.8' }, { scale: '1.35', offset: 0.4 }, { scale: '1' }], 480); };
  const dark = () => stars.forEach(b => b.classList.remove('shining'));
  const spin = b => animate($('.body', b), [{ rotate: '0deg' }, { rotate: '72deg' }], 520, { easing: 'ease-in-out' });
  const idle = () => stars.forEach(b => { b.onclick = () => { if (Pause.n) return; Sfx.sparkle(); spin(b); }; });
  idle();
  // `r`: the row of stars that goes with the line. Lit stars turn, dark ones light up.
  const line = (name, r, marks = []) => band.play(TWINKLE[name], { say: TWINKLE[name].say, speak, marks: [
    ...[0, 2, 4, 6, 8, 10, 12].map((q, i) => [q, () => { const b = stars[r * 7 + i]; if (b.classList.contains('shining')) spin(b); else shine(b); }]), ...marks] });

  await sc.wait(400);
  await sc.lines(["Let's sing!"]);
  await countIn(band, $('.body', choir[1]));
  await line('star', 0);
  await line('wonder', 1);
  await band.close();

  /* now the child makes the music */
  await sc.wait(500);
  dark(); Sfx.soft();
  await sc.lines(['Your turn!', 'Tap the sky!']);
  await yourSong();
  async function yourSong() {
    const tune = rows.flat(), left = () => stars.filter(b => !b.classList.contains('shining')), ROOTS = 'CCFCFCGC';
    let n = 0, quiet = 0, alone = false, stopHand = () => {}, over;
    const finished = new Promise(r => { over = r; });
    const note = (b, mine) => {
      if (Pause.n || n >= tune.length) return;
      if (b.classList.contains('shining')) { Sfx.note('bells', hz(tune[Math.max(0, n - 1)]) * 2, 0, 0.6); spin(b); quiet = 0; return; }      // the same star again
      if (mine) alone = false;
      quiet = 0; stopHand();
      const i = n++, f = hz(tune[i]);
      Sfx.note('bells', f * 2, 0, 1.2); Sfx.marimba(f, 0, 0.3);
      if (i % 7 % 2 === 0) Sfx.tone(hz(HARMONY[ROOTS[(i / 7 | 0) * 4 + (i % 7 >> 1)]][0]), { type: 'triangle', d: 0.8, v: 0.16 });
      shine(b);
      if (i % 7 === 0) speak(TWINKLE[i ? 'wonder' : 'star'].say[0][1], 3.6);
      if (i % 7 === 6) choir.forEach(c => hop($('.body', c), 8));
      if (n === tune.length) over();
    };
    stars.forEach(b => { b.onclick = () => note(b, true); });
    stopHand = showHand(sc, stars[0]);
    // After a while the hand helps, then a star lights up without the child.
    sc.every(300, () => {
      if (Pause.n || n >= tune.length) return;
      quiet += 300;
      if (quiet === 5100 && !alone) { stopHand(); stopHand = showHand(sc, left()[0]); }
      if (quiet >= (alone ? 900 : 10200)) { alone = true; note(left()[0], false); }
    });
    await sc.guard(finished);
    stopHand(); idle();
  }
  await sc.wait(1500);
  Confetti.burst(40);
  await sc.lines(['Wow! Beautiful!']);

  /* and everybody together */
  band.size = 4;
  const gem = sc.add(el('div', 'gem', pic('diamond')));
  await countIn(band, $('.body', choir[1]));
  await line('star', 0);
  await line('wonder', 1);
  await line('high', 0, [[0, () => sc.root.classList.add('all-shine')]]);
  await line('diamond', 1, [[4, () => { gem.classList.add('on'); Sfx.sparkle(); }]]);
  await line('star', 0, [[4, () => gem.classList.remove('on')]]);
  await line('wonder', 1, [[8, () => choir.forEach(c => c.classList.add('is-sleepy'))]]);
  await band.close();
  await sc.wait(1200);
  await curtain(sc, 'twinkle', ['star', 'moon', 'diamond'], creature('bear', ['nightcap'], 'pajama'));
};
