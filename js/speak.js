'use strict';
// "Your turn!": after every second right answer Bear holds a paw to his ear and waits for the word.
// Any clear voice counts and nobody is corrected; the sound is only measured, never recorded or sent.
// Silence is fine too: Bear says the word and the game goes on.

const PRAISE = ['I hear you! Great job!', 'Well done!', 'Super!', 'Wow! Great job!'];

// `round` counts from 0; `star` is what answers the child (the animal, the photo, ...).
// The postman passes a question in `ask`: then nobody says the word first, `star` is the picture it is about,
// and the caller gives the answer. Returns whether the child answered.
async function yourTurn(sc, word, round, star = null, ask = '') {
  if (round % 2 && !ask) return false;
  const box = sc.add(el('div', 'speak'), sc.root);
  sc.root.classList.add('speaking');
  sc.add(el('span', 'speak-bear', LISTEN_ART()), box);
  const card = ask ? star : sc.add(button('speak-card', `<span class="speak-pic">${wordArt(word)}</span>${spell(word)}`, word), box);
  const talk = sc.add(button('round talk', `<span class="ring"></span>${ICONS.mic}`, ask || `Say ${word}`), box);
  const level = v => box.style.setProperty('--level', v.toFixed(2));
  // Whoever is spoken about stays in sight: when the panel would hide a good part, it comes from above.
  const hides = () => {
    if (!star) return 0;
    const a = star.getBoundingClientRect(), b = box.getBoundingClientRect();
    return Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) / a.height;
  };
  const below = ask ? 0 : hides();             // a letter always hangs above the panel
  box.classList.add('speak-top');
  const high = below > 0.35 && hides() < below;
  box.classList.toggle('speak-top', high);
  const away = { transform: `translateY(${high ? -190 : 115}%)` };
  animate(box, [away, { transform: 'none' }], 420);
  Sfx.pop();

  // The card, the speaker button and the end of a break all ask once more.
  const resume = sc.resume;
  let redo = false, press = () => {};
  sc.resume = () => { redo = true; };
  sc.again = card.onclick = () => { redo = true; hop(card); };
  talk.onclick = () => press(true);
  const pressed = ms => sc.guard(Promise.race([new Promise(r => { press = r; }), sleep(ms).then(() => false)]));

  let way = await sc.guard(Mic.way()), answered = false;
  if (way === 'ask') {
    // The browser will ask for the microphone, so a touch comes first.
    talk.classList.add('ready');
    const stop = showHand(sc, talk), touch = pressed(14000);
    sc.lines([ask || 'Your turn!', 'Tap here!']);
    const ok = await touch;
    stop(); talk.classList.remove('ready');
    way = !ok ? 'skip' : (await sc.guard(Mic.open())) ? 'ok' : 'none';
    await sc.guard(Pause.gate());
  }
  if (way === 'ok') {
    for (let n = 0; n < 4; n++) {
      redo = false;
      await sc.lines(ask ? [ask] : ['Your turn!', `Say: ${word}!`], { slow: true });
      await sc.wait(260);                                // let the speaker fall silent first
      if (redo) continue;
      box.classList.add('listening'); talk.classList.add('listening');
      const r = await sc.guard(Mic.listen(word, { recognise: false, maxMs: ask ? 6500 : 4800, onLevel: level, cancelled: () => !sc.alive || Pause.n > 0 || redo }));
      box.classList.remove('listening'); talk.classList.remove('listening'); level(0);
      await sc.guard(Pause.gate());
      answered = r.voiced;
      if (r.noMic) { way = 'none'; break; }
      if (answered || !redo) break;
    }
    Mic.close();
    if (answered) partsOf(word).forEach(w => Store.count(w, 'said'));
  }
  if (way === 'none' && ask) {
    // No microphone: time to think and to say it; a tap means "I have said it".
    talk.innerHTML = `<span class="ring"></span>${ICONS.clap}`;
    talk.classList.add('ready');
    const stop = round ? () => {} : showHand(sc, talk);
    do {
      redo = false;
      const next = pressed(round ? 7000 : 9000);
      sc.again = card.onclick = () => { redo = true; hop(card); press(false); };
      sc.lines(round || redo ? [ask] : [ask, 'Say it and tap!']);
      answered = await next;
      await sc.guard(Pause.gate());
    } while (redo && !answered);
    stop();
  } else if (way === 'none') {
    // No microphone: tap twice and say it together with Bear.
    talk.innerHTML = `<span class="ring"></span>${ICONS.clap}`;
    talk.classList.add('ready');
    const stop = round ? () => {} : showHand(sc, talk);
    let next = pressed(7000);
    sc.lines(['Your turn!', 'Tap and say it with me!']);
    for (let i = 0; i < 2; i++) {
      answered = await next || answered;
      await sc.guard(Pause.gate());
      stop(); next = pressed(answered ? 4500 : 1500);
      Sfx.marimba([523, 784][i]); hop(talk);
      await sc.say(`${cap(word)}!`);
    }
  }

  talk.classList.remove('ready');
  if (ask) {
    sc.hush();
    if (answered) { Sfx.good(); Confetti.burst(16); box.classList.add('is-happy'); hop(card, 6); await sc.wait(350); }
    card.onclick = null;
  } else if (answered) {
    Sfx.good(); Confetti.burst(16);
    box.classList.add('is-happy');
    hop(star && star.isConnected ? star : card, 8);
    await sc.lines([() => Sfx.word(partsOf(word).pop()), pick(PRAISE)]);
  } else if (way !== 'none') {
    hop(card);
    await sc.lines(["Let's say it together!", `${cap(word)}!`]);
  }
  sc.resume = resume; sc.again = null;
  sc.root.classList.remove('speaking');
  await sc.guard(animate(box, [{ transform: 'none' }, away], 260, { easing: 'ease-in' }));
  box.remove();
  return answered;
}
