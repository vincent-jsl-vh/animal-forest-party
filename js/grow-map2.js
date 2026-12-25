'use strict';
// Second map, the games of the second and third star: farm, hill, town, beach, snow.
// Every island keeps its own place and its own fun; what grows is the sentence.

/* ---------- everything these games can say ---------- */
const BATHS = FARM.flatMap(a => [phrase('two', a), phrase('three', a)]);
const WASH_BOTH = [['pig', 'cow'], ['sheep', 'pig'], ['horse', 'hen'], ['cow', 'sheep'], ['hen', 'pig'], ['cow', 'horse'], ['sheep', 'hen'], ['pig', 'horse']];
const TOUCH_BOTH = [['eyes', 'nose'], ['ears', 'mouth'], ['nose', 'hands'], ['mouth', 'eyes'], ['hands', 'ears'], ['nose', 'ears'], ['eyes', 'hands'], ['mouth', 'nose']];
const FACE_PAINT = ['red nose', 'blue nose', 'green ears', 'purple ears', 'blue eyes', 'yellow eyes', 'red mouth', 'purple mouth', 'yellow hands', 'green hands'];
const TRAFFIC = ['red car', 'blue car', 'green car', 'yellow car', 'red bus', 'blue bus', 'green bus', 'purple bus', 'red boat', 'yellow boat'];
const TRIPS = [['cat', 'red bus'], ['dog', 'blue car'], ['bear', 'green bus'], ['rabbit', 'red car'], ['duck', 'yellow boat'], ['cow', 'green car'], ['pig', 'blue bus'], ['cat', 'red boat'], ['dog', 'purple bus'], ['bear', 'yellow car']];
const BUSY = ['dancing duck', 'running dog', 'jumping rabbit', 'sleeping bear', 'eating cat', 'jumping cat', 'sleeping dog', 'dancing bear', 'eating rabbit', 'running duck'];
const FIRST_THEN = [['jump', 'run'], ['run', 'jump'], ['dance', 'eat'], ['eat', 'sleep'], ['jump', 'dance'], ['run', 'sleep'], ['eat', 'dance'], ['dance', 'jump']];
const OUTFIT = ['red hat', 'blue hat', 'green coat', 'yellow coat', 'blue scarf', 'purple scarf', 'red shoes', 'green shoes', 'yellow bag', 'blue bag'];
const LOOKS = [['red hat', 'blue scarf'], ['blue hat', 'green coat'], ['red hat', 'yellow coat'], ['blue hat', 'purple scarf'], ['green coat', 'red shoes'], ['blue scarf', 'green shoes'], ['red hat', 'blue bag'], ['yellow coat', 'blue bag']];
SAY_ALOUD.push(...BATHS, ...FACE_PAINT, ...TRAFFIC, ...BUSY, ...OUTFIT);

const everyPair = (firsts, seconds) => seconds.flatMap(b => firsts.map(a => `${a} ${b}`));
// One item for every last word: five different clothes, five different parts of the face.
const oneOfEach = pool => shuffle([...new Set(pool.map(x => partsOf(x)[1]))].map(w => pick(pool.filter(x => partsOf(x)[1] === w))));

/* ---------- farm: bath day ---------- */
// "Wash two pigs!" They stand there one by one and jump into the tub.
Scenes['farm-2'] = sc => starGame(sc, 'farm-2', {
  back: SCENERY.farm(), pool: BATHS, prize: x => x, intro: ['Oh no! Mud, mud, mud!', "Let's wash the animals!"],
  async round(text, { ask, i }) {
    const [n, who] = partsOf(text), same = numberValue(n) + (i > 1 ? 1 : 0), more = shuffle(FARM.filter(x => x !== who));
    const all = shuffle([...Array(same).fill(who), ...Array.from({ length: Math.max(1, [3, 4, 5, 5, 6][i] - same) }, (_, k) => more[k % (i ? 2 : 1)])]);
    const bath = sc.add(el('div', 'bath bath-day', `<div class="crew"></div>${pic('tub', 'tub')}`)), crew = $('.crew', bath), pen = sc.add(el('div', `pen n${all.length}`)), order = `Wash ${text}!`, going = [];
    let quiz, k = 0, talk = Promise.resolve();
    const nodes = all.map((w, j) => {
      const b = sc.add(button('beast muddy', muddyArt(w), w), pen);
      b.style.setProperty('--i', j);
      b.onclick = () => quiz.attempt(w, b);
      return b;
    });
    const wanted = nodes.filter((_, j) => all[j] === who);
    quiz = new TakeQuiz(sc, {
      need: { [who]: numberValue(n) }, nodes: { [who]: wanted }, wrongLine: null, lines: [order], again: [order],
      onPart: (w, node) => {
        const said = `${cap(NUMBERS[k++])}!`, place = sc.add(el('div', 'bather', ANIMAL_ART[w]()), crew);
        place.style.visibility = 'hidden';
        going.push(fly(sc, ANIMAL_ART[w](), node, place, { ms: 640 }).then(() => { place.style.visibility = ''; Sfx.splash(); hop(place, 8); }));
        node.style.visibility = 'hidden'; node.classList.remove('glow');
        talk = talk.then(() => sc.say(said));
      },
    });
    Store.count(n, 'heard');
    await ask(quiz, wanted[0]);
    Store.count(n, 'right');
    pen.classList.add('chosen');
    await Promise.all(going); await talk;
    suds(sc, bath);
    await sc.lines(['Rub, rub, rub!']);
    crew.classList.add('is-happy'); Sfx.sparkle(); Confetti.burst(26);
    await sc.lines([() => Sfx.animal(who), `${cap(text)}!`, 'All clean!']);
    return { star: crew, say: text, clear: () => Promise.all([fadeAway(sc, bath), fadeAway(sc, pen)]) };
  },
});
// Foam all over the tub.
function suds(sc, bath) {
  const t = $('.tub', bath).getBoundingClientRect(), r = bath.getBoundingClientRect();
  Array.from({ length: 11 }, (_, i) => {
    const f = sc.add(el('div', 'foam', pic('foam')), bath);
    f.style.left = `${t.left - r.left + t.width * (0.12 + 0.76 * ((i * 7) % 11) / 10)}px`; f.style.top = `${t.top - r.top - t.height * (0.05 + 0.32 * ((i * 5) % 7) / 6)}px`;
    setTimeout(() => sc.alive && !Pause.n && Sfx.bubble(i % 6), i * 130);
    animate(f, [{ scale: '.2', opacity: 0 }, { scale: '1', opacity: 1, offset: 0.3 }, { scale: '1.15', opacity: 0 }], 1500, { delay: i * 130, easing: 'ease-out', fill: 'backwards' }).then(() => f.remove());
  });
}

// "Wash the pig and the cow!" Both into one tub, and then the child rubs them clean.
Scenes['farm-3'] = sc => starGame(sc, 'farm-3', {
  back: SCENERY.farm(), pool: WASH_BOTH, prize: x => x[0], intro: ['Oh no! Mud, mud, mud!', "Let's wash the animals!"],
  async round([a, b], { ask, i }) {
    const all = among(a, [b, ...shuffle(FARM.filter(x => x !== b))], [3, 3, 4, 4, 4][i]), yard = sc.add(el('div', `yard n${all.length}`)), order = `Wash the ${a} and the ${b}!`;
    let quiz;
    const nodes = all.map((w, k) => { const n = sc.add(button('beast muddy', muddyArt(w), w), yard); n.style.setProperty('--i', k); n.onclick = () => quiz.attempt(w, n); return n; });
    const pair = [a, b].map(w => nodes[all.indexOf(w)]);
    quiz = new PairQuiz(sc, {
      pair: [a, b], nodes: pair, wrongLine: nameIt, lines: [order], again: [order],
      onPart: (w, node) => { node.classList.add('picked'); Sfx.animal(w); hop(node, 10); if (!quiz.over) sc.say(`${cap(w)}!`); },
    });
    await ask(quiz, pair[0]);
    yard.classList.add('chosen');
    const bath = sc.add(el('div', 'bath twin', `${[a, b].map(w => `<div class="bather">${ANIMAL_ART[w]()}</div>`).join('')}${pic('tub', 'tub')}`)), bathers = $$('.bather', bath);
    bathers.forEach(n => { n.style.visibility = 'hidden'; });
    await Promise.all(pair.map((n, k) => { const way = fly(sc, ANIMAL_ART[[a, b][k]](), $('.body', n), bathers[k], { ms: 700 }); n.style.visibility = 'hidden'; return way; }));
    bathers.forEach(n => { n.style.visibility = ''; });
    yard.remove(); Sfx.splash();
    await scrub(sc, bath, bathers[0], a, i === 0, [bathers[1], b]);
    bathers.forEach(n => { n.classList.add('is-happy', 'is-open'); hop(n, 8); });
    Sfx.sparkle(); Confetti.burst(30);
    await sc.lines([() => Sfx.animal(a), `The ${a} is clean!`, () => Sfx.animal(b), `The ${b} is clean!`]);
    return { star: bathers[0], say: a, clear: () => fadeAway(sc, bath) };
  },
});

/* ---------- hill: the touching game ---------- */
// "Touch my eyes and my nose!"
Scenes['hill-2'] = sc => {
  let quiz, bear;
  return starGame(sc, 'hill-2', {
    back: SCENERY.hill(), pool: TOUCH_BOTH, prize: x => x[0], intro: ["Let's play a touching game!"],
    setup: () => { bear = touchBear(sc, (w, node) => quiz && quiz.attempt(w, node)); },
    async round([a, b], { ask }) {
      const order = `Touch my ${a} and my ${b}!`;
      quiz = new PairQuiz(sc, {
        pair: [a, b], nodes: [bear.spots[a], bear.spots[b]], wrongLine: partLine, lines: [order], again: [order],
        onPart: w => { hop(bear.bear, 3); if (!quiz.over) sc.say(`${cap(w)}!`); },
      });
      await ask(quiz, bear.spots[a][0]);
      Confetti.burst(20);
      await bear.react[b]();
      // Now the child does it for real: one thing after the other.
      const card = sc.add(el('div', 'your-turn', wordArt(a)));
      bear.bear.classList.add('is-happy');
      for (const w of [a, b]) {
        card.innerHTML = wordArt(w);
        animate(card, [{ scale: '.2', opacity: 0 }, { scale: '1', opacity: 1 }], 480);
        await sc.lines([`Now touch your ${w}!`]);
        for (const f of [523, 784]) { Sfx.marimba(f); hop(card, 5); await sc.wait(720); }
      }
      await sc.lines(['Great job!']);
      bear.bear.classList.remove('is-happy');
      card.innerHTML = wordArt(a);
      return { star: card, say: a, clear: () => card.remove() };
    },
  });
};

// "Paint my nose red!" The colour stays on until the game is over.
Scenes['hill-3'] = sc => {
  let quiz, bear;
  const put = text => {
    const [c, part] = partsOf(text);
    $$(`.on-${part}`, bear.bear).forEach(n => n.remove());
    // On the face the paint goes under eyes and mouth.
    const [where, how] = part === 'hands' ? [$('svg', bear.bear), 'beforeend'] : [$('image', bear.head), 'afterend'];
    const up = part === 'mouth' ? 14 : 0;      // the lips are above the middle of the touch area
    where.insertAdjacentHTML(how, HOT[part].map(([x, y, w, h]) => image(`dab-${c}`, w * 1.3, h * 1.3, `dab on-${part}`, x - w * 0.65, y - up - h * 0.65)).join(''));
  };
  // The part of the bear under a paint pot. Small fingers: close to the right one is good enough.
  const under = (pot, wanted) => {
    const size = bear.bear.getBoundingClientRect().width, far = w => Math.min(...bear.spots[w].map(n => apart(pot, n))) / size;
    const near = BODY.reduce((a, w) => (far(w) < far(a) ? w : a)), w = far(wanted) < far(near) + 0.06 ? wanted : near;
    return far(w) < 0.24 && [w, bear.head];
  };
  return starGame(sc, 'hill-3', {
    back: SCENERY.hill(), pool: FACE_PAINT, plan: () => oneOfEach(FACE_PAINT), prize: x => x, intro: ["Let's paint my face!"],
    setup: run => { bear = touchBear(sc, (w, node) => quiz && quiz.attempt(w, node)); run.list.slice(0, run.i).forEach(put); },
    async round(text, { ask, i }) {
      const [color, part] = partsOf(text), pots = sc.add(el('div', 'pots')), order = `Paint my ${part} ${color}!`;
      const nodes = among(color, shuffle(COLORS), [2, 3, 3, 4, 4][i]).map(c => { const b = sc.add(button('pot', paintPot(c), c), pots); carry(b, c, sc.root, () => quiz, () => under(b, part)); return b; });
      const pot = nodes.find(b => b.getAttribute('aria-label') === color);
      quiz = new PairQuiz(sc, {
        pair: [color, part], nodes: [pot, bear.spots[part]], wrongLine: w => (kindOf(w) === 'color' ? `${cap(w)}!` : partLine(w)), lines: [order], again: [order],
        onPart: (w, node) => { if (w === color) { node.classList.add('held'); hop(node, 8); } else hop(bear.bear, 3); if (!quiz.over) sc.say(`${cap(w)}!`); },
      });
      await ask(quiz, pot, bear.spots[part][0]);
      pots.classList.add('gone');
      await Promise.all(bear.spots[part].map(n => fly(sc, pic(`dab-${color}`), pot, n, { ms: 560 })));
      put(text); Sfx.splash(); Confetti.burst(24);
      bear.bear.classList.add('is-happy', 'is-open'); hop(bear.bear, 4);
      await sc.lines(['Hee hee hee!', `${cap(text)}!`]);
      bear.bear.classList.remove('is-open');
      return { star: bear.spots[part][0], say: text, clear: () => { bear.bear.classList.remove('is-happy'); pots.remove(); } };
    },
    async outro() { bear.bear.classList.add('is-happy', 'is-open'); Sfx.cheer(); await sc.lines(['Wow! Look at me!']); },
  });
};

/* ---------- town: which car? ---------- */
const PARKED = [[27, 32], [74, 32]], ON_WATER = [26, 358];
// Two of them on the road, a boat on the water. `all` are phrases such as "red car".
function parking(lanes, all, tap) {
  let k = 0;
  return all.map((x, i) => {
    const b = rideAt(partsOf(x)[1] === 'boat' ? ON_WATER : PARKED[k++], x, i);
    b.onclick = () => tap(x, b);
    lanes.append(b);
    return b;
  });
}
// The others: the same thing in another colour, then something else in the same colour. Only one boat has room.
function otherRides(text, n) {
  const [c, w] = partsOf(text), c2 = pick(COLORS.filter(x => x !== c)), on = shuffle(['car', 'bus'].filter(x => x !== w));
  const rest = w === 'boat' ? [`${c} ${on[0]}`, `${c2} ${on[1]}`] : [`${c2} ${w}`, `${c} boat`];
  return shuffle([text, ...rest.slice(0, n - 1)]);
}

// "Where is the red car?"
Scenes['town-2'] = sc => starGame(sc, 'town-2', {
  back: SCENERY.town(), pool: TRAFFIC, prize: x => x, intro: ['Welcome to Go-Go Town!'],
  setup: run => { if (!run.guests) run.guests = shuffle(ANIMALS); },
  async round(text, { ask, i, run }) {
    const word = partsOf(text)[1], guest = run.guests[i], lanes = sc.add(el('div', 'lanes'), sc.root), friend = sc.add(el('div', 'guest', ANIMAL_ART[guest]()), lanes), all = otherRides(text, i ? 3 : 2), line = `Where is the ${text}?`;
    let quiz;
    const nodes = parking(lanes, all, (x, b) => quiz.attempt(x, b)), target = nodes[all.indexOf(text)];
    quiz = new Quiz(sc, { word: text, target, lines: [`${cap(text)}!`, line], again: [`${cap(text)}!`, line] });
    await ask(quiz, target);
    lanes.classList.add('chosen'); target.classList.add('picked');
    await getIn(sc, friend, guest, target);
    await sc.lines([`${cap(text)}!`]);
    return { star: target, say: text, clear: async () => { await driveOff(sc, target, word); await fadeAway(sc, lanes); } };
  },
});

// "The cat wants the red bus." Who goes, and with what?
Scenes['town-3'] = sc => starGame(sc, 'town-3', {
  back: SCENERY.town(), pool: TRIPS, prize: x => x[1], intro: ['Welcome to Go-Go Town!'],
  async round([who, ride], { ask, i }) {
    const word = partsOf(ride)[1], lanes = sc.add(el('div', 'lanes waiting-two'), sc.root), all = otherRides(ride, i ? 3 : 2), line = `The ${who} wants the ${ride}.`;
    const guests = shuffle([who, pick(ANIMALS.filter(a => a !== who))]);
    let quiz;
    const friends = guests.map((a, k) => { const b = sc.add(button(`guest at-${k ? 'right' : 'left'}`, ANIMAL_ART[a](), a), lanes); carry(b, a, sc.root, () => quiz, () => seatFor(b)); return b; });
    const nodes = parking(lanes, all, (x, b) => quiz.attempt(x, b)), target = nodes[all.indexOf(ride)], friend = friends[guests.indexOf(who)];
    const seatFor = b => { const n = nodes.reduce((p, x) => (apart(b, x) < apart(b, p) ? x : p)); const [x, y] = middle(b), [X, Y] = middle(n), r = n.getBoundingClientRect(); return Math.abs(x - X) < r.width * 0.6 && Math.abs(y - Y) < r.height * 0.65 && [all[nodes.indexOf(n)], n]; };
    quiz = new PairQuiz(sc, {
      pair: [who, ride], nodes: [friend, target], wrongLine: nameIt, lines: [line], again: [line],
      onPart: (w, node) => { node.classList.add('picked'); hop(node, 8); if (w === who) Sfx.animal(who); if (!quiz.over) sc.say(`${cap(w)}!`); },
    });
    await ask(quiz, friend, target);
    lanes.classList.add('chosen');
    await getIn(sc, friend, who, target);
    await sc.lines([`${cap(ride)}!`]);
    return { star: target, say: ride, clear: async () => { await driveOff(sc, target, word); await fadeAway(sc, lanes); } };
  },
});

/* ---------- beach: who is doing it? ---------- */
// "Find the dancing duck!"
Scenes['beach-2'] = sc => starGame(sc, 'beach-2', {
  back: SCENERY.beach(), pool: BUSY, prize: x => x, intro: ["Let's play on the beach!"],
  async round(text, { ask, i }) {
    const [doing, who] = partsOf(text), order = `Find the ${text}!`;
    const { box } = await chooseOne(sc, ask, { place: 'sand', item: 'actor', all: twins(everyPair(Object.keys(DOING), ANIMALS), text, [2, 3, 3, 4, 4][i]), right: text, art: wordArt, lines: [order] });
    Confetti.burst(20);
    await sc.lines([() => Sfx.animal(who), `${cap(text)}!`]);
    box.remove();
    const troupe = await doTogether(sc, [DOING[doing]], who);
    return { star: troupe.children[1], say: text, clear: () => fadeAway(sc, troupe) };
  },
});

// "First jump, then run!" The order counts.
Scenes['beach-3'] = sc => starGame(sc, 'beach-3', {
  back: SCENERY.beach(), pool: FIRST_THEN, prize: x => x[1], intro: ["Let's play on the beach!"],
  async round([a, b], { ask, i }) {
    const all = among(a, [b, ...shuffle(ACTIONS)], [2, 3, 3, 4, 4][i]), actors = shuffle(ANIMALS), sand = sc.add(el('div', `sand n${all.length}`)), order = `First ${a}, then ${b}!`;
    let quiz, k = 0;
    const nodes = all.map((w, j) => { const n = sc.add(button('actor', actArt(w, actors[j]), w), sand); n.onclick = () => quiz.attempt(w, n); return n; });
    quiz = new StepQuiz(sc, {
      steps: [a, b], nodes: [a, b].map(w => nodes[all.indexOf(w)]), wrongLine: nameIt, lines: [order], again: [order],
      onPart: (w, node) => { node.classList.add('picked'); node.append(el('span', 'order-no', NUMBER_ART(NUMBERS[k++]))); hop(node, 8); if (!quiz.over) sc.say(`${cap(w)}!`); },
    });
    await ask(quiz, nodes[all.indexOf(a)]);
    sand.classList.add('chosen'); Confetti.burst(20);
    await sc.wait(700);
    sand.remove();
    const troupe = await doTogether(sc, [a, b], actors[all.indexOf(a)], order);
    return { star: troupe.children[1], say: b, clear: () => fadeAway(sc, troupe) };
  },
});

/* ---------- snow: dress up ---------- */
// The clothes are cut for somebody who sits facing us, so not for the duck.
const SITTING = ['bear', 'cat', 'dog', 'rabbit', 'pig', 'cow'];
// "Put on the blue hat!" Five things, and a friend is dressed from top to toe.
Scenes['snow-2'] = sc => {
  let table, friend, dress;
  return starGame(sc, 'snow-2', {
    back: SCENERY.snow(), pool: OUTFIT, plan: () => oneOfEach(OUTFIT), prize: x => x, intro: ["Brr! It's snowing.", "I'm cold! Help me, please!"],
    setup: run => {
      run.who = run.who || pick(SITTING.filter(a => a !== 'bear'));
      table = sc.add(el('div', 'table')); friend = sc.add(button('eater dresser', '<span class="body"></span>', run.who), table);
      dress = n => { $('.body', friend).innerHTML = ANIMAL_ART[run.who](run.list.slice(0, n).map(wearing)); friend.classList.toggle('cold', n < 3); };
      dress(run.i);
    },
    async round(text, { ask, i }) {
      const word = partsOf(text)[1], row = sc.add(el('div', 'fruits'), table), order = word === 'bag' ? `Give me the ${text}!` : `Put on the ${text}!`, all = twins(OUTFIT, text, [2, 3, 3, 4, 4][i]);
      let quiz;
      const { nodes, right } = dragRow(sc, {
        row, words: all, art: wordArt, zone: friend, quiz: () => quiz,
        onHold: b => { friend.classList.toggle('is-open', !!b); friend.classList.toggle('waiting', !!b); },
        onWrong: () => animate($('.body', friend), [0, -4, 4, -3, 0].map(r => ({ rotate: `${r}deg` })), 560, { easing: 'ease-in-out' }),
      });
      const target = nodes[all.indexOf(text)];
      quiz = new Quiz(sc, { word: text, target, lines: [order], again: [order] });
      await ask(quiz, target, $('.body', friend));
      const given = await sc.guard(right);
      given.style.opacity = 0; row.classList.add('gone');
      dress(i + 1);
      friend.classList.add('is-happy'); Sfx.pop(); Sfx.sparkle(); hop(friend, 6); Confetti.burst(20);
      await sc.lines([`${cap(text)}!`, `I like my ${word}!`]);
      return { star: friend, say: text, clear: () => { friend.classList.remove('is-happy', 'is-open'); row.remove(); } };
    },
    async outro() { friend.classList.add('is-happy', 'is-open', 'proud'); Sfx.good(); await sc.lines(["I'm warm now!", 'Thank you!']); },
  });
};

// "Who has the red hat and the blue scarf?" The same friend three or four times, dressed differently.
Scenes['snow-3'] = sc => starGame(sc, 'snow-3', {
  back: SCENERY.snow(), pool: LOOKS, prize: x => x[0], intro: ['Look! So many friends!'],
  setup: run => { if (!run.who || run.who.includes('duck')) run.who = shuffle(SITTING); },
  async round(look, { ask, i, run }) {
    const other = text => { const [c, w] = partsOf(text); return `${pick(COLORS.filter(x => x !== c))} ${w}`; }, name = l => l.join(', '), [a, b] = look, line = `Who has the ${a} and the ${b}?`;
    const all = among(name(look), shuffle([[other(a), b], [a, other(b)], [other(a), other(b)]]).map(name), [2, 3, 3, 4, 4][i]);
    const { box, target } = await chooseOne(sc, ask, { place: 'sand', item: 'actor', all, right: name(look), art: x => ANIMAL_ART[run.who[i]](x.split(', ').map(wearing)), lines: [line] });
    target.classList.add('is-happy', 'is-open'); Confetti.burst(24);
    await sc.lines([() => { Sfx.animal(run.who[i]); hop(target, 10); }, `${cap(a)}!`, `${cap(b)}!`, 'Great job!']);
    target.classList.remove('is-open');
    return { star: target, say: a, clear: () => fadeAway(sc, box) };
  },
});
