'use strict';
// Party of the second map: count the candles while lighting them, sing, blow them out, dance.

Scenes.birthday = sc => {
  sc.back.innerHTML = SCENERY.birthday();
  sc.hud();
  const guests = ['cow', 'pig', 'sheep', 'hen'].map((a, i) => sc.add(el('div', `party-guest g${i}`, ANIMAL_ART[a](['partyhat']))));
  const bear = sc.add(el('div', 'birthday-bear', ANIMAL_ART.bear(['partyhat'])));
  const cake = sc.add(el('div', 'bigcake', pic('bigcake')));
  const candles = COLORS.map((c, i) => {
    const b = sc.add(button('candle', `${pic(`candle-${c}`)}<span class="flame">${pic('flame')}</span><i class="smoke"></i>`, `Candle ${NUMBERS[i]}`), cake);
    b.style.setProperty('--i', i);
    return b;
  });
  const all = [bear, ...guests];
  const room = partyRoom(sc, { keep: Store.s.rooms, key: 'birthday', icon: pic('cake'), need: 3, sides: true, invite: true, start: show });
  sc.ending.push(() => { Music.stop(); Mic.close(); });

  async function show() {
    if (room.on) return;
    const old = $('.party-next', sc.root);
    if (old) old.remove();
    let ask = [];
    const again = () => sc.lines(ask, { slow: true });
    showOn(sc, room, null, () => again());
    sc.resume = () => { if (ask.length) again(); };
    all.forEach(n => n.classList.remove('is-happy', 'is-open'));
    candles.forEach(b => b.classList.remove('lit', 'out'));

    // Every candle is right: the child touches, the game counts.
    ask = ["Let's light the candles!"];
    await sc.lines(["It's Bear's birthday!", ...ask]);
    let stopHand = showHand(sc, candles[0]);
    for (let n = 0; n < candles.length; n++) {
      const dark = candles.filter(b => !b.classList.contains('lit'));
      const b = await anyTap(sc, dark, { hint: () => { hop(dark[0], 8); again(); }, ms: n ? 5000 : 8000, alone: n ? 1 : 2 });
      stopHand();
      b.classList.add('lit');
      Sfx.match(); Sfx.marimba(523 * 2 ** ([0, 2, 4, 5, 7][n] / 12), 0.1);
      Store.count(NUMBERS[n], 'heard');
      const said = sc.say(`${cap(NUMBERS[n])}!`);
      if (n === candles.length - 1) await said;
    }
    Sfx.sparkle(); ask = [];
    await sc.lines(['Five candles! Wow!', "Let's sing!"]);

    // The melody plays and the voice says the words along with it.
    sc.root.classList.add('singing');
    all.forEach(n => n.classList.add('is-open'));
    for (const [i, line] of ['Happy birthday to you!', 'Happy birthday to you!', 'Happy birthday, dear Bear!', 'Happy birthday to you!'].entries()) {
      await sc.guard(Pause.gate());
      Sfx.birthday(i);
      sc.say(line, { pitch: 1.25 });
      await sc.wait(3150);
    }
    sc.root.classList.remove('singing');
    all.forEach(n => n.classList.remove('is-open'));

    // Blow them out: a tap or a stroke over the flame, or real blowing when the microphone is already allowed.
    ask = ['Blow out the candles!'];
    await sc.lines(["Let's blow out the candles!", 'Three, two, one, blow!']);
    await blowOut(again);
    ask = [];
    Sfx.cheer(); Confetti.burst(140);
    all.forEach(n => n.classList.add('is-happy', 'is-open'));
    await sc.lines(['Hooray! Happy birthday, Bear!', 'Yummy cake!']);
    Music.start('beach');
    sc.lines(["Let's dance!"]);
    await danceFor(sc, 15000);
    Music.stop();
    all.forEach(n => n.classList.remove('is-open'));
    await sc.lines(['Thank you, friends!', 'What a great party!']);
    showOver(sc, room);
  }

  function blowOut(again) {
    const lit = () => candles.filter(b => b.classList.contains('lit'));
    const out = b => {
      if (Pause.n || !b.classList.contains('lit')) return;
      b.classList.remove('lit'); b.classList.add('out');
      Sfx.puff();
      if (!lit().length) finish();
    };
    let finish, down = false, over = false, quiet = 0;
    const stopHand = showHand(sc, candles[0], candles[4]);
    const stroke = e => {
      if (!down) return;
      lit().forEach(b => { const r = b.getBoundingClientRect(); if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top - r.height * 0.3 && e.clientY < r.bottom) out(b); });
    };
    const press = e => { down = true; quiet = 0; stroke(e); }, lift = () => { down = false; };
    sc.stage.addEventListener('pointerdown', press); sc.stage.addEventListener('pointermove', stroke);
    addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
    candles.forEach(b => { b.onclick = () => out(b); });
    const puffAll = () => { bear.classList.add('is-open'); lit().forEach((b, i) => setTimeout(() => sc.alive && out(b), 160 * i)); };
    Mic.blow(() => over || !sc.alive || Pause.n > 0).then(blown => { if (blown && !over && sc.alive) puffAll(); });
    // Nobody blows: ask again, and after a while Bear does it.
    const wait = setInterval(() => { if (Pause.n || down) return; if (++quiet === 8) again(); else if (quiet >= 16) puffAll(); }, 1000);
    const clean = () => {
      over = true; clearInterval(wait); stopHand();
      sc.stage.removeEventListener('pointerdown', press); sc.stage.removeEventListener('pointermove', stroke);
      removeEventListener('pointerup', lift); removeEventListener('pointercancel', lift);
      candles.forEach(b => { b.onclick = null; });
    };
    sc.ending.push(clean);
    return sc.guard(new Promise(r => { finish = () => { clean(); r(); }; }));
  }

  room.welcome(['Welcome back to the beach party!'], ["It's a birthday party!", "Let's make it pretty!"]);
};
