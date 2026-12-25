'use strict';
// Third map, the games of the second and third star: zoo, kitchen, toys, home, sky.

/* ---------- everything these games can say ---------- */
const PHOTO_BOTH = [['lion', 'zebra'], ['monkey', 'panda'], ['elephant', 'monkey'], ['panda', 'lion'], ['zebra', 'elephant'], ['lion', 'monkey'], ['panda', 'zebra'], ['elephant', 'panda']];
const PHOTO_WITH = [['lion', 'blue hat'], ['monkey', 'red hat'], ['elephant', 'green coat'], ['panda', 'purple scarf'], ['zebra', 'blue bag'], ['lion', 'yellow coat'], ['panda', 'red shoes'], ['elephant', 'red hat']];
const FOOD_FOR = [['milk', 'cat'], ['bread', 'duck'], ['egg', 'dog'], ['cake', 'bear'], ['ice cream', 'monkey'], ['milk', 'panda'], ['bread', 'elephant'], ['cake', 'pig'], ['ice cream', 'rabbit'], ['egg', 'lion']];
const RECIPES = [['egg', 'milk'], ['milk', 'banana'], ['bread', 'egg'], ['apple', 'milk'], ['milk', 'strawberry'], ['egg', 'bread'], ['banana', 'egg'], ['strawberry', 'milk']];
const PLAYTHINGS = ['red ball', 'blue ball', 'green kite', 'yellow kite', 'blue robot', 'red robot', 'purple doll', 'green doll', 'yellow yo-yo', 'blue yo-yo'];
const TIDY_BOTH = [['red ball', 'blue robot'], ['green kite', 'red ball'], ['purple doll', 'yellow kite'], ['blue ball', 'green doll'], ['red robot', 'blue yo-yo'], ['yellow yo-yo', 'purple doll'], ['blue robot', 'green kite'], ['yellow kite', 'blue ball']];
const AT_HOME = [['mom', 'dad'], ['grandma', 'grandpa'], ['mom', 'baby'], ['dad', 'baby'], ['grandpa', 'mom'], ['grandma', 'dad'], ['baby', 'grandma'], ['dad', 'grandpa']];
const FAMILY_FUN = [['grandma', 'dance'], ['dad', 'sleep'], ['baby', 'eat'], ['mom', 'jump'], ['grandpa', 'run'], ['baby', 'sleep'], ['grandpa', 'dance'], ['mom', 'eat'], ['dad', 'jump'], ['grandma', 'run']];
const IN_THE_SKY = ['two stars', 'three stars', 'four stars', 'five stars', 'two clouds', 'three clouds', 'four clouds', 'two moons', 'three moons', 'two suns'];
const SKY_MIX = [['star', 'moon'], ['cloud', 'sun'], ['star', 'cloud'], ['cloud', 'star'], ['moon', 'star'], ['star', 'sun'], ['cloud', 'moon'], ['moon', 'cloud']];
SAY_ALOUD.push(...PLAYTHINGS, ...IN_THE_SKY);
const callOf = w => (w === 'baby' ? 'The baby' : CALL[w]);
const ING = Object.fromEntries(Object.entries(DOING).map(([ing, w]) => [w, ing]));

/* ---------- zoo: photos ---------- */
const BEASTS = [...ZOO, ...FARM];
// "Take a photo of the lion and the zebra!"
Scenes['zoo-2'] = sc => starGame(sc, 'zoo-2', {
  back: SCENERY.zoo(), pool: PHOTO_BOTH, prize: x => x[0], intro: ['Welcome to the zoo!', "Let's take some photos!"],
  async round([a, b], { ask, i }) {
    const all = among(a, [b, ...shuffle(ZOO)], [3, 3, 4, 4, 4][i]), yard = sc.add(el('div', `yard n${all.length}`)), order = `Take a photo of the ${a} and the ${b}!`;
    let quiz;
    const nodes = all.map((w, k) => { const n = sc.add(button('beast', `<span class="body">${ANIMAL_ART[w]()}</span>`, w), yard); n.style.setProperty('--i', k); n.onclick = () => quiz.attempt(w, n); return n; });
    quiz = new PairQuiz(sc, {
      pair: [a, b], nodes: [a, b].map(w => nodes[all.indexOf(w)]), wrongLine: nameIt, lines: [order], again: [order],
      onPart: (w, node) => { node.classList.add('picked', 'is-happy'); Sfx.animal(w); hop(node, 10); if (!quiz.over) sc.say(`${cap(w)}!`); },
    });
    await ask(quiz, nodes[all.indexOf(a)]);
    yard.classList.add('chosen');
    const photo = await takePhoto(sc, ANIMAL_ART[a]() + ANIMAL_ART[b](), 'twin');
    await sc.lines([`${cap(a)}!`, `${cap(b)}!`, 'What a nice photo!']);
    return { star: photo, say: a, clear: () => Promise.all([fadeAway(sc, photo), fadeAway(sc, yard)]) };
  },
});

// "Take a photo of the lion with the blue hat!"
Scenes['zoo-3'] = sc => starGame(sc, 'zoo-3', {
  back: SCENERY.zoo(), pool: PHOTO_WITH, prize: x => x[1], intro: ['Welcome to the zoo!', "Let's take some photos!"],
  async round([who, thing], { ask, i }) {
    const [c, w] = partsOf(thing), name = (a, t) => `${a}, ${t}`, dressed = x => { const [a, t] = x.split(', '); return ANIMAL_ART[a]([wearing(t)]); }, order = `Take a photo of the ${who} with the ${thing}!`;
    const someone = () => pick(ZOO.filter(a => a !== who)), paint = `${pick(COLORS.filter(x => x !== c))} ${w}`, cloth = `${c} ${pick(CLOTHES.filter(x => x !== w))}`;
    const all = among(name(who, thing), [...shuffle([name(who, paint), name(someone(), thing)]), name(who, cloth), name(someone(), paint)], [2, 3, 3, 4, 4][i]);
    const { box, target } = await chooseOne(sc, ask, { place: 'yard', item: 'beast', all, right: name(who, thing), art: x => `<span class="body">${dressed(x)}</span>`, lines: [order] });
    target.classList.add('is-happy'); hop(target, 8); Sfx.animal(who);
    const photo = await takePhoto(sc, dressed(name(who, thing)));
    await sc.lines([`${cap(thing)}!`, 'What a nice photo!']);
    return { star: photo, say: thing, clear: () => Promise.all([fadeAway(sc, photo), fadeAway(sc, box)]) };
  },
});

/* ---------- kitchen: serve and cook ---------- */
// "Milk for the cat, please!"
Scenes['kitchen-2'] = sc => starGame(sc, 'kitchen-2', {
  back: SCENERY.kitchen(), pool: FOOD_FOR, prize: x => x[0], intro: ["Let's make breakfast!"],
  round: ([food, who], { ask, i }) => feedFriend(sc, ask, {
    who, food, guests: shuffle([who, pick(ANIMALS.filter(a => a !== who))]), foods: among(food, shuffle(FOOD), [2, 3, 3, 4, 4][i]),
    line: `${cap(withArticle(food))} for the ${who}, please!`,
  }),
});

// "First the egg, then the milk!" Into the bowl, stir, and something good comes out.
Scenes['kitchen-3'] = sc => {
  let chef, bowl, counter;
  return starGame(sc, 'kitchen-3', {
    back: SCENERY.kitchen(), pool: RECIPES, prize: x => x[0], intro: ["I'm hungry!", "Let's cook!"],
    setup: () => {
      chef = sc.add(el('div', 'chef', ANIMAL_ART.bear()));
      counter = sc.add(el('div', 'counter', pic('counter')), sc.root);
      bowl = sc.add(el('div', 'bowl', pic('bowl')), sc.root);
    },
    async round([a, b], { ask, i }) {
      const all = among(a, [b, ...shuffle(['egg', 'milk', 'bread', 'apple', 'banana', 'strawberry'])], [2, 3, 3, 4, 4][i]), shelf = sc.add(el('div', `shelf-row n${all.length}`)), order = `First the ${a}, then the ${b}!`, going = [];
      let quiz;
      const nodes = all.map(w => { const n = sc.add(button('dish', wordArt(w), w), shelf); n.onclick = () => quiz.attempt(w, n); return n; });
      quiz = new StepQuiz(sc, {
        steps: [a, b], nodes: [a, b].map(w => nodes[all.indexOf(w)]), wrongLine: nameIt, lines: [order], again: [order],
        onPart: (w, node) => {
          going.push(fly(sc, wordArt(w), node, bowl, { ms: 640 }).then(() => { Sfx.splash(); hop(bowl, 8); }));
          node.style.visibility = 'hidden';
          if (!quiz.over) sc.say(`${cap(w)}!`);
        },
      });
      await ask(quiz, nodes[all.indexOf(a)]);
      await Promise.all(going);
      shelf.classList.add('gone'); chef.classList.add('is-happy');
      const stirring = animate(bowl, [0, -6, 6, -6, 6, -6, 6, 0].map(r => ({ rotate: `${r}deg` })), 1700, { easing: 'ease-in-out' });
      [0, 1, 2, 3].forEach(k => setTimeout(() => sc.alive && Sfx.bubble(k), k * 380));
      await sc.lines(['Stir, stir, stir!']);
      await sc.guard(stirring);
      const meal = sc.add(el('div', 'meal', wordArt(['cake', 'ice cream', 'bread'][i % 3])), sc.root);
      animate(meal, [{ translate: '0 60%', scale: '.2' }, { translate: '0 -12%', scale: '1.12', offset: 0.65 }, { translate: '0 0', scale: '1' }], 620);
      Sfx.cork(); Confetti.burst(26); chef.classList.add('is-open'); hop(chef, 6);
      await sc.lines(['Yum, yum, yum!']);
      chef.classList.remove('is-open'); chef.classList.add('is-chewing'); Sfx.crunch();
      await sc.wait(700);
      chef.classList.remove('is-chewing');
      return { star: chef, say: b, clear: () => { chef.classList.remove('is-happy'); shelf.remove(); return fadeAway(sc, meal); } };
    },
    outro: () => { counter.remove(); bowl.remove(); },
  });
};

/* ---------- toys: tidy up ---------- */
const toyShelf = (sc, table, run, words) => { const box = toyBox(sc, table); keepIn(box, words(run)); return box; };
// "Put the red ball in the box!"
Scenes['toys-2'] = sc => {
  let table, box;
  return starGame(sc, 'toys-2', {
    back: SCENERY.toys(), pool: PLAYTHINGS, prize: x => x, intro: ['Toys, toys, toys!', "Let's clean up!"],
    setup: run => { table = sc.add(el('div', 'table')); box = toyShelf(sc, table, run, r => r.list.slice(0, r.i)); },
    async round(text, { ask, i, run }) {
      const row = sc.add(el('div', 'fruits'), table), all = twins(PLAYTHINGS, text, [2, 3, 3, 4, 4][i]), order = `Put the ${text} in the box!`, word = partsOf(text)[1];
      let quiz;
      const { nodes, right } = dragRow(sc, {
        row, words: all, art: wordArt, zone: box, quiz: () => quiz, onHold: b => box.classList.toggle('waiting', !!b),
        onWrong: () => animate(box, [0, -3, 3, -2, 0].map(r => ({ rotate: `${r}deg` })), 560, { easing: 'ease-in-out' }),
      });
      const target = nodes[all.indexOf(text)];
      quiz = new Quiz(sc, { word: text, target, lines: [order], again: [order] });
      await ask(quiz, target, box);
      const given = await sc.guard(right);
      given.style.opacity = 0; row.classList.add('gone');
      const star = sc.add(el('div', `trick t-${word}`, `<span>${wordArt(text)}</span>`));
      animate(star, [{ scale: '.4' }, { scale: '1' }], 360);
      Sfx.good(); Confetti.burst(20);
      await sc.lines([`${cap(text)}!`, TRICK[word]]);
      return { star, say: text, clear: async () => { await fly(sc, wordArt(text), star, $('.kept', box), { ms: 520 }); star.remove(); row.remove(); keepIn(box, run.list.slice(0, i + 1)); Sfx.clunk(); hop(box, 4); } };
    },
    outro: () => sc.lines(['All clean!']),
  });
};

// "Put the red ball and the blue robot in the box!"
Scenes['toys-3'] = sc => {
  let table, box;
  return starGame(sc, 'toys-3', {
    back: SCENERY.toys(), pool: TIDY_BOTH, prize: x => x[0], intro: ['Toys, toys, toys!', "Let's clean up!"],
    setup: run => { table = sc.add(el('div', 'table')); box = toyShelf(sc, table, run, r => r.list.slice(0, r.i).flat()); },
    async round([a, b], { ask, i, run }) {
      const swap = x => { const [c, w] = partsOf(x); return `${pick(COLORS.filter(y => y !== c))} ${w}`; }, all = among(a, [b, ...shuffle([swap(a), swap(b)])], [3, 3, 4, 4, 4][i]), row = sc.add(el('div', 'fruits'), table), order = `Put the ${a} and the ${b} in the box!`, going = [];
      let quiz;
      const nodes = all.map(x => { const n = sc.add(button('fruit', wordArt(x), x), row); handOver(n, box, () => !Pause.n && !quiz.over && !quiz.asleep, () => quiz.attempt(x, n)); return n; });
      quiz = new PairQuiz(sc, {
        pair: [a, b], nodes: [a, b].map(x => nodes[all.indexOf(x)]), wrongLine: null, lines: [order], again: [order],
        onPart: (x, node) => { going.push(fly(sc, wordArt(x), node, $('.kept', box), { ms: 620 }).then(() => { Sfx.clunk(); hop(box, 4); })); node.style.visibility = 'hidden'; if (!quiz.over) sc.say(`${cap(x)}!`); },
      });
      await ask(quiz, nodes[all.indexOf(a)], box);
      row.classList.add('gone');
      await Promise.all(going);
      keepIn(box, run.list.slice(0, i + 1).flat()); Confetti.burst(20); Sfx.good();
      await sc.lines([`${cap(b)}!`, 'Great job!']);
      return { star: box, say: a, clear: () => row.remove() };
    },
    outro: () => sc.lines(['All clean!']),
  });
};

/* ---------- home: the whole family ---------- */
// "Where are Mom and Dad?"
Scenes['home-2'] = sc => starGame(sc, 'home-2', {
  back: SCENERY.home(), pool: AT_HOME, prize: x => x[0], intro: ['Welcome to my home!', 'Say hello to my family!'],
  async round([a, b], { ask, i }) {
    const all = among(a, [b, ...shuffle(FAMILY)], [3, 3, 4, 4, 4][i]), wall = sc.add(el('div', `windows n${all.length}`)), line = `Where are ${CALL[a]} and ${CALL[b]}?`;
    let quiz;
    const nodes = all.map((w, k) => { const n = sc.add(button('casement', windowArt(wordArt(w), k), w), wall); n.onclick = () => quiz.attempt(w, n); return n; }), pair = [a, b].map(w => nodes[all.indexOf(w)]);
    quiz = new PairQuiz(sc, {
      pair: [a, b], nodes: pair, wrongLine: w => `That's ${CALL[w]}.`, lines: [() => Sfx.knock(), line], again: [line],
      onPart: (w, node) => { node.classList.add('picked', 'is-happy'); hop($('.kin', node), 10); if (!quiz.over) sc.say(`${cap(w)}!`); },
    });
    await ask(quiz, pair[0]);
    wall.classList.add('chosen');
    pair.forEach(n => hearts(sc, n)); Sfx.sparkle();
    await sc.lines([...[a, b].map(w => (w === 'baby' ? 'Hello, baby!' : `Hello, ${CALL[w]}!`)), 'I love you!']);
    return { star: pair[0], say: a, clear: () => fadeAway(sc, wall) };
  },
});

// "Grandma is dancing!"
Scenes['home-3'] = sc => starGame(sc, 'home-3', {
  back: SCENERY.home(), pool: FAMILY_FUN, prize: x => x[1], intro: ['Welcome to my home!', 'Look at my family!'],
  async round([who, does], { ask, i }) {
    const name = (k, w) => `${k}, ${w}`, line = `${callOf(who)} is ${ING[does]}!`, busy = x => { const [k, w] = x.split(', '); return acting(w, creature('bear', [], k)); };
    const other = pick(FAMILY.filter(x => x !== who)), act = pick(ACTIONS.filter(x => x !== does));
    const all = among(name(who, does), [...shuffle([name(who, act), name(other, does)]), name(other, act)], [2, 3, 3, 4, 4][i]);
    const { box, target } = await chooseOne(sc, ask, { place: 'windows', item: 'casement', all, right: name(who, does), art: (x, k) => windowArt(busy(x), k), lines: [() => Sfx.knock(), line], again: [line] });
    hearts(sc, target); Sfx.sparkle(); Confetti.burst(20);
    await sc.lines([line, who === 'baby' ? 'Hello, baby!' : `Hello, ${CALL[who]}!`]);
    return { star: target, say: does, clear: () => fadeAway(sc, box) };
  },
});

/* ---------- sky: make your own sky ---------- */
const SKY_PLACES = [[20, 34], [80, 32], [36, 52], [66, 52], [50, 34], [10, 54], [90, 54]];
// `need` says what goes up there and how many; everything can be taken again and again.
async function fillSky(sc, ask, i, need, order) {
  const words = Object.keys(need), heaven = sc.add(el('div', 'heaven')), row = sc.add(el('div', 'fruits')), going = [];
  let quiz, k = 0, talk = Promise.resolve();
  const nodes = Object.fromEntries(among(words[0], [...words.slice(1), ...shuffle(SKY.filter(w => w !== 'rain'))], [2, 3, 3, 4, 4][i] + (words.length > 1 && !i ? 1 : 0)).map(w => {
    const b = sc.add(button('fruit', wordArt(w), w), row);
    handOver(b, heaven, () => !Pause.n && !quiz.over && !quiz.asleep, () => quiz.attempt(w, b));
    return [w, b];
  }));
  quiz = new TakeQuiz(sc, {
    need, nodes, wrongLine: null, lines: [order], again: [order],
    onPart: (w, node) => {
      const n = sc.add(el('span', `up up-${w}`, `<span class="sway" style="--i:${k}">${wordArt(w)}</span>`), heaven), said = words.length > 1 ? `${cap(w)}!` : `${cap(NUMBERS[k])}!`, [x, y] = SKY_PLACES[k++];
      n.style.left = `${x}%`; n.style.top = `${y}%`; n.style.visibility = 'hidden';
      going.push(fly(sc, wordArt(w), node, n, { ms: 640 }).then(() => { n.style.visibility = ''; Sfx.sparkle(); }));
      talk = talk.then(() => sc.say(said));
    },
  });
  await ask(quiz, nodes[words[0]], heaven);
  await Promise.all(going); await talk;
  row.classList.add('gone');
  const last = words[words.length - 1], show = el('div', `sky-show on-${last}`, SKY_SHOW[last]());
  sc.back.append(show); Confetti.burst(20);
  return { heaven, last, clear: async () => { row.remove(); await Promise.all([fadeAway(sc, heaven), fadeAway(sc, show)]); } };
}
// "Put three stars in the sky!"
Scenes['sky-2'] = sc => starGame(sc, 'sky-2', {
  back: SCENERY.sky(), pool: IN_THE_SKY, prize: x => x, intro: ['Look up!', "Let's change the sky!"],
  async round(text, { ask, i }) {
    const [n, w] = partsOf(text);
    Store.count(n, 'heard');
    const { heaven, clear } = await fillSky(sc, ask, i, { [w]: numberValue(n) }, `Put ${text} in the sky!`);
    Store.count(n, 'right');
    await sc.lines([`${cap(text)}!`, ...SKY_SAYS[w]]);
    return { star: heaven.firstChild, say: text, clear };
  },
});
// "Two stars and one moon, please!"
Scenes['sky-3'] = sc => starGame(sc, 'sky-3', {
  back: SCENERY.sky(), pool: SKY_MIX, prize: x => x[1], intro: ['Look up!', "Let's change the sky!"],
  async round([a, b], { ask, i }) {
    const { heaven, clear } = await fillSky(sc, ask, i, { [a]: 2, [b]: 1 }, `Two ${plural(a)} and one ${b}, please!`);
    await sc.lines(['Thank you!', ...SKY_SAYS[b]]);
    return { star: $(`.up-${b}`, heaven), say: b, clear };
  },
});
