'use strict';
// The games of the second and third star. Two stars: listen to a phrase. Three stars: listen to a whole sentence.

/* ---------- meadow: hide and seek ---------- */
function openField(sc, items, draw, tap) {
  const field = sc.add(el('div', `field n${items.length}`));
  const spots = items.map((x, i) => {
    const b = button('spot', draw(x, i), x);
    b.style.setProperty('--i', i);
    b.onclick = () => tap(x, b);
    field.append(b);
    return b;
  });
  return { field, spots };
}

// "Where are the two cats?"
Scenes['meadow-2'] = sc => starGame(sc, 'meadow-2', {
  back: SCENERY.meadow(), pool: HERDS, prize: x => x, intro: ["Let's play hide and seek!"],
  async round(text, { ask, i }) {
    const [n, animal] = partsOf(text), covers = shuffle(['bush', 'stump', 'grass', 'rock']);
    const troop = x => { const [k, a] = partsOf(x), many = numberValue(k); return `<span class="hider"><span class="troop t${many}">${`<b class="mate">${ANIMAL_ART[a]()}</b>`.repeat(many)}</span></span>`; };
    const choices = twins(HERDS, text, [2, 3, 3, 4, 4][i]);
    let quiz;
    const { field, spots } = openField(sc, choices, (x, k) => `${troop(x)}<span class="cover">${PROPS[covers[k]]()}</span>`, (x, b) => quiz.attempt(x, b));
    field.classList.add('troops');
    const target = spots[choices.indexOf(text)], hider = $('.hider', target);
    const call = () => { Sfx.animal(animal); animate($('.cover', target), [0, -3, 3, -2, 0].map(r => ({ rotate: `${r}deg` })), 640, { easing: 'ease-in-out' }); };
    quiz = new Quiz(sc, {
      word: text, target,
      lines: [`${cap(text)}!`, call, `Where are the ${text}?`], again: [`${cap(text)}!`, `Where are the ${text}?`],
    });
    await ask(quiz, target);
    field.classList.add('found'); target.classList.add('out');
    hider.classList.add('is-open');
    Sfx.pop(); Confetti.burst(26);
    await sc.lines([() => { Sfx.animal(animal); hop(hider, 18); }, `${cap(text)}!`]);
    hider.classList.remove('is-open'); hider.classList.add('is-happy');
    // Bear counts them once more, one after another.
    for (const [k, m] of [...hider.querySelectorAll('.mate')].entries()) { hop(m, 16); Sfx.marimba([523, 587, 659][k]); await sc.say(`${cap(NUMBERS[k])}!`); }
    return { star: hider, say: text, clear: () => fadeAway(sc, field) };
  },
});

// "Find the cat with the red balloon!"
Scenes['meadow-3'] = sc => starGame(sc, 'meadow-3', {
  back: SCENERY.meadow(), pool: BALLOONS, prize: x => partsOf(x)[1], intro: ["Let's play hide and seek!"],
  async round(text, { ask, i }) {
    const [color, who] = partsOf(text);
    const everyone = [...new Set([...ANIMALS, who])].flatMap(a => COLORS.map(c => `${c} ${a}`)), choices = twins(everyone, text, [2, 3, 3, 4, 4][i]);
    const pal = x => { const [c, a] = partsOf(x); return `<span class="pal"><span class="pal-body">${ANIMAL_ART[a]()}</span><span class="pal-balloon">${svg(100, 160, line('M56 84C44 108 40 120 6 152', '#7a5a3c', 2.6), 'cord')}<span>${COLOR_ART(c)}</span></span></span>`; };
    let quiz;
    const { field, spots } = openField(sc, choices, pal, (x, b) => quiz.attempt(x, b));
    field.classList.add('pals');
    const target = spots[choices.indexOf(text)], star = $('.pal', target), order = `Find the ${who} with the ${color} balloon!`;
    quiz = new Quiz(sc, { word: text, target, lines: [order], again: [order] });
    await ask(quiz, target);
    field.classList.add('found'); target.classList.add('out');
    star.classList.add('is-open');
    Sfx.pop(); Confetti.burst(26);
    await sc.lines([() => { Sfx.animal(who); hop(star, 12); }, `Yes! The ${who} has a ${color} balloon!`]);
    star.classList.remove('is-open'); star.classList.add('is-happy');
    return { star, say: `${color} balloon`, clear: () => fadeAway(sc, field) };
  },
});

/* ---------- picnic: feed the friends ---------- */
// Somebody eats what lies on `plate` (the element the food comes from).
async function munch(sc, eater, plate, food) {
  eater.classList.add('is-open');
  await fly(sc, wordArt(food), plate, $('.mouthful', eater), { ms: 480 });
  eater.classList.remove('is-open'); eater.classList.add('is-chewing', 'is-happy');
  Sfx.crunch();
  await sc.wait(900);
  eater.classList.remove('is-chewing'); Confetti.burst(26); hop(eater, 8);
}
const eaterArt = a => `<span class="body">${ANIMAL_ART[a]()}</span><span class="mouthful"></span>`;

// "A red apple, please!" The bubble shows the picture only after a mistake.
Scenes['picnic-2'] = sc => starGame(sc, 'picnic-2', {
  back: SCENERY.picnic(), pool: DISHES, prize: x => x, intro: ["It's picnic time!"],
  setup: run => { if (!run.guests) run.guests = shuffle(ANIMALS); },
  async round(text, { ask, i, run }) {
    const guest = run.guests[i], table = sc.add(el('div', 'table'));
    const eater = sc.add(button('eater', eaterArt(guest), guest), table);
    const bubble = sc.add(el('div', 'bubble listen', `${pic('bubble')}<span class="want">${wordArt(text)}</span><span class="ear">${ICONS.speaker}</span>`), table);
    const row = sc.add(el('div', 'fruits'), table), choices = twins(DISHES, text, [2, 3, 3, 4, 4][i]);
    const showWant = () => { if (bubble.classList.contains('listen')) { bubble.classList.remove('listen'); hop(bubble); } };
    let quiz;
    bubble.onclick = () => quiz.repeat();
    const { nodes, right } = dragRow(sc, {
      row, words: choices, art: wordArt, zone: eater, quiz: () => quiz,
      onHold: b => { eater.classList.toggle('is-open', !!b); eater.classList.toggle('waiting', !!b); }, onWrong: showWant,
    });
    const target = nodes[choices.indexOf(text)], order = `${cap(withArticle(text))}, please!`;
    quiz = new Quiz(sc, { word: text, target, onGlow: showWant, lines: [`The ${guest} is hungry.`, () => Sfx.animal(guest), order], again: [order] });
    await ask(quiz, target, $('.body', eater));
    const plate = await sc.guard(right);
    plate.style.visibility = 'hidden';
    bubble.classList.add('gone'); row.classList.add('gone');
    await munch(sc, eater, plate, text);
    await sc.lines([`${cap(text)}!`, 'Thank you!']);
    return { star: eater, say: text, clear: () => fadeAway(sc, table) };
  },
});

// Two friends sit there and somebody is hungry: who, and what? Drag it over, or touch both in any order.
async function feedFriend(sc, ask, { who, food, guests, foods, line, thanks = ['Thank you!'] }) {
  const table = sc.add(el('div', 'table')), bench = sc.add(el('div', 'bench'), table), row = sc.add(el('div', 'fruits'), table);
  let quiz, eating;
  const eaters = guests.map(a => { const b = sc.add(button('eater', eaterArt(a), a), bench); b.onclick = () => quiz.attempt(a, b); return b; });
  const plates = foods.map(f => {
    const b = sc.add(button('fruit', wordArt(f), f), row);
    handOver(b, bench, () => !Pause.n && !quiz.over && !quiz.asleep, () => {
      // Dropped next to somebody: that says who and what at once.
      const at = b.getBoundingClientRect(), x = at.left + at.width / 2, far = n => { const r = n.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - x); };
      const dropped = !!b.style.translate, near = far(eaters[0]) < far(eaters[1]) ? 0 : 1, known = f === food && !quiz.open.has(f);
      if (!known && !quiz.attempt(f, b)) return;
      if (dropped && !quiz.over) quiz.attempt(guests[near], eaters[near]);
    });
    return b;
  });
  const eater = eaters[guests.indexOf(who)], plate = plates[foods.indexOf(food)];
  quiz = new PairQuiz(sc, {
    pair: [food, who], nodes: [plate, eater], wrongLine: nameIt, lines: [line], again: [line],
    onPart: (w, node) => {
      if (w === who) { eater.classList.add('is-open', 'waiting'); hop(eater, 8); Sfx.animal(who); } else node.classList.add('held');
      if (!quiz.over) { sc.say(`${cap(w)}!`); return; }
      eating = munch(sc, eater, plate, food);          // from the place where the food is right now
      plate.style.visibility = 'hidden';
    },
  });
  await ask(quiz, plate, eater);
  eater.classList.remove('waiting'); eater.classList.add('picked');
  row.classList.add('gone'); bench.classList.add('chosen');
  await eating;
  await sc.lines([`${cap(food)}!`, ...thanks]);
  return { star: eater, say: food, clear: () => fadeAway(sc, table) };
}
// "The dog wants a red apple."
Scenes['picnic-3'] = sc => starGame(sc, 'picnic-3', {
  back: SCENERY.picnic(), pool: WISHES, prize: x => x[1], intro: ["It's picnic time!"],
  round: ([who, food], { ask, i }) => feedFriend(sc, ask, {
    who, food, guests: shuffle([who, pick(ANIMALS.filter(a => a !== who))]), line: `The ${who} wants ${dishName(food)}.`,
    foods: twins(numberValue(partsOf(food)[0]) ? PLATES : DISHES, food, [2, 3, 3, 3, 4][i]),
  }),
});

/* ---------- bridge: build with your ears ---------- */
const pieceArt = w => (kindOf(w) === 'color' ? PLANK_ART(w) : NUMBER_ART(w));
// The valley, a bridge of `slots` planks and the friend who walks over it.
function valley(sc, run, slots, laid) {
  sc.stage.classList.add('valley');
  if (slots.length > 6) sc.stage.classList.add('long');
  sc.add(el('div', 'bank left')); sc.add(el('div', 'bank right'));
  sc.add(el('div', 'arc', pic('rainbow')));
  const deck = sc.add(el('div', 'deck', slots.map((w, i) => `<i class="gap ${kindOf(w)}${i < laid ? ' laid' : ''}">${i < laid ? pieceArt(w) : ''}</i>`).join('')));
  const walker = sc.add(el('div', 'walker', ANIMAL_ART[run.walker]()));
  walker.style.setProperty('--at', laid);
  const lay = async (w, node, k) => {
    const gap = deck.children[k];
    await fly(sc, pieceArt(w), node, gap, { ms: 620 });
    gap.innerHTML = pieceArt(w); gap.classList.remove('here'); gap.classList.add('laid');
    (kindOf(w) === 'color' ? Sfx.clunk : Sfx.splash).call(Sfx); hop(gap, 10);
  };
  return { deck, walker, lay, walkTo: k => { walker.style.setProperty('--at', k); walker.classList.add('is-happy'); hop(walker, 10); } };
}
const plankRow = (sc, words, tap) => {
  const row = sc.add(el('div', 'planks'));
  return { row, nodes: words.map((w, i) => { const b = sc.add(button('plank', pieceArt(w), w), row); b.style.setProperty('--i', i); b.onclick = () => tap(w, b); return b; }) };
};

// "Red and blue!" Both planks lie down where they belong, whichever comes first.
Scenes['bridge-2'] = sc => {
  let v;
  return starGame(sc, 'bridge-2', { chatty: true,
    back: SCENERY.bridge(), pool: [...COLOR_PAIRS, ...NUMBER_PAIRS], plan: () => [...shuffle(COLOR_PAIRS).slice(0, 2), pick(NUMBER_PAIRS)], prize: x => x[1], intro: ["Let's make a bridge!"],
    setup: run => { run.walker = run.walker || pick(ANIMALS); v = valley(sc, run, run.list.flat(), run.i * 2); },
    async round([a, b], { ask, i }) {
      const all = kindOf(a) === 'color' ? COLORS : NUMBERS, choices = shuffle([a, b, ...shuffle(all.filter(w => w !== a && w !== b)).slice(0, i ? 2 : 1)]), going = [], text = `${cap(a)} and ${b}!`;
      if (all === NUMBERS) choices.sort((x, y) => numberValue(x) - numberValue(y));
      let quiz;
      const { row, nodes } = plankRow(sc, choices, (w, n) => quiz.attempt(w, n));
      [0, 1].forEach(k => v.deck.children[i * 2 + k].classList.add('here'));
      quiz = new PairQuiz(sc, {
        pair: [a, b], nodes: [a, b].map(w => nodes[choices.indexOf(w)]), wrongLine: w => `${cap(w)}!`, lines: [text], again: [text],
        onPart: (w, node) => { node.style.visibility = 'hidden'; going.push(v.lay(w, node, i * 2 + (w === b ? 1 : 0))); if (!quiz.over) sc.say(`${cap(w)}!`); },
      });
      await ask(quiz, nodes[choices.indexOf(a)]);
      row.classList.add('chosen');
      await Promise.all(going);
      v.walkTo(i * 2 + 2);
      await sc.lines([text, 'Great job!']);
      row.remove();
      return { star: v.walker, say: b, clear: () => {} };
    },
    outro: run => crossBridge(sc, v.walker, run.walker, 9),
  });
};

// "Two red ones and one blue one, please!" Every plank can be taken again and again.
Scenes['bridge-3'] = sc => {
  let v;
  return starGame(sc, 'bridge-3', { chatty: true,
    back: SCENERY.bridge(), pool: PLANKS, plan: () => pickItems(PLANKS, 3), prize: x => x[0], intro: ["Let's make a bridge!"],
    setup: run => { run.walker = run.walker || pick(ANIMALS); v = valley(sc, run, run.list.flatMap(([a, b]) => [a, a, b]), run.i * 3); },
    async round([a, b], { ask, i }) {
      const choices = shuffle([a, b, ...shuffle(COLORS.filter(w => w !== a && w !== b)).slice(0, i ? 2 : 1)]), going = [], text = `Two ${a} ones and one ${b} one, please!`;
      let quiz, k = i * 3;
      const { row, nodes } = plankRow(sc, choices, (w, n) => quiz.attempt(w, n));
      [0, 1, 2].forEach(n => v.deck.children[k + n].classList.add('here'));
      quiz = new TakeQuiz(sc, {
        need: { [a]: 2, [b]: 1 }, nodes: Object.fromEntries(choices.map((w, n) => [w, nodes[n]])), wrongLine: null, lines: [text], again: [text],
        onPart: (w, node) => { hop(node, 8); going.push(v.lay(w, node, k++)); if (!quiz.over) sc.say(`${cap(w)}!`); },
      });
      await ask(quiz, nodes[choices.indexOf(a)]);
      row.classList.add('chosen');
      await Promise.all(going);
      v.walkTo(i * 3 + 3);
      await sc.lines(['Thank you!', 'Great job!']);
      row.remove();
      return { star: v.walker, say: a, clear: () => {} };
    },
    outro: run => crossBridge(sc, v.walker, run.walker, 12),
  });
};

/* ---------- cave: say more than one word ---------- */
async function talkingChests(sc, key, pool, plan) {
  const run = starRun(key, pool, plan), picture = w => TELL[w] || w;
  await openChests(sc, run, { picture, spoken: from => visit(sc, 'cave', from) });
  await growUp(sc, key, run.list.map(picture));
}
Scenes['cave-2'] = sc => talkingChests(sc, 'cave-2', [...HERDS, ...DISHES, ...PLATES], () => shuffle([...shuffle(HERDS).slice(0, 2), ...shuffle(DISHES).slice(0, 2), pick(PLATES)]));
Scenes['cave-3'] = sc => talkingChests(sc, 'cave-3', Object.keys(TELL), () => shuffle(Object.keys(TELL)).slice(0, 5));

/* ---------- party: a house full of guests ---------- */
const treehouse = sc => sc.add(el('div', 'house', PROPS.treehouse()));

// "Two cakes, please!" The child puts them there one by one, and they stay in the party house.
Scenes['party-2'] = sc => {
  const HANG = [[0.09, 0.3], [0.91, 0.28], [0.2, 0.2], [0.8, 0.2], [0.07, 0.46], [0.93, 0.44], [0.21, 0.4], [0.79, 0.4]], STAND = [[0.08, 0.64], [0.92, 0.64], [0.19, 0.62], [0.81, 0.62], [0.3, 0.65], [0.7, 0.65], [0.13, 0.7], [0.87, 0.7]];
  let lawn, house;
  const spot = { hang: 0, stand: 0 }, put = item => {
    const n = sc.add(el('span', `sticker k-${kindOf(item.id)} d-${item.id}`, `<span>${wordArt(item.id)}</span>`), lawn);
    n.style.left = `${item.x * 100}%`; n.style.top = `${item.y * 100}%`; n.style.zIndex = Math.round(item.y * 100);
    return n;
  };
  return starGame(sc, 'party-2', {
    back: SCENERY.party(), pool: TREATS, prize: x => x[1], intro: ["This is our party house!", "Let's make it pretty!"], next: 'party',
    setup: run => {
      house = treehouse(sc); lawn = sc.add(el('div', 'lawn'));
      run.put = run.put || [];
      run.put.forEach(item => { put(item); spot[item.y < 0.55 ? 'hang' : 'stand']++; });
    },
    async round([n, what], { ask, i, run }) {
      const row = sc.add(el('div', 'fruits treats')), order = `${cap(phrase(n, what))}, please!`, going = [];
      const choices = shuffle([what, ...shuffle(['cake', 'gift', 'star', 'lantern', 'flag'].filter(x => x !== what)).slice(0, i ? 2 : 1)]);
      let quiz, k = 0, talk = Promise.resolve(), last;
      const nodes = Object.fromEntries(choices.map(w => {
        const b = sc.add(button('fruit', wordArt(w), w), row);
        handOver(b, house, () => !Pause.n && !quiz.over && !quiz.asleep, () => quiz.attempt(w, b));
        return [w, b];
      }));
      quiz = new TakeQuiz(sc, {
        need: { [what]: numberValue(n) }, nodes, wrongLine: null, lines: [order], again: [order],
        onPart: (w, node) => {
          const said = `${cap(NUMBERS[k++])}!`, kind = ['star', 'lantern'].includes(w) ? 'hang' : 'stand', [x, y] = (kind === 'hang' ? HANG : STAND)[spot[kind]++ % 8], item = { id: w, x, y: y + (Math.random() - 0.5) * 0.03 };
          const s = last = put(item);
          run.put.push(item); s.style.visibility = 'hidden';
          going.push(fly(sc, wordArt(w), node, s, { ms: 560 }).then(() => { s.style.visibility = ''; Sfx.pop(); hop(s.firstChild, 12); }));
          talk = talk.then(() => sc.say(said));
        },
      });
      Store.count(n, 'heard');
      await ask(quiz, nodes[what], house);
      Store.count(n, 'right');
      await Promise.all(going); await talk;
      row.classList.add('gone'); Confetti.burst(26);
      await sc.lines(['Thank you!']);
      return { star: last, say: n, clear: () => fadeAway(sc, row) };
    },
    outro: async run => {
      // Everything stays, but nothing the child has put there before goes away for it.
      Store.s.party.push(...run.put.slice(0, Math.max(0, 24 - Store.s.party.length)));
      Store.save();
      sc.root.classList.add('party-on'); Sfx.sparkle();
      await sc.lines(['What a great party!']);
      sc.root.classList.remove('party-on');
    },
  });
};

// "The cat and the duck want to dance!"
Scenes['party-3'] = sc => starGame(sc, 'party-3', {
  back: SCENERY.party(), pool: DANCERS, prize: x => x[0], intro: ["It's party time!"], next: 'party',
  setup: () => { treehouse(sc); sc.ending.push(() => Music.stop()); },
  async round([a, b], { ask, i }) {
    const all = shuffle([a, b, ...shuffle(ANIMALS.filter(x => x !== a && x !== b)).slice(0, i ? 2 : 1)]), floor = sc.add(el('div', `dancers n${all.length}`)), wish = `The ${a} and the ${b} want to dance!`;
    let quiz;
    const nodes = all.map(x => { const n = sc.add(button('dancer', `<span class="jig">${ANIMAL_ART[x]()}</span>`, x), floor); n.onclick = () => quiz.attempt(x, n); return n; }), pair = [a, b].map(x => nodes[all.indexOf(x)]);
    quiz = new PairQuiz(sc, {
      pair: [a, b], nodes: pair, wrongLine: w => `${cap(w)}!`, lines: [wish], again: [wish],
      onPart: (w, node) => { node.classList.add('picked', 'is-happy'); Sfx.animal(w); hop(node, 10); if (!quiz.over) sc.say(`${cap(w)}!`); },
    });
    await ask(quiz, pair[0]);
    await sc.wait(500);
    floor.classList.add('dancing'); Music.start(); Confetti.burst(40);
    await sc.lines(["Let's dance!"]);
    await sc.wait(2600);
    Music.stop(); floor.classList.remove('dancing');
    return { star: pair[0], say: a, clear: () => fadeAway(sc, floor) };
  },
});
