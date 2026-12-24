'use strict';
// A story that is different every time: the child chooses who goes where, opens one of three presents,
// and decides how it goes on. At the end the whole story is told once more with its pictures.

// "goes to ..." for the islands that can be a place in a story (not every picture has a floor or shows the place).
const STORY_PLACES = {
  meadow: 'the meadow', picnic: 'the river', cave: 'the cave', farm: 'the farm', hill: 'the hill', town: 'the town', beach: 'the beach', snow: 'the snow',
  zoo: 'the zoo', kitchen: 'the kitchen', toys: 'the toy room', home: 'the house', garden: 'the garden', reef: 'the sea',
};
const HEROES = [...ANIMALS, ...FARM, ...ZOO];

// What can be in a present, and what happens then. `s` is the story: hero, node, sc ...
const SURPRISES = {
  animal: { words: HEROES, happens: async (s, w) => {
    s.found.innerHTML = ANIMAL_ART[w](); s.found.classList.add('is-open', 'grown'); s.friend = w;
    await s.sc.lines([() => { Sfx.animal(w); hop(s.found, 12); }, `Hello, ${w}!`]);
    s.found.classList.remove('is-open'); s.found.classList.add('is-happy');
    await s.sc.lines([`The ${s.hero} and the ${w} are friends!`]);
  } },
  vehicle: { words: VEHICLES, happens: async (s, w) => {
    s.found.classList.add('grown');
    await s.sc.lines([() => Sfx.vehicle(w), "Let's go!"]);
    await fly(s.sc, ANIMAL_ART[s.hero](), s.node, s.found, { ms: 600 });
    s.node.style.visibility = 'hidden';
    const ride = s.sc.add(el('div', 'tale-ride', `<span class="tale-rider">${ANIMAL_ART[s.hero]()}</span>${pic(w)}`), s.sc.root);
    s.found.style.visibility = 'hidden';
    Sfx.vehicle(w);
    await s.sc.lines([`Go, ${w}, go!`]);
    await s.sc.wait(1100);
    ride.remove(); s.found.style.visibility = ''; s.node.style.visibility = '';
    hop(s.node);
    await s.sc.lines([`The ${s.hero} likes the ${w}!`]);
  } },
  treat: { words: [...FRUITS, ...FOOD.filter(w => w !== 'egg')], happens: async (s, w) => {
    await fly(s.sc, wordArt(w), s.found, s.node, { ms: 620 });
    s.found.style.visibility = 'hidden';
    s.node.classList.add('is-chewing'); Sfx.crunch();
    await s.sc.lines(['Yum, yum!', () => Sfx.crunch()]);
    s.node.classList.remove('is-chewing'); s.found.style.visibility = '';
    await s.sc.lines([`The ${s.hero} likes the ${w}!`]);
  } },
  toy: { words: TOYS, happens: async (s, w) => {
    hop(s.found, 16);
    await s.sc.lines([TRICK[w], () => { hop(s.found, 16); hop(s.node, 10); }, `The ${s.hero} likes the ${w}!`]);
  } },
  sky: { words: SKY, happens: async (s, w) => {
    const show = el('div', `sky-show on-${w}`, SKY_SHOW[w]());
    s.sc.back.append(show);
    if (w === 'rain') { Sfx.rain(); s.node.append(el('span', 'brolly', pic('umbrella'))); } else Sfx.sparkle();
    await s.sc.lines(SKY_SAYS[w]);
    await s.sc.wait(500);
  } },
  feeling: { words: ['sad', 'scared'], happens: async (s, w) => {
    // Not a thing at all: the box is empty, and the friend needs a hug.
    const face = m => { s.node.innerHTML = m ? feeling(w, creature(s.hero, [], '', w)) : feeling('happy', creature(s.hero)); };
    face(true); Sfx.feeling(w);
    await s.sc.lines([`Oh no! The ${s.hero} is ${w}.`]);
    const hug = s.sc.add(button('tale-hug glow', pic('pinkheart'), 'a big hug'));
    popOut(hug);
    const ask = () => s.sc.lines(['Give a big hug!']);
    s.repeat = ask; ask();
    await anyTap(s.sc, [hug], { hint: ask, ms: 6000, alone: 2 });
    hug.classList.remove('glow');
    await fly(s.sc, pic('pinkheart'), hug, s.node, { ms: 620, shrink: false });
    hug.remove();
    for (let i = 0; i < 6; i++) { const h = s.sc.add(el('span', 'love', pic('pinkheart')), s.node); h.style.cssText = `left:${10 + Math.random() * 80}%;animation-delay:${i * 0.2}s;--sway:${(Math.random() - 0.5) * 60}%`; }
    Sfx.good(); hop(s.node, 8);
    await s.sc.wait(500);
    face(false); Confetti.burst(16);
    await s.sc.lines(['Thank you! I feel happy!']);
    s.node.innerHTML = ANIMAL_ART[s.hero]();
  } },
};
// How it goes on: the child decides.
const TALE_ENDS = {
  dance: s => `${s.both} dance${s.friend ? '' : 's'} and dance${s.friend ? '' : 's'}!`, jump: s => `${s.both} jump${s.friend ? '' : 's'} up and down!`, run: s => `${s.both} run${s.friend ? '' : 's'} home!`,
  eat: s => `${s.both} eat${s.friend ? '' : 's'} an apple!`, sleep: s => `Good night, ${s.hero}!`,
};
const seenLeast = list => shuffle(list).sort((a, b) => (Store.s.tales[a] || 0) - (Store.s.tales[b] || 0));

Scenes.story = async sc => {
  sc.back.innerHTML = SCENERY.stage();
  const s = { sc, hero: '', place: '', friend: '', repeat: () => {} };
  sc.hud({ repeat: () => s.repeat() });
  const words = playWords();
  const heroes = HEROES.filter(w => words.includes(w)), seen = Object.keys(STORY_PLACES).filter(id => Store.isDone(id) || Store.s.settings.unlockAll);
  const places = seen.length > 2 ? seen : ['meadow', 'picnic', 'cave'];

  // Three cards and a question; nothing is wrong here.
  const choose = async (cls, list, art, question, name = w => w) => {
    const row = sc.add(el('div', `tale-row ${cls}`));
    const nodes = list.map((w, i) => {
      const b = button('tale-card', `<span class="in">${art(w)}</span>`, name(w));
      row.append(b);
      animate(b, [{ scale: '.2', opacity: 0 }, { scale: '1.07', opacity: 1, offset: 0.7 }, { scale: '1', opacity: 1 }], 480, { delay: i * 110, fill: 'backwards' });
      return b;
    });
    const ask = () => sc.lines([question]);
    s.repeat = sc.resume = ask;
    ask();
    let stop = () => {}, turn = 0;
    const b = await anyTap(sc, nodes, { hint: () => { stop(); stop = showHand(sc, nodes[turn++ % nodes.length]); ask(); }, ms: 8000, alone: 3 });
    stop(); sc.hush(); Sfx.good(); hop(b);
    row.classList.add('chosen'); b.classList.add('picked');
    s.repeat = sc.resume = () => {};
    return { word: list[nodes.indexOf(b)], node: b, row };
  };
  const away = async row => { await sc.guard(animate(row, [{ opacity: 1 }, { opacity: 0 }], 240)); row.remove(); };

  await sc.wait(400);
  const book = sc.add(el('div', 'tale-book', pic('popbook')));
  popOut(book);
  await sc.lines([() => Sfx.sparkle(), 'Story time!', "Let's make a story!"]);
  await away(book);

  const who = await choose('of-who', Store.leastPractised(heroes).slice(0, 6).sort(() => Math.random() - 0.5).slice(0, 3), w => ANIMAL_ART[w](), 'Who is in the story?');
  s.hero = who.word; s.both = `The ${s.hero}`;
  await sc.lines([() => Sfx.animal(s.hero), `The ${s.hero}!`]);
  await away(who.row);
  const where = await choose('of-where', shuffle(places).slice(0, 3), id => MAP_ART[id](), `Where does the ${s.hero} go?`, id => STORY_PLACES[id]);
  s.place = where.word;
  await sc.lines([`To ${STORY_PLACES[s.place]}!`]);
  await away(where.row);

  // The place opens like a page.
  Sfx.whoosh();
  sc.back.innerHTML = SCENERY[s.place]();
  sc.guard(animate(sc.back, [{ opacity: 0 }, { opacity: 1 }], 500));
  s.node = sc.add(el('div', 'tale-hero', ANIMAL_ART[s.hero]()));
  animate(s.node, [{ transform: 'translateX(-90%)' }, { transform: 'translateX(-60%) translateY(-6%)' }, { transform: 'translateX(-30%)' }, { transform: 'translateX(-12%) translateY(-6%)' }, { transform: 'none' }], 1200, { easing: 'linear' });
  await sc.lines([`One day, the ${s.hero} goes to ${STORY_PLACES[s.place]}.`]);

  // Three presents. What is inside was seen least often so far.
  const kinds = Object.keys(SURPRISES).filter(k => k === 'feeling' ? words.includes('sad') && !FACES[s.hero].bill : SURPRISES[k].words.filter(w => words.includes(w) && w !== s.hero).length);
  const inside = shuffle(seenLeast(kinds).slice(0, 3));
  while (inside.length < 3) inside.push(pick(kinds));
  const box = await choose('of-box', ['gift-red', 'gift', 'gift-green'], n => pic(n), 'Look! Three presents! Open one!', () => 'a present');
  const kind = inside[['gift-red', 'gift', 'gift-green'].indexOf(box.word)];
  const thing = pick(Store.leastPractised(SURPRISES[kind].words.filter(w => words.includes(w) && w !== s.hero)).slice(0, 3)) || SURPRISES[kind].words[0];
  await sc.lines(["What's inside?"]);
  s.found = sc.add(el('div', 'tale-found'));
  if (kind !== 'feeling') s.found.innerHTML = wordArt(thing);
  Sfx.pop(); Confetti.burst(24); popOut(s.found);
  await away(box.row);
  if (kind !== 'feeling') {
    await sc.lines([() => Sfx.word(thing), kind === 'sky' ? `${cap(thing)}!` : `${cap(withArticle(thing))}!`]);
    await yourTurn(sc, thing, 0, s.found);
    Store.count(thing, 'heard');
  }
  await SURPRISES[kind].happens(s, thing);
  if (s.friend) s.both = `The ${s.hero} and the ${s.friend}`;
  if ($('.brolly', s.node)) $('.brolly', s.node).remove();

  // What next? With action words the child decides, without them they simply dance.
  const acts = ACTIONS.filter(w => words.includes(w));
  let act = 'dance';
  if (acts.length > 2) {
    s.node.classList.add('aside'); s.found.classList.add('aside');
    const next = await choose('of-act', seenLeast(acts).slice(0, 3), w => actArt(w, s.hero), 'What happens next?');
    act = next.word;
    await sc.lines([`${cap(act)}!`]);
    await away(next.row);
    s.node.classList.remove('aside'); s.found.classList.remove('aside');
  }
  if (act === 'sleep') sc.back.append(el('div', 'sky-show on-moon', SKY_SHOW.moon()));
  s.node.innerHTML = actArt(act, s.hero);
  if (s.friend) { s.found.classList.remove('is-happy'); s.found.innerHTML = actArt(act, s.friend); }
  let beat = 0;
  const drum = setInterval(() => {
    if (Pause.n || !sc.alive) return;
    if (act === 'sleep') { if (beat % 6 === 0) Sfx.yawn(); }
    else if (act === 'eat') { if (beat % 2 === 0) Sfx.crunch(); }
    else Sfx.marimba([392, 523, 659, 523][beat % 4], 0, 0.24);
    beat++;
  }, 420);
  sc.ending.push(() => clearInterval(drum));
  await sc.wait(700);
  await sc.lines([TALE_ENDS[act](s)]);
  await sc.wait(900);
  clearInterval(drum);

  // The last page: the story once more, picture by picture.
  for (const k of [kind, act]) Store.s.tales[k] = (Store.s.tales[k] || 0) + 1;
  Store.finish('story');
  sc.resume = null; sc.root.classList.add('told');
  s.node.remove(); s.found.remove();
  const page = sc.add(el('div', 'tale-page')), pics = [ANIMAL_ART[s.hero](), MAP_ART[s.place](), kind === 'feeling' ? pic('pinkheart') : wordArt(thing), actArt(act, s.hero)];
  page.innerHTML = pics.map(h => `<span class="tale-pic"><span class="in">${h}</span></span>`).join('');
  const show = i => () => { page.children[i].classList.add('on'); Sfx.pop(); popOut(page.children[i].firstChild); };
  const tell = () => sc.lines([show(0), `The ${s.hero}.`, show(1), `${cap(STORY_PLACES[s.place])}.`, show(2), kind === 'feeling' ? 'A big hug.' : kind === 'sky' ? `${cap(thing)}.` : `${cap(withArticle(thing))}.`, show(3), `${cap(act)}!`, 'The end!']);
  popOut(page);
  await sc.wait(500);
  s.repeat = tell;
  await tell();
  Sfx.cheer(); Confetti.burst(110);
  const bar = sc.add(el('div', 'tale-bar'));
  const again = sc.add(button('tale-again', pic('popbook'), 'Another story'), bar), go = sc.add(button('round go', ICONS.play, 'Go on'), bar);
  popOut(again); popOut(go);
  sc.lines(['Another story?']);
  const stop = showHand(sc, again);
  const end = await sc.guard(Promise.race([new Promise(r => { again.onclick = () => r('story'); go.onclick = () => r('play'); }), sleep(30000).then(() => 'play')]));
  stop(); Sfx.good();
  await Rest.pausePoint(sc);
  Game.go(end, { from: 'story' });
};
