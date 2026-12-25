'use strict';
// Fourth map, the games of the second and third star: garden, reef, castle, hugs, room.

/* ---------- everything these games can say ---------- */
const HARVEST = VEGGIES.flatMap(w => [`big ${w}`, `small ${w}`]);
const VEGGIES_FOR = [['rabbit', 'big carrot'], ['cow', 'big corn'], ['pig', 'small pumpkin'], ['bear', 'big tomato'], ['sheep', 'small potato'], ['horse', 'small carrot'], ['monkey', 'big potato'], ['hen', 'small corn']];
const SHOALS = SEA.flatMap(w => [phrase('two', w), phrase('three', w)]);
const ON_TOP = [['crab', 'whale'], ['whale', 'crab'], ['turtle', 'dolphin'], ['octopus', 'turtle'], ['crab', 'octopus'], ['dolphin', 'whale'], ['turtle', 'whale'], ['octopus', 'dolphin']];
const PANES = ['blue circle', 'yellow circle', 'red square', 'green square', 'purple triangle', 'red triangle', 'red heart', 'blue heart', 'green diamond', 'yellow diamond'];
const BLOCKS = [['red triangle', 'blue square'], ['yellow circle', 'red square'], ['red heart', 'yellow square'], ['blue circle', 'green square'], ['green triangle', 'purple square'], ['purple heart', 'blue square'], ['yellow diamond', 'green square'], ['red circle', 'yellow square']];
const MOODS = ['happy cat', 'sad dog', 'angry lion', 'sleepy panda', 'scared rabbit', 'sad monkey', 'happy pig', 'sleepy cat', 'angry cow', 'scared zebra'];
const TWO_MOODS = [['happy cat', 'sad dog'], ['sleepy panda', 'happy rabbit'], ['angry lion', 'scared rabbit'], ['happy pig', 'angry cow'], ['sad monkey', 'sleepy cat'], ['scared zebra', 'happy lion'], ['sleepy bear', 'sad rabbit'], ['happy dog', 'angry cat']];
const IN_THE_DARK = ['red cup', 'blue cup', 'green chair', 'red chair', 'blue bed', 'purple bed', 'yellow hat', 'green shoes', 'red ball', 'blue bag'];
const HIDDEN = [['cat', 'under', 'table'], ['cat', 'on', 'bed'], ['dog', 'under', 'table'], ['dog', 'on', 'chair'], ['rabbit', 'on', 'table'], ['ball', 'under', 'table'], ['ball', 'on', 'bed'], ['hat', 'on', 'table'], ['bear', 'on', 'bed'], ['book', 'on', 'chair']];
SAY_ALOUD.push(...HARVEST, ...SHOALS, ...PANES, ...BLOCKS.map(x => x[0]).filter(x => !PANES.includes(x)), ...MOODS, ...IN_THE_DARK);

/* ---------- garden: big and small ---------- */
// "Find the big carrot!" Then pull, pull, pull.
Scenes['garden-2'] = sc => {
  let rabbit, crate;
  return starGame(sc, 'garden-2', {
    back: SCENERY.garden(), pool: HARVEST, prize: x => x, intro: ['Welcome to the garden!', "Let's pull some veggies!"],
    setup: run => { rabbit = sc.add(el('div', 'gardener', ANIMAL_ART.rabbit())); crate = sc.add(el('div', 'crate', `<span class="kept"></span>${pic('basket')}`)); keepIn(crate, run.list.slice(0, run.i)); },
    async round(text, { ask, i, run }) {
      const [size, w] = partsOf(text), other = pick(VEGGIES.filter(x => x !== w)), order = `Find the ${text}!`, swap = size === 'big' ? 'small' : 'big';
      const all = among(text, [`${swap} ${w}`, ...shuffle([`${size} ${other}`, `${swap} ${other}`])], [2, 3, 3, 4, 4][i]);
      const { box, target } = await chooseOne(sc, ask, { place: 'patch', item: 'plant', all, right: text, art: plantArt, lines: [order] });
      await pullOut(sc, target, { first: !i, rabbit, word: text, goal: $('.kept', crate) });
      keepIn(crate, run.list.slice(0, i + 1)); Sfx.clunk(); hop(crate, 5);
      await sc.lines(['Pop!', `${cap(text)}!`]);
      return { star: rabbit, say: text, clear: () => { rabbit.classList.remove('is-happy'); return fadeAway(sc, box); } };
    },
    outro: async () => { rabbit.classList.add('is-happy'); await sc.lines(['Look at our basket!', 'Yummy veggies!']); },
  });
};

// "The rabbit wants the big carrot."
Scenes['garden-3'] = sc => starGame(sc, 'garden-3', {
  back: SCENERY.garden(), pool: VEGGIES_FOR, prize: x => x[1], intro: ['Welcome to the garden!', 'Yummy veggies!'],
  round([who, food], { ask, i }) {
    const [size, w] = partsOf(food), swap = size === 'big' ? 'small' : 'big', other = pick(VEGGIES.filter(x => x !== w));
    return feedFriend(sc, ask, {
      who, food, guests: shuffle([who, pick(ANIMALS.filter(a => a !== who))]), foods: among(food, [`${swap} ${w}`, ...shuffle([`${size} ${other}`, `${swap} ${other}`])], [2, 3, 3, 4, 4][i]),
      line: `The ${who} wants the ${food}.`,
    });
  },
});

/* ---------- reef: friends under water ---------- */
const swimArt = (inner, i) => `<span class="glide" style="--i:${i}">${inner}</span>`;
const SITS = { whale: -5, dolphin: 1, octopus: -4, crab: -2, turtle: 5 };                 // how far down the upper one sits, in percent
const stackArt = (a, b) => `<span class="stack"><b class="rider" style="top:${SITS[b]}%">${wordArt(a)}</b><b class="mount">${wordArt(b)}</b></span>`;
const submarine = sc => { const sub = sc.add(button('sub', pic('sub'), 'submarine')); sub.onclick = () => { Sfx.bubble(3); if (sc.quiz && !sc.quiz.over) sc.quiz.repeat(); }; return sub; };
// "Where are the three dolphins?"
Scenes['reef-2'] = sc => {
  let sub;
  return starGame(sc, 'reef-2', {
    back: SCENERY.reef(), pool: SHOALS, prize: x => x, intro: [() => Sfx.splash(), 'Down, down, down!', "Let's look for sea animals!"],
    setup: () => { sub = submarine(sc); },
    async round(text, { ask, i }) {
      const w = partsOf(text)[1], line = `Where are the ${text}?`;
      const { box, target } = await chooseOne(sc, ask, { place: 'shoal', item: 'swimmer', all: twins(SHOALS, text, [2, 3, 3, 4, 4][i]), right: text, art: (x, k) => swimArt(wordArt(x), k), lines: [`${cap(text)}!`, () => Sfx.sea(w), line], again: [`${cap(text)}!`, line] });
      await diveTo(sc, sub, target);
      Sfx.sea(w); Confetti.burst(16);
      for (const [k, m] of $$('.mate', target).entries()) { hop(m, 14); Sfx.marimba([523, 587, 659][k]); await sc.say(`${cap(NUMBERS[k])}!`); }
      await sc.lines([`${cap(text)}!`]);
      return { star: target, say: text, clear: async () => { sub.style.translate = ''; await fadeAway(sc, box); await sc.wait(500); } };
    },
    outro: () => sc.lines(['Up, up, up!', 'Goodbye, sea friends!']),
  });
};

// "Find the crab on the whale!" And once the whale on the crab.
Scenes['reef-3'] = sc => {
  let sub;
  return starGame(sc, 'reef-3', {
    back: SCENERY.reef(), pool: ON_TOP, prize: x => x[0], intro: [() => Sfx.splash(), 'Down, down, down!', "Let's look for sea animals!"],
    setup: () => { sub = submarine(sc); },
    async round([a, b], { ask, i }) {
      const name = (x, y) => `${x} on ${y}`, c = pick(SEA.filter(x => x !== a && x !== b)), order = `Find the ${a} on the ${b}!`;
      const all = among(name(a, b), [name(b, a), ...shuffle([name(c, b), name(a, c)])], [2, 3, 3, 4, 4][i]);
      const { box, target } = await chooseOne(sc, ask, { place: 'shoal', item: 'swimmer', all, right: name(a, b), art: (x, k) => swimArt(stackArt(...x.split(' on ')), k), lines: [order] });
      await diveTo(sc, sub, target);
      target.classList.add('s-dolphin');
      Sfx.sea(b); Confetti.burst(24);
      await sc.lines(['Wow! Look at that!', ...SEA_SAYS[b]]);
      return { star: target, say: a, clear: async () => { sub.style.translate = ''; await fadeAway(sc, box); await sc.wait(500); } };
    },
    outro: () => sc.lines(['Up, up, up!', 'Goodbye, sea friends!']),
  });
};

/* ---------- castle: colours and shapes ---------- */
// "Put the blue circle on the castle!"
Scenes['castle-2'] = sc => {
  let table, fort;
  return starGame(sc, 'castle-2', {
    back: SCENERY.castle(), pool: PANES, plan: () => oneOfEach(PANES), prize: x => x, intro: ['Look! A castle!', 'It needs some windows!'],
    setup: run => { table = sc.add(el('div', 'table')); fort = castleFort(sc, table); run.list.slice(0, run.i).forEach(x => lightWindow(fort, x)); },
    async round(text, { ask, i }) {
      const w = partsOf(text)[1], row = sc.add(el('div', 'fruits'), table), all = twins(PANES, text, [2, 3, 3, 4, 4][i]), order = `Put the ${text} on the castle!`;
      let quiz;
      const { nodes, right } = dragRow(sc, {
        row, words: all, art: wordArt, zone: fort, quiz: () => quiz, onHold: b => fort.classList.toggle('waiting', !!b),
        onWrong: () => animate(fort, [0, -2, 2, -1, 0].map(r => ({ rotate: `${r}deg` })), 560, { easing: 'ease-in-out' }),
      });
      const target = nodes[all.indexOf(text)];
      quiz = new Quiz(sc, { word: text, target, lines: [order], again: [order] });
      await ask(quiz, target, fort);
      const given = await sc.guard(right);
      given.style.opacity = 0; row.classList.add('gone');
      await fly(sc, wordArt(text), given, $(`.h-${w}`, fort), { ms: 620 });
      const hole = lightWindow(fort, text);
      Sfx.clunk(); Sfx.sparkle(); Confetti.burst(20);
      animate(hole, [{ scale: '1.5' }, { scale: '1' }], 420);
      await sc.lines([`${cap(text)}!`, `A ${w} window!`]);
      return { star: hole, say: text, clear: () => row.remove() };
    },
    outro: async () => { fort.classList.add('lit'); Sfx.good(); await sc.lines(['Wow! What a pretty castle!']); },
  });
};

// "Put the red triangle on the blue square!" One block on another.
Scenes['castle-3'] = sc => starGame(sc, 'castle-3', {
  back: SCENERY.castle(), pool: BLOCKS, prize: x => x[0], intro: ["Let's play with blocks!"],
  async round([a, b], { ask, i }) {
    const swap = x => { const [c, w] = partsOf(x); return `${pick(COLORS.filter(y => y !== c))} ${w}`; }, all = among(a, [b, ...shuffle([swap(a), swap(b)])], [3, 3, 4, 4, 4][i]), order = `Put the ${a} on the ${b}!`;
    const table = sc.add(el('div', 'table')), site = sc.add(el('div', 'site', '<i class="on-top"></i><i class="below"></i>'), table), row = sc.add(el('div', 'fruits'), table);
    let quiz;
    const nodes = all.map(x => { const n = sc.add(button('fruit', wordArt(x), x), row); handOver(n, site, () => !Pause.n && !quiz.over && !quiz.asleep, () => quiz.attempt(x, n)); return n; }), pair = [a, b].map(x => nodes[all.indexOf(x)]);
    quiz = new PairQuiz(sc, {
      pair: [a, b], nodes: pair, wrongLine: null, lines: [order], again: [order],
      onPart: (x, node) => { node.classList.add('held'); hop(node, 8); if (!quiz.over) sc.say(`${cap(x)}!`); },
    });
    await ask(quiz, pair[0], site);
    // The lower one lies down first, whatever was touched first.
    const [top, below] = [...site.children], lay = async (x, node, place) => { const way = fly(sc, wordArt(x), node, place, { ms: 620 }); node.style.visibility = 'hidden'; await way; place.innerHTML = wordArt(x); Sfx.clunk(); hop(place, 6); };
    await lay(b, pair[1], below);
    await lay(a, pair[0], top);
    row.classList.add('gone'); Sfx.good(); Confetti.burst(24); hop(site, 8);
    await sc.lines([`${cap(a)}!`, `${cap(b)}!`, 'Great job!']);
    return { star: site, say: a, clear: () => fadeAway(sc, table) };
  },
});

/* ---------- hugs: how do they feel? ---------- */
const CUDDLY = [...ANIMALS, ...FARM, ...ZOO].filter(a => !FACES[a].bill), ANY_MOOD = everyPair(FEELINGS, CUDDLY);
// "Where is the sad dog?"
Scenes['hugs-2'] = sc => starGame(sc, 'hugs-2', {
  back: SCENERY.hugs(), pool: MOODS, prize: x => x, intro: ['Welcome to the hug house!', 'How do you feel?'],
  async round(text, { ask, i }) {
    const [mood, who] = partsOf(text), line = `Where is the ${text}?`;
    const { box, target } = await chooseOne(sc, ask, { place: 'yard moody', item: 'beast', all: twins(ANY_MOOD, text, [2, 3, 3, 4, 4][i]), right: text, art: x => `<span class="body">${wordArt(x)}</span>`, lines: [`${cap(text)}!`, () => Sfx.feeling(mood), line], again: [`${cap(text)}!`, line] });
    await sc.lines([() => Sfx.animal(who), `${cap(text)}!`]);
    const bear = await giveHug(sc, target, mood);
    return { star: target, say: text, clear: () => Promise.all([fadeAway(sc, box), fadeAway(sc, bear)]) };
  },
});

// "The cat is happy, and the dog is sad." Two friends on every card.
Scenes['hugs-3'] = sc => starGame(sc, 'hugs-3', {
  back: SCENERY.hugs(), pool: TWO_MOODS, prize: x => x[1], intro: ['Welcome to the hug house!', 'Look at my friends!'],
  async round(pair, { ask, i }) {
    const [[f, a], [g, b]] = pair.map(partsOf), name = (x, y) => `${x} ${a}, ${y} ${b}`, h = pick(FEELINGS.filter(x => x !== f && x !== g)), line = `The ${a} is ${f}, and the ${b} is ${g}.`;
    const all = among(name(f, g), [name(g, f), ...shuffle([name(f, h), name(h, g)])], [2, 2, 3, 3, 3][i]);
    const { box, target } = await chooseOne(sc, ask, { place: 'duos', item: 'duo', all, right: name(f, g), art: x => x.split(', ').map(y => `<span class="half">${wordArt(y)}</span>`).join(''), lines: [line] });
    Confetti.burst(16);
    await sc.lines([() => Sfx.feeling(g), line]);
    const needs = COMFORT[g].end ? 1 : COMFORT[f].end ? 0 : 1, bear = await giveHug(sc, target.children[needs], [f, g][needs]);
    return { star: target, say: b, clear: () => Promise.all([fadeAway(sc, box), fadeAway(sc, bear)]) };
  },
});

/* ---------- room: with the torch ---------- */
// The dark lies over everything; what is found stays bright.
// The torch starts on one of the things; the very first time on the right one, where the hand points.
async function findInTheDark(sc, ask, light, i, o) {
  const found = await chooseOne(sc, async (quiz, target) => { light.shineOn(i ? pick([...target.parentNode.children]) : target); await ask(quiz, target); }, { place: 'field gloom', item: 'spot', ...o });
  found.target.classList.add('lit', 'out'); Confetti.burst(18); Sfx.sparkle();
  hop(found.target, 10);
  return found;
}
// "Find the red cup!"
Scenes['room-2'] = sc => {
  let light;
  return starGame(sc, 'room-2', {
    back: SCENERY.room(), pool: IN_THE_DARK, prize: x => x, intro: ["It's dark!", "Let's use the light!"],
    setup: () => { light = torch(sc); light.dark.classList.add('dusk'); },             // not so dark that red looks like blue
    async round(text, { ask, i }) {
      const order = `Find the ${text}!`, { box, target } = await findInTheDark(sc, ask, light, i, { all: twins(everyPair(COLORS, ['cup', 'chair', 'bed', 'hat', 'shoes', 'ball', 'bag']), text, [2, 3, 3, 4, 4][i]), right: text, art: wordArt, lines: [order] });
      await sc.lines([`${cap(text)}!`, 'Great job!']);
      return { star: target, say: text, clear: () => fadeAway(sc, box) };
    },
    outro: async () => { light.dark.classList.add('off'); Sfx.good(); await sc.lines(['What a cozy room!']); },
  });
};

// Somebody or something on a piece of furniture, or under it.
const placeArt = (a, where, b) => `<span class="set set-${b} is-${where}"><b class="what${kindOf(a) === 'animal' ? '' : ' wee'}">${wordArt(a)}</b><b class="furniture">${pic(b)}</b></span>`;
// "Find the cat under the table!"
Scenes['room-3'] = sc => {
  let light;
  return starGame(sc, 'room-3', {
    back: SCENERY.room(), pool: HIDDEN, prize: x => x[0], intro: ["It's dark!", "Let's use the light!"],
    setup: () => { light = torch(sc); },
    async round([a, where, b], { ask, i }) {
      const name = (x, p, y) => `${x} ${p} ${y}`, c = pick(['cat', 'dog', 'rabbit', 'bear'].filter(x => x !== a)), order = `Find the ${a} ${where} the ${b}!`;
      const near = b === 'table' ? name(a, where === 'on' ? 'under' : 'on', b) : name(a, 'under', 'table');
      const all = among(name(a, where, b), [near, ...shuffle([name(c, where, b), name(a, 'on', pick(['bed', 'chair', 'table'].filter(x => x !== b)))])], [2, 3, 3, 4, 4][i]);
      const { box, target } = await findInTheDark(sc, ask, light, i, { all, right: name(a, where, b), art: x => placeArt(...x.split(' ')), lines: [order] });
      Sfx.word(a);
      await sc.lines([`I see the ${a}!`, 'Great job!']);
      return { star: target, say: a, clear: () => fadeAway(sc, box) };
    },
    outro: async () => { light.dark.classList.add('off'); Sfx.good(); await sc.lines(['What a cozy room!']); },
  });
};
