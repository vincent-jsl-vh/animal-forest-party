'use strict';
// Party of the fourth map: light the lanterns, tap fireworks into the sky, say good night to everybody.

Scenes.pajama = sc => {
  sc.back.innerHTML = SCENERY.pajama();
  sc.hud();
  sc.add(el('div', 'tent', pic('tent')));
  const veil = sc.add(el('div', 'veil'));
  const cord = sc.add(el('div', 'cord', svg(128, 80, line('M4 14Q64 34 124 14', '#3a2c2a', 0.7), 'wide') + svg(80, 128, line('M-1 16Q40 36 81 16', '#3a2c2a', 0.7), 'tall')));
  const lamps = COLORS.map((c, i) => {
    const b = sc.add(button(`lamp l${i}`, `<span class="beam"></span>${pic(`lamp-${c}`)}`, c), cord);
    b.style.setProperty('--c', PAINT[c][2]);
    return b;
  });
  const friends = ['cat', 'dog', 'bear', 'rabbit', 'duck'].map((a, i) => {
    const b = sc.add(button(`sleeper z${i}`, creature(a, ['nightcap'], a === 'bear' ? 'pajama' : ''), a));
    return b;
  });
  const idle = () => friends.forEach(b => { b.onclick = () => { const a = b.getAttribute('aria-label'); Sfx.animal(a); hop(b, 8); sc.say(`${cap(a)}!`); }; });
  const room = partyRoom(sc, { keep: Store.s.rooms, key: 'pajama', icon: pic('lantern'), need: 3, sides: true, invite: true, start: show });
  let quiz = null;
  sc.ending.push(() => { Music.stop(); });
  idle();

  async function show() {
    if (room.on) return;
    let ask = null;
    showOn(sc, room, null, () => { if (quiz && !quiz.over) quiz.repeat(); else if (ask) sc.lines(ask, { slow: true }); });
    friends.forEach(b => { b.onclick = null; });
    sc.root.classList.add('is-dark');
    await sc.lines(["Oh! It's dark!", "Let's light the lanterns!"]);

    /* five lanterns, one colour after the other */
    for (const [i, word] of shuffle(COLORS).entries()) {
      const target = lamps[COLORS.indexOf(word)];
      quiz = new Quiz(sc, {
        word, target, wrongLine: w => `That's ${w}.`,
        lines: [`${cap(word)}!`, `Find the ${word} lantern.`],
        again: [`${cap(word)}.`, `Find the ${word} lantern.`],
      });
      lamps.forEach((b, k) => { b.onclick = () => { if (b.classList.contains('lit')) { hop(b, 5); if (!quiz.over) sc.say(`${cap(COLORS[k])}!`).then(() => quiz.nudgeLater()); } else quiz.attempt(COLORS[k], b); }; });
      const stopHand = i ? null : showHand(sc, target);
      await quiz.ask();
      if (stopHand) stopHand();
      target.classList.add('lit'); hop(target, 6);
      Sfx.match(); Sfx.sparkle();
      veil.style.setProperty('--dark', (1 - (i + 1) / COLORS.length).toFixed(2));
      await sc.lines([`Yes! ${cap(word)}!`]);
    }
    quiz = null; sc.resume = null;
    lamps.forEach((b, k) => { b.onclick = () => { hop(b, 5); sc.say(`${cap(COLORS[k])}!`); }; });
    friends.forEach(b => b.classList.add('is-happy'));
    Music.start('night');
    await sc.lines(['Wow! So pretty!']);

    /* fireworks: every tap on the sky is one, and now and then one comes by itself */
    const sky = sc.add(el('div', 'sky-pad')), forms = ['circle', 'heart', 'star'];
    let k = 0, talked = 0, last = 0;
    const shoot = (x, y, mine) => {
      const now = performance.now();
      if (Pause.n || now - last < 120) return;
      last = now;
      const form = forms[k++ % 3];
      Confetti.firework(x, y, form); Sfx.firework();
      if (mine && now - talked > 2600) { talked = now; sc.say(form === 'circle' ? 'Wow!' : `A ${form}!`); }
    };
    sky.addEventListener('pointerdown', e => shoot(e.clientX, e.clientY, true));
    ask = ['Tap the sky!'];
    await sc.lines(['Look! Fireworks!', () => shoot(innerWidth * 0.35, innerHeight * 0.3), ...ask]);
    const stop = showHand(sc, sky);
    const self = setInterval(() => shoot(innerWidth * (0.2 + Math.random() * 0.6), innerHeight * (0.14 + Math.random() * 0.26)), 2600);
    sc.ending.push(() => clearInterval(self));
    await sc.wait(24000);
    clearInterval(self); stop(); sky.remove();

    /* time for bed: a tap puts a friend to sleep and one lantern goes out */
    friends.forEach(b => { b.classList.remove('is-happy'); b.classList.add('is-yawning'); });
    Sfx.yawn();
    ask = ["Let's say good night!"];
    await sc.lines(["It's late. We are sleepy.", ...ask]);
    friends.forEach(b => b.classList.remove('is-yawning'));
    for (let i = 0; i < friends.length; i++) {
      const awake = friends.filter(b => !b.classList.contains('is-sleepy'));
      const stopHand = i ? () => {} : showHand(sc, awake[0]);
      const b = await anyTap(sc, awake, { hint: () => sc.lines(ask), ms: 6000, alone: i ? 1 : 2 });
      stopHand();
      const a = b.getAttribute('aria-label');
      b.classList.add('is-sleepy');
      b.insertAdjacentHTML('beforeend', EXTRA.sleep());
      Sfx.marimba([523, 494, 440, 392, 330][i], 0, 0.2);
      lamps[i].classList.remove('lit');
      veil.style.setProperty('--dark', ((i + 1) / friends.length * 0.75).toFixed(2));
      await sc.lines([`Good night, ${cap(a)}!`], { slow: true });
    }
    ask = null;
    await sc.lines(['Good night, everyone!', 'Sweet dreams!'], { slow: true });
    Music.stop();
    showOver(sc, room, { again: false });
  }

  room.welcome(['Welcome back to the pajama party!'], ["It's a pajama party!", "Let's make it pretty!"]);
};
