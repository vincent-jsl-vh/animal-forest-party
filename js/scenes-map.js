'use strict';
// Title page and the four maps.

Scenes.title = sc => {
  sc.back.innerHTML = SCENERY.meadow();
  sc.stage.innerHTML = `
    <h1 class="logo" aria-label="Animal Forest Party">${['animal', 'forest', 'party'].map((w, i) => `<img class="word w${i}" src="${IMG(`word-${w}`)}" alt="" draggable="false">`).join('')}</h1>
    <div class="cast">
      <div class="who w-rabbit">${ANIMAL_ART.rabbit()}</div><div class="who w-cat">${ANIMAL_ART.cat()}</div>
      <div class="who w-bear is-waving">${ANIMAL_ART.bear()}</div>
      <div class="who w-dog">${ANIMAL_ART.dog()}</div><div class="who w-duck">${ANIMAL_ART.duck()}</div>
    </div>`;
  ANIMALS.forEach(a => {
    const n = $(`.w-${a}`, sc.stage);
    n.addEventListener('pointerdown', () => { Sfx.unlock(); Sfx.animal(a); hop(n); });
  });
  const go = sc.add(button('round start', ICONS.play, 'Play'));
  go.onclick = async () => {
    go.disabled = true;
    Sfx.unlock(); Sfx.good(); hop(go);
    $('.w-bear', sc.stage).classList.add('is-open');
    await sc.lines(["Hello! I'm Bear.", "Let's go to the party!"]);
    Game.go('map');
  };
  Parent.corner(sc);
};

// Four maps, joined by a boat, a hot-air balloon and a train.
const RIDES = [
  { art: 'boat', sound: () => Sfx.vehicle('boat'), look: ['Look! A boat!', "Let's sail to new islands!"], out: 'All aboard!', back: 'All aboard!' },
  { art: 'hotair', sound: () => Sfx.whoosh(), look: ['Look! A hot air balloon!', "Let's fly up, up, up!"], out: 'Up, up, up!', back: 'Down we go!' },
  { art: 'train', sound: () => Sfx.vehicle('train'), look: ['Look! A train!', "Let's take the train!"], out: 'Choo, choo! Here we go!', back: 'Choo, choo!' },
];

Scenes.map = (sc, { from, unlocked, page } = {}) => {
  const came = ROUTE.find(x => x.id === from);
  const stood = ISLANDS[Store.s.mapAt] || ISLANDS[0];
  if (page == null) page = (came || stood).page;
  const goal = Store.nextPlace(page);
  sc.root.dataset.page = page;
  sc.back.innerHTML = SCENERY[['sea', 'lagoon', 'high', 'valley'][page]]();
  sc.stage.append(...['wide', 'tall'].map(k => el('div', `path ${k}`, k === 'wide'
    ? svg(128, 80, line('M20 56C30 44 34 36 46 32S62 52 70 58 82 40 92 32 104 48 111 56' + (page ? 'C122 48 122 36 114 24' : ''), '#fff6e0', 1.1).replace('<path', '<path stroke-dasharray=".1 2.6"'))
    : svg(80, 128, line('M22 108C40 108 50 104 56 92S34 82 24 72 46 62 56 52 48 34 38 28' + (page ? 'S52 16 60 20' : ''), '#fff6e0', 1.1).replace('<path', '<path stroke-dasharray=".1 2.6"')))));

  const nodes = {};                             // by place id; only this page is on screen
  for (const p of ROUTE.filter(x => x.page === page)) {
    const open = Store.isOpen(p), done = Store.isDone(p.id), state = `${open ? '' : ' locked'}${done ? ' done' : ''}`;
    const medal = done ? medals(p.letters ? 1 : Store.starsOf(p.id)) : '';
    nodes[p.id] = sc.add(p.letters
      ? button(`stop b${p.spot}${p.letters.length > 2 ? ' trio' : ''}${state}`, `${p.letters.map(k => `<span class="ball">${pic('soap', 'film')}<span class="in">${wordArt(k)}</span></span>`).join('')}${medal}`, p.name)
      : button(`island s${p.party ? 'p' : p.i % PAGE} i-${p.id}${state}`, `${grownArt(p.id)}${open ? '' : `<span class="mist">${pic('cloud')}</span>`}${medal}${islandLife(p.id)}`, p.name));
    nodes[p.id].onclick = () => choose(p);
  }
  if (nodes.party && ISLANDS.slice(0, PARTY).every(x => Store.isDone(x.id))) nodes.party.classList.add('lit');

  const bear = sc.add(el('div', 'map-bear', ANIMAL_ART.bear()));
  const stand = p => { bear.dataset.at = p.letters ? `b${p.spot}` : p.party ? 'p' : p.i % PAGE; };
  let leaving = false;

  // The way to the next map opens after the last island of this one.
  const travel = (to, ride, dir) => {
    const b = sc.add(button(`sail ${dir} r-${ride.art}`, `<span>${pic(ride.art)}</span>`, dir === 'out' ? 'To new islands' : 'Back'));
    b.onclick = async () => {
      if (leaving) return;
      leaving = sc.busy = true;
      ride.sound(); bear.classList.add('aboard'); b.classList.add('away');
      await sc.lines([ride[dir]], { now: true });
      await sc.wait(700);
      Game.go('map', { page: to });
    };
    return b;
  };
  const out = page < RIDES.length && Store.isOpen(ISLANDS[(page + 1) * PAGE]) ? travel(page + 1, RIDES[page], 'out') : null;
  const back = page > 0 ? travel(page - 1, RIDES[page - 1], 'back') : null;
  const here = goal.page === page, way = here ? nodes[goal.id] : goal.page > page ? out : back;
  const called = goal.letters ? `Letter bubbles! ${goal.letters.join(', ')}!` : `${goal.name}!`;
  const growth = growthCalls(page, nodes, back, goal);
  stand(stood.page === page ? stood : ISLANDS[page * PAGE]);

  async function choose(p) {
    if (leaving) return;
    if (!Store.isOpen(p)) {
      Sfx.soft(); wiggle(nodes[p.id]);
      if (way) way.classList.add('glow');
      await sc.lines(["Not yet! Let's go here first.", called], { now: true });
      return;
    }
    leaving = sc.busy = true;
    Sfx.good(); hop(nodes[p.id]);
    stand(p); Store.s.mapAt = p.after ?? p.i; Store.save();
    await sc.lines([p.letters ? `${p.letters.join('! ')}!` : `${p.name}!`], { now: true });
    await sc.wait(250);
    Game.go(Store.gameOf(p.id));
  }
  // Letters from Duck: tap him, or simply go on playing.
  const duck = postmanCalls(sc, async b => {
    if (leaving) return;
    leaving = sc.busy = true;
    Sfx.animal('duck'); hop(b);
    await sc.lines(["Let's open the letters!"], { now: true });
    await sc.wait(250);
    Game.go('mail');
  });
  // The little theatre of this map: more games with the words that are known.
  const theatre = theatreCalls(sc, page, async b => {
    if (leaving) return;
    leaving = sc.busy = true;
    theatre.told(); Sfx.good(); hop(b);
    await sc.lines(["Let's play!"], { now: true });
    await sc.wait(250);
    Game.go('play', { page });
  });
  sc.resume = () => { if (!leaving) sc.lines([here ? called : "Let's go on!"]); };

  (async () => {
    await sc.wait(500);
    if (leaving || !way) return;
    way.classList.add('next');
    if (duck && !Store.s.mail.called) {          // he is announced once a day
      Store.s.mail.called = true; Store.save();
      Sfx.animal('duck'); hop(duck);
      await sc.lines(['Quack, quack!', 'Look! Duck has letters for you!']);
      if (!leaving) showHand(sc, duck);
      return;
    }
    if (theatre && theatre.news) {               // a new game is announced once
      theatre.told(); Sfx.sparkle(); hop(theatre.node); theatre.node.classList.add('glow');
      await sc.lines(['Look! A new game!', theatre.news.call]);
      if (!leaving) showHand(sc, theatre.node);
      return;
    }
    if (growth && growth.now) {                  // the next star of an island is ready
      growth.told(); Sfx.sparkle(); hop(growth.node); growth.node.classList.add('glow');
      const p = growth.place;
      if (p) stand(p);
      await sc.lines(['Look! Something is growing!', p ? `${p.name}!` : "Let's go back and see!"]);
      if (!leaving) showHand(sc, growth.node);
      return;
    }
    if (!here) {
      const ride = goal.page > page ? RIDES[page] : RIDES[page - 1];
      ride.sound(); hop(way);
      await sc.lines(goal.page > page ? ride.look : ["Let's go on!", called]);
    } else {
      if (from && unlocked) { Sfx.sparkle(); hop(way); }
      if (Store.isOpen(goal)) { stand(goal); Store.s.mapAt = goal.after ?? goal.i; Store.save(); }
      const allDone = Store.isDone(goal.id);
      await sc.lines(allDone ? ['Wow! You are a superstar!', "Let's go to the party!"] : goal.party ? ['Look! A party!', called] : goal.i === PARTY ? ["Wow! Let's go to the party!"] : [from ? "Let's go on!" : 'Where shall we go?', called]);
    }
    if (!leaving) showHand(sc, way);
  })();
  Parent.corner(sc);
};
