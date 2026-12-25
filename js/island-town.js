'use strict';
// Island 8: a friend wants to travel. Find the vehicle, count one, two, three, and go!

// Where each vehicle waits: centre in % of the width, wheels in picture pixels above the bottom edge.
const LANE = { plane: [70, 506], boat: [26, 358], train: [64, 206], car: [27, 32], bus: [74, 32] };
// The passenger's place in the 300 x 200 vehicle picture: centre, lower edge, width.
const SEAT = { car: [112, 142, 122], bus: [106, 114, 122], train: [68, 134, 94], boat: [88, 150, 124], plane: [134, 126, 108] };

// A vehicle with an empty seat, at `lane` on the stage. `text` may have a colour: "red car".
function rideAt(lane, text, i) {
  const w = partsOf(text).pop(), [sx, sy, sw] = SEAT[w];
  const b = button(`ride r-${w}`, `<span class="rock"><span class="seat" style="left:${(sx - sw / 2) / 3}%;width:${sw / 3}%;bottom:${(200 - sy) / 2}%"></span>${wordArt(text)}</span>`, text);
  b.style.setProperty('--x', lane[0]); b.style.setProperty('--b', lane[1]); b.style.setProperty('--i', i);
  return b;
}
async function getIn(sc, friend, guest, ride) {
  const seat = $('.seat', ride);
  friend.classList.add('is-happy');
  Sfx.animal(guest);
  friend.style.visibility = 'hidden';
  await fly(sc, ANIMAL_ART[guest](), friend, seat, { ms: 800 });
  seat.innerHTML = ANIMAL_ART[guest](); seat.classList.add('is-happy');
  Sfx.clunk();
}
async function driveOff(sc, ride, word) {
  ride.classList.remove('ready'); ride.classList.add('drive');
  Sfx.vehicle(word); Confetti.burst(24);
  const gone = sc.wait(2300);
  await sc.lines([`Go, ${word}, go!`]);
  await gone;
}

Scenes.town = async sc => {
  sc.back.innerHTML = SCENERY.town();
  let quiz = null;
  sc.hud({ repeat: () => (sc.resume ? sc.resume() : null) });
  const run = planRun('town', VEHICLES, 6);
  if (!run.guests) run.guests = [...shuffle(ANIMALS), pick(ANIMALS)];
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'town', VEHICLES);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i], guest = run.guests[run.i];
    const options = shuffle([word, ...others(VEHICLES, word, [2, 2, 3, 3, 4, 4][run.i] - 1)]);
    const lanes = sc.add(el('div', 'lanes'), sc.root);
    const friend = sc.add(el('div', 'guest', ANIMAL_ART[guest]()), lanes);
    const nodes = options.map((w, i) => {
      const b = rideAt(LANE[w], w, i);
      lanes.append(b);
      b.onclick = () => quiz.attempt(w, b);
      return b;
    });
    const target = nodes[options.indexOf(word)];
    quiz = new Quiz(sc, {
      word, target,
      lines: [`${cap(word)}!`, () => Sfx.vehicle(word), `The ${guest} wants the ${word}.`],
      again: [`${cap(word)}.`, `Where is the ${word}?`],
    });
    if (run.i === 0) await quiz.greet(['Welcome to Go-Go Town!']);
    const stopHand = first ? showHand(sc, target) : null;
    await quiz.ask();
    if (stopHand) stopHand();

    lanes.classList.add('chosen'); target.classList.add('picked');
    await getIn(sc, friend, guest, target);
    await sc.lines([`Yes! ${cap(word)}!`]);
    await yourTurn(sc, word, run.i, target);

    // Three taps start the engine; it also counts by itself when nobody taps.
    let tapped = () => {};
    target.onclick = () => tapped();
    target.classList.add('ready');
    sc.resume = () => sc.lines(['Tap, tap, tap!']);
    const stop = showHand(sc, target);
    const invite = sc.lines(['Tap, tap, tap!']);
    for (let i = 0; i < 3; i++) {
      await sc.guard(Promise.race([new Promise(r => { tapped = r; }), Promise.all([invite, sleep(5000)])]));
      await sc.guard(Pause.gate());
      stop();
      Sfx.marimba([523, 659, 784][i]); hop(target, 6);
      await sc.say(`${cap(NUMBERS[i])}!`);
    }
    tapped = () => {}; sc.resume = null;
    await driveOff(sc, target, word);
    tray.fill(run.i, word); Sfx.sparkle();
    run.i++; Store.save();
    await sc.guard(animate(lanes, [{ opacity: 1 }, { opacity: 0 }], 260));
    lanes.remove();
    await Rest.pausePoint(sc);
  }
  await celebrate(sc, 'town', run.list);
};
