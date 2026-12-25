'use strict';
// Islands that grow. The first game of an island gives one star. When all islands of its map are finished,
// two more games open there, each some days after the star before: phrases first, then whole sentences.
// With every new star the picture of the island grows, and whenever the child speaks somebody comes to live there.
// Which islands grow is written in data.js, the rules about days are in store.js, the games in grow-games.js, the pictures in tools/gouache-grow.js.

/* ---------- everything the star games can say ---------- */
// The lists are short on purpose: tools/voice-lines.js makes one recording for each sentence.
// Anything with a word that is not known yet waits; most of the last rows need later maps.
const HERDS = ANIMALS.flatMap(a => [phrase('two', a), phrase('three', a)]);
const BALLOONS = ['red cat', 'blue cat', 'blue dog', 'red dog', 'green duck', 'purple duck', 'yellow rabbit', 'red rabbit', 'purple bear', 'green bear', 'yellow pig', 'blue cow', 'green monkey', 'red lion'];
const DISHES = ['red apple', 'green apple', 'yellow apple', 'yellow banana', 'green banana', 'blue banana', 'purple banana', 'red strawberry', 'purple strawberry', 'blue strawberry'];
const PLATES = ['apple', 'banana', 'strawberry'].flatMap(f => [phrase('two', f), phrase('three', f)]);
const WISHES = [['dog', 'red apple'], ['cat', 'two bananas'], ['rabbit', 'green apple'], ['bear', 'three strawberries'], ['duck', 'yellow banana'], ['dog', 'two strawberries'], ['cat', 'three apples'], ['rabbit', 'blue strawberry'],
  ['pig', 'red apple'], ['cow', 'two apples'], ['monkey', 'three bananas'], ['elephant', 'green banana']];
const COLOR_PAIRS = [['red', 'blue'], ['yellow', 'green'], ['purple', 'red'], ['blue', 'yellow'], ['green', 'purple'], ['red', 'green']];
const NUMBER_PAIRS = [['one', 'three'], ['two', 'four'], ['five', 'two'], ['three', 'five'], ['four', 'one']];
const PLANKS = [...COLOR_PAIRS, ['blue', 'red'], ['yellow', 'purple']];                      // two of the first, one of the second
const TREATS = [['two', 'cake'], ['three', 'cake'], ['two', 'gift'], ['three', 'gift'], ['four', 'gift'], ['two', 'star'], ['three', 'star'], ['four', 'star'], ['two', 'lantern'], ['three', 'lantern']];
const DANCERS = [['bear', 'cat'], ['dog', 'bear'], ['bear', 'rabbit'], ['duck', 'bear'], ['cat', 'dog'], ['rabbit', 'cat'], ['cat', 'duck'], ['dog', 'rabbit'], ['duck', 'dog'], ['rabbit', 'duck'], ['pig', 'cow'], ['lion', 'monkey']];
// Sentences to say, with the picture they are about.
const TELL = {
  'I see a cat!': 'cat', 'I see a dog!': 'dog', 'I see two ducks!': 'two ducks', 'I see three rabbits!': 'three rabbits', 'I like apples!': 'two apples',
  'I like bananas!': 'three bananas', 'I want a red apple!': 'red apple', 'I want a green apple!': 'green apple', 'I want a yellow banana!': 'yellow banana', 'I love my bear!': 'bear',
};
// "a red apple", "two bananas"
const dishName = food => (numberValue(partsOf(food)[0]) ? food : withArticle(food));
// What Bear asks the child to say.
const SAY_ALOUD = [...HERDS, ...DISHES, ...PLATES, ...COLORS.map(c => `${c} balloon`)];

/* ---------- pictures ---------- */
// An island the way it looks with `n` stars.
const grownArt = (id, n = Store.starsOf(id)) => (GROWS.includes(id) && n > 1 ? MAP_ART[id]().replaceAll(`map-${id}`, `map-${id}-${n}`) : MAP_ART[id]());
const guestName = id => (GUESTS[id].uk && Store.s.settings.accent === 'uk' ? GUESTS[id].uk : GUESTS[id].name);
const guestArt = (id, i) => `<span class="wings by-${id}">${pic(GUESTS[id].art[i % GUESTS[id].art.length])}</span>`;
// Everybody who has come to live on an island: up to five small visitors and the new friend.
const dwellers = id => Array.from({ length: Math.min(5, Store.s.flies[id] || 0) }, (_, i) => `<span class="fly y${i}">${guestArt(id, i)}</span>`).join('')
  + (Store.s.pals.includes(GUESTS[id].friend) ? `<span class="newpal at-${id}">${wordArt(GUESTS[id].friend)}</span>` : '');
const medals = n => Array.from({ length: n }, (_, k) => `<span class="medal${n > 1 ? ' more' : ''}" style="--k:${k}">${DECOR_ART.star()}</span>`).join('');
// What lives on an island of the map besides its picture: its dwellers, and a sprout when the next star is ready.
const islandLife = id => (GROWS.includes(id)
  ? dwellers(id) + (Store.ripe(id) ? `<span class="sprouting">${pic('sprout')}</span>` : '') : '');

// The map calls the child to a growing island: once a day, or whenever nothing else is left to do.
// An island on an earlier map is reached by the ride back.
function growthCalls(page, nodes, back, goal) {
  const ripe = ISLANDS.filter(x => GROWS.includes(x.id) && Store.ripe(x.id)).sort((a, b) => Store.starsOf(a.id) - Store.starsOf(b.id) || a.i - b.i);
  const here = ripe.find(x => x.page === page), earlier = !here && back && ripe.some(x => x.page < page);
  if (earlier) back.append(el('span', 'sprouting', pic('sprout')));
  if (!here && !earlier) return null;
  return {
    node: here ? nodes[here.id] : back, place: here,
    now: Store.s.growCall !== Store.today() || Store.isDone(goal.id),
    told: () => { Store.s.growCall = Store.today(); Store.save(); },
  };
}

/* ---------- a visitor for a brave voice ---------- */
// Somebody comes only when the child has spoken. Nothing is said and nothing is missing when nobody comes.
async function visit(sc, id, from) {
  const n = Store.s.flies[id] = (Store.s.flies[id] || 0) + 1;
  Store.save();
  sc.flies = (sc.flies || 0) + 1;
  const f = sc.add(el('div', `visitor v${sc.flies % 4}`, guestArt(id, n - 1)), sc.root);
  const a = f.getBoundingClientRect(), b = from.getBoundingClientRect(), way = (x, y) => `${x - a.left - a.width / 2}px ${y - a.top - a.height / 2}px`;
  Sfx.sparkle();
  const coming = animate(f, [
    { translate: way(innerWidth + a.width, innerHeight * 0.1) }, { translate: way(b.left + b.width * 0.7, b.top + b.height * 0.1), offset: 0.55 },
    { translate: way(b.left + b.width * 0.7, b.top + b.height * 0.1), offset: 0.75 }, { translate: '0 0' }], 2400, { easing: 'ease-in-out' });
  if (sc.flies === 1) await sc.lines([`Look! ${cap(withArticle(guestName(id)))}!`]);
  await sc.guard(coming);
  if (n >= FRIEND_AT && !Store.s.pals.includes(GUESTS[id].friend)) await newFriend(sc, id);
}
// The new friend of an island comes in front of everything, says hello and goes home to the island.
async function newFriend(sc, id) {
  const who = GUESTS[id].friend;
  Store.s.pals.push(who);
  Store.save();
  const box = sc.add(el('div', 'hello-pal'), sc.root), pal = sc.add(button('pal-big', wordArt(who), who), box);
  pal.onclick = () => { Sfx.pop(); hop(pal, 8); };
  animate(box, [{ opacity: 0 }, { opacity: 1 }], 320);
  Sfx.cheer(); Confetti.burst(90);
  await sc.guard(animate(pal, [{ translate: '0 90%', scale: '.6 .7' }, { translate: '0 -9%', scale: '1.02 1.05', offset: 0.6 }, { translate: '0 0', scale: '1.05 .94', offset: 0.82 }, { translate: '0 0', scale: '1' }], 900, { easing: 'ease-out' }));
  await sc.lines(['A new friend!', `Look! ${cap(withArticle(who))}!`]);
  hop(pal, 8); Sfx.good();
  await sc.wait(900);
  await fadeAway(sc, box);
}

/* ---------- the island grows ---------- */
// The end of a star game. The first time the island grows in front of the child; later it is an ordinary applause.
async function growUp(sc, key, prizes, next = 'map') {
  if (Store.isDone(key)) { await celebrate(sc, key, prizes, undefined, next); return; }
  const id = key.slice(0, -2), n = Number(key.slice(-1));
  Store.finish(key);
  sc.resume = null;
  const box = sc.add(el('div', 'finale growing'), sc.root);
  const isle = sc.add(el('div', 'grow-isle', `<span class="was">${grownArt(id, n - 1)}</span><span class="now">${grownArt(id, n)}</span>`), box);
  const row = sc.add(el('div', 'grow-stars', `<i>${DECOR_ART.star()}</i>`.repeat(n)), box);
  const stars = [...row.children];
  stars[n - 1].style.visibility = 'hidden';
  Sfx.cheer(); Confetti.burst(130);
  await sc.wait(600);
  await sc.lines(['Hooray! You did it!']);
  animate(isle, [0, -2, 2, -2, 0].map(r => ({ transform: `rotate(${r}deg)` })), 700, { easing: 'ease-in-out' });
  await sc.lines(['Look! Your island is growing!']);
  isle.classList.add('grown'); Sfx.sparkle(); Confetti.burst(60);
  await sc.wait(900);
  isle.insertAdjacentHTML('beforeend', dwellers(id));
  stars[n - 1].style.visibility = ''; Sfx.good();
  animate(stars[n - 1], [{ scale: '3', opacity: 0 }, { scale: '.9', opacity: 1, offset: 0.7 }, { scale: '1', opacity: 1 }], 620);
  await sc.lines([n === 2 ? 'Two stars!' : 'Three stars!', 'Great job!']);
  const go = sc.add(button('round go', ICONS.play, 'Go on'), box);
  Sfx.pop();
  const stop = showHand(sc, go);
  await sc.guard(Promise.race([new Promise(r => { go.onclick = r; }), sleep(12000)]));
  stop();
  await Rest.pausePoint(sc);
  Game.go(next, { from: id });
}

/* ---------- the frame of a star game ---------- */
// `n` items out of a list, only with words the child knows; up to two of them bring words from later maps.
// Words of the first `page` + 1 maps: whoever plays a star game there has met them all.
const wordsUpTo = page => GROUPS.filter(g => (ISLANDS.find(x => x.id === g.from) || { page: 9 }).page <= page).flatMap(g => g.words);
const wordsIn = item => [].concat(item).flatMap(partsOf).map(w => DOING[w] || w).filter(w => KIND[w]);
function pickItems(pool, n, page = 0) {
  const met = wordsUpTo(page), late = item => !wordsIn(item).every(w => met.includes(w)), known = shuffle(pool.filter(item => !late(item) || wordsIn(item).every(w => Store.knows(w))));
  return shuffle([...known.filter(late).slice(0, 2), ...known.filter(x => !late(x))].slice(0, n));
}
// An unfinished run goes on where it stopped, as long as its items still exist.
function starRun(key, pool, plan) {
  const mid = Store.s.mid[key], same = JSON.stringify;
  if (mid && Array.isArray(mid.list) && mid.i < mid.list.length && mid.list.every(x => pool.some(p => same(p) === same(x)))) return mid;
  return (Store.s.mid[key] = { list: plan(), i: 0 });
}
// `round(item, {ask, i, run})` plays one question and returns {star, say, prize, clear}:
// who answers the child, what the child is asked to say, the picture for the tray, and how to tidy up.
// The child is asked to speak every other round, in a `chatty` game (one with few rounds) every time.
async function starGame(sc, key, { back, pool, plan = () => pickItems(pool, 5, ISLANDS.find(x => x.id === key.slice(0, -2)).page), prize, intro, setup = () => {}, round, outro = async () => {}, chatty = false, next }) {
  sc.back.innerHTML = back;
  const id = key.slice(0, -2);
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = starRun(key, pool, plan);
  setup(run);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i).map(prize));
  await sc.wait(350);
  for (let first = true; run.i < run.list.length; first = false) {
    const item = run.list[run.i];
    const ask = async (q, hand, dropOn) => {
      quiz = q;
      if (run.i === 0) await quiz.greet(intro);
      const stop = first ? showHand(sc, hand, dropOn) : null;
      await quiz.ask();
      if (stop) stop();
    };
    const { star, say, clear } = await round(item, { ask, i: run.i, run });
    if (await yourTurn(sc, say, chatty ? run.i * 2 : run.i, star)) await visit(sc, id, star);
    await fly(sc, wordArt(prize(item)), star, tray.slot(run.i));
    tray.fill(run.i, prize(item)); Sfx.sparkle();
    run.i++; Store.save();
    await clear();
    await Rest.pausePoint(sc);
  }
  quiz = null; sc.quiz = null;
  await outro(run);
  await growUp(sc, key, run.list.map(prize), next);
}
const fadeAway = async (sc, n) => { await sc.guard(animate(n, [{ opacity: 1 }, { opacity: 0 }], 260)); n.remove(); };

// Other phrases to choose from: one with the same first word, one with the same second word, then any.
function twins(all, text, n) {
  const [a, b] = partsOf(text), rest = shuffle(all.filter(x => x !== text));
  const close = shuffle([rest.find(x => partsOf(x)[0] === a), rest.find(x => partsOf(x)[1] === b)].filter(Boolean));
  return shuffle([text, ...new Set([...close, ...rest])].slice(0, n));
}

// "Two red ones and one blue one": everything is taken as often as it was said, in any order.
class TakeQuiz extends Quiz {
  constructor(sc, o) {
    super(sc, { ...o, word: Object.keys(o.need)[0], target: Object.keys(o.need).flatMap(w => o.nodes[w]) });      // one node for a word, or a list
    this.need = { ...o.need }; this.nodes = o.nodes; this.onPart = o.onPart;
  }
  attempt(word, node) {
    if (this.over || this.asleep || Pause.n || !this.need[word]) return super.attempt(this.need[word] ? word : `not ${word}`, node);
    this.need[word]--;
    const left = Object.keys(this.need).filter(w => this.need[w]);
    if (left.length) {
      this.sc.hush();
      if (!this.need[word]) {
        Store.count(word, 'right', ...(this.wrong || this.idle >= 2 ? [] : ['first']));
        [].concat(this.nodes[word]).forEach(n => n.classList.remove('glow'));
        this.targets = left.flatMap(w => this.nodes[w]);
      }
      this.word = left[0]; this.wrong = this.idle = 0;
      Sfx.pop();
      this.onPart(word, node);
      this.nudgeLater();
      return true;
    }
    this.word = word;
    super.attempt(word, node);
    this.onPart(word, node);
    return true;
  }
}

// "First jump, then run!": the second one counts only after the first.
class StepQuiz extends Quiz {
  constructor(sc, o) {
    super(sc, { ...o, word: o.steps[0], target: o.nodes[0] });
    this.then = { word: o.steps[1], node: o.nodes[1] }; this.onPart = o.onPart;
    Store.count(o.steps[1], 'heard');
  }
  attempt(word, node) {
    if (this.over || this.asleep || Pause.n || word !== this.word || !this.then) {
      const right = super.attempt(word, node);
      if (right) this.onPart(word, node);
      return right;
    }
    this.given.add(word);
    this.sc.hush();
    Store.count(word, 'right', ...(this.wrong || this.idle >= 2 ? [] : ['first']));
    node.classList.remove('glow');
    this.word = this.then.word; this.targets = [this.then.node]; this.then = null;
    this.wrong = this.idle = 0;
    Sfx.pop();
    this.onPart(word, node);
    this.nudgeLater();
    return true;
  }
}

/* ---------- the usual ways to ask ---------- */
// One right picture among others. They stand in `place` (a class of the island), each is an `item`.
async function chooseOne(sc, ask, { place, item, all, right, art, lines, again = lines, wrongLine }) {
  const box = sc.add(el('div', `${place} n${all.length}`));
  let quiz;
  const nodes = all.map((x, k) => {
    const b = sc.add(button(item, art(x, k), x), box);
    b.style.setProperty('--i', k);
    b.onclick = () => quiz.attempt(x, b);
    return b;
  });
  const target = nodes[all.indexOf(right)];
  quiz = new Quiz(sc, { word: right, target, lines, again, wrongLine });
  await ask(quiz, target);
  box.classList.add('chosen'); target.classList.add('picked');
  return { box, nodes, target };
}
// Drag `b` to somebody or something: that says both words of the question at once. A tap says only the first.
// `there(b)` is what lies under it: [word, node], or nothing.
function carry(b, word, zone, quiz, there) {
  handOver(b, zone, () => !Pause.n && !quiz().over && !quiz().asleep, () => {
    const q = quiz(), [x, y] = b.style.translate.split(' ').map(parseFloat), place = Math.hypot(x, y) > b.offsetWidth * 0.4 ? there(b) : null;      // less is a tap with a shaky finger
    if (!(place && q.given.has(word)) && !q.attempt(word, b)) return;
    if (place && !q.over) q.attempt(...place);
  });
}
const middle = n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const apart = (a, b) => { const [x, y] = middle(a), [X, Y] = middle(b); return Math.hypot(x - X, y - Y); };
// What was touched instead: only single words are named, for the rest the sentence comes once more.
const nameIt = w => (KIND[w] ? `${cap(w)}!` : '');
// The right one first, then up to `n` in all of the others, all of them different; mixed.
const among = (right, others, n) => shuffle([right, ...new Set(others.filter(x => x !== right))].slice(0, n));
