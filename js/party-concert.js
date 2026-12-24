'use strict';
// Party of the third map: call the animals to the stage. Everyone brings an instrument and the band grows.

const BAND = { monkey: 'drum', lion: 'guitar', panda: 'bells', elephant: 'trumpet', zebra: 'piano' };

Scenes.concert = sc => {
  sc.back.innerHTML = SCENERY.concert();
  sc.hud();
  const podium = sc.add(el('div', 'podium', pic('podium')));
  const names = Object.keys(BAND);
  const spots = names.map((a, i) => {
    const b = sc.add(button(`player p${i} t-${BAND[a]}`, `<span class="puff">${pic('cloud')}</span><span class="who"></span><span class="tool">${pic(BAND[a])}</span>`, a), podium);
    b.onclick = () => solo(a);
    return b;
  });
  const spot = a => spots[names.indexOf(a)];
  const room = partyRoom(sc, { keep: Store.s.rooms, key: 'concert', icon: ICONS.note, need: 3, sides: true, invite: true, start: show });
  let quiz = null, free = false;
  sc.ending.push(() => { Music.stop(); });

  // A tap on the stage: the instrument alone, or the animal playing it.
  function solo(a) {
    if (Pause.n || (room.on && !free)) return;
    const b = spot(a);
    Sfx.solo(BAND[a]); hop(b, 9);
    b.classList.add('is-open');
    setTimeout(() => b.classList.remove('is-open'), 900);
    if (!free) { sc.say(`${cap(BAND[a] === 'bells' ? 'bells' : `the ${BAND[a]}`)}!`); return; }
    const note = sc.add(el('span', 'rising', pic('note')), b);
    setTimeout(() => note.remove(), 1500);
  }

  async function show() {
    if (room.on) return;
    const old = $('.party-next', sc.root);
    if (old) old.remove();
    free = false; Music.parts.clear();
    spots.forEach(b => { $('.who', b).innerHTML = ''; b.classList.remove('here', 'is-happy'); });
    showOn(sc, room, null, () => { if (quiz && !quiz.over) quiz.repeat(); });
    await sc.lines(['Welcome to the concert!', "Let's call the band!"]);

    // Three animals wait below the stage; the voice calls one of them.
    const order = shuffle(names), row = sc.add(el('div', 'caller-row'));
    const seat = a => {
      const b = button('caller', ANIMAL_ART[a](), a);
      b.onclick = () => quiz && quiz.attempt(a, b);
      row.append(b);
      animate(b, [{ translate: '0 60%', opacity: 0 }, { translate: '0 0', opacity: 1 }], 420);
    };
    order.slice(0, 3).forEach(seat);
    for (let i = 0; i < order.length; i++) {
      const here = $$('.caller', row), target = i ? pick(here) : here[0], a = target.getAttribute('aria-label');
      quiz = new Quiz(sc, {
        word: a, target, wrongLine: thatIs,
        lines: [`${cap(a)}!`, () => Sfx.animal(a), `Where is the ${a}?`],
        again: [`${cap(a)}.`, `Where is the ${a}?`],
      });
      const stopHand = i ? null : showHand(sc, target);
      await quiz.ask();
      if (stopHand) stopHand();
      target.style.visibility = 'hidden';
      Sfx.whoosh();
      await fly(sc, ANIMAL_ART[a](), target, $('.who', spot(a)), { ms: 820 });
      const b = spot(a);
      $('.who', b).innerHTML = ANIMAL_ART[a]();
      b.classList.add('here', 'is-happy'); hop(b, 8);
      Sfx.solo(BAND[a]); Confetti.burst(16);
      await sc.wait(700);
      await sc.lines([BAND[a] === 'bells' ? `${cap(a)} plays the bells!` : `${cap(a)} plays the ${BAND[a]}!`]);
      if (!i) Music.start('band');
      Music.parts.add(BAND[a]);
      target.remove();
      if (order[i + 3]) seat(order[i + 3]);
      await sc.wait(i === order.length - 1 ? 300 : 900);          // a moment to hear the new instrument
    }
    row.remove(); quiz = null; sc.resume = null;

    // Everybody plays; a tap gives a solo.
    free = true;
    sc.root.classList.add('playing');
    Sfx.cheer(); Confetti.burst(120);
    await sc.lines(['Listen to the band!', 'Tap and play!']);
    const stop = showHand(sc, spots[1]);
    await danceFor(sc, 20000);
    stop(); free = false;
    Music.stop(); sc.root.classList.remove('playing');
    Sfx.cheer(); Confetti.burst(90);
    await sc.lines(['Bravo! Bravo!', 'What a great concert!']);
    showOver(sc, room);
    free = true;
  }

  room.welcome(['Welcome back to the clouds!'], ["It's a concert in the clouds!", "Let's make it pretty!"]);
};
