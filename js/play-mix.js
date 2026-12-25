'use strict';
// The magic machine: two words go in, one funny thing comes out. "Red car", "two cats", "happy dog".
// Bear orders, the child puts both words into the machine; the order of the two does not matter.

// What can stand behind a colour, a number or a feeling.
const COUNTED = [...ANIMALS, ...FARM, ...ZOO, ...SEA, ...FRUITS, ...VEGGIES, ...VEHICLES, ...TOYS, 'egg', 'cake', 'cup', 'book', 'chair'].filter(w => !['grape', 'corn'].includes(w));
const MIX = {
  color: { first: COLORS, second: Object.keys(DYED), show: w => dyed(w, 'plain') },
  number: { first: NUMBERS, second: COUNTED, show: wordArt },
  feeling: { first: FEELINGS, second: [...ANIMALS, ...FARM, ...ZOO].filter(a => !FACES[a].bill), show: wordArt },     // a beak has no other face
};
const paintPot = w => pic(`pot-${w}`);
const mixerCard = w => (kindOf(w) === 'color' ? paintPot(w) : wordArt(w));

// The kinds that can be mixed with these words, each with its words.
function mixKinds(words) {
  const all = Object.entries(MIX).map(([kind, m]) => ({ kind, first: m.first.filter(w => words.includes(w)), second: m.second.filter(w => words.includes(w)), show: m.show }));
  return all.filter(m => m.first.length > 1 && m.second.length > 1);
}
// `n` orders: the kinds take turns, and no word comes twice as long as there are others.
function mixOrders(n) {
  const kinds = shuffle(mixKinds(playWords())), used = new Set(), list = [];
  const take = words => { const w = pick(words.filter(x => !used.has(x)).length ? words.filter(x => !used.has(x)) : words); used.add(w); return w; };
  while (list.length < n) {
    const m = kinds[list.length % kinds.length];
    const text = phrase(take(m.first.filter(w => w !== 'one')), take(m.second));       // "one cat" is no surprise
    if (!list.includes(text)) list.push(text);
  }
  return list;
}
const isPair = text => typeof text === 'string' && partsOf(text).length === 2 && partsOf(text).every(w => KIND[w]);
// "A red car!", "Two cats!", "Red shoes!"
const pairName = text => { const [a, b] = partsOf(text); return cap(kindOf(a) === 'number' || PLURAL.has(b) ? text : withArticle(text)); };
const thatWas = w => (['color', 'number'].includes(kindOf(w)) ? `That's ${w}.` : thatIs(w));

// A question with two answers. Each one is counted for itself.
class PairQuiz extends Quiz {
  constructor(sc, o) {
    super(sc, { ...o, word: o.pair[0], target: o.nodes.flat() });                 // a node may also be a list (two ears)
    this.open = new Map(o.pair.map((w, i) => [w, o.nodes[i]]));
    this.onPart = o.onPart;
    Store.count(o.pair[1], 'heard');
  }
  attempt(word, node) {
    if (this.over || this.asleep || Pause.n || !this.open.has(word)) return super.attempt(word, node);
    const done = [].concat(this.open.get(word));
    this.open.delete(word);
    if (this.open.size) {
      this.given.add(word);
      this.sc.hush();
      Store.count(word, 'right', ...(this.wrong || this.idle >= 2 ? [] : ['first']));
      done.forEach(n => n.classList.remove('glow'));
      this.targets = [...this.open.values()].flat(); this.word = [...this.open.keys()][0];
      this.wrong = this.idle = 0;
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

Scenes.mix = async sc => {
  sc.back.innerHTML = SCENERY.stage();
  let quiz = null, repeat = () => quiz && quiz.repeat();
  sc.hud({ repeat: () => repeat() });
  const mid = Store.s.mid.mix;
  const run = mid && Array.isArray(mid.list) && mid.i < mid.list.length && mid.list.every(isPair) ? mid : (Store.s.mid.mix = { list: mixOrders(5), i: 0 });
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  const bear = sc.add(el('div', 'mix-bear', ANIMAL_ART.bear()));
  const machine = sc.add(button('mixer', `<span class="hopper h-a"></span><span class="hopper h-b"></span><span class="mixer-body">${pic('mixer')}</span>`, 'magic machine'));
  const left = sc.add(el('div', 'mix-shelf first')), right = sc.add(el('div', 'mix-shelf second'));
  machine.onclick = () => { if (!Pause.n) { Sfx.clunk(); wiggle($('.mixer-body', machine)); } };

  // Cards for both shelves; `give(word, node, side)` is called when one is handed over.
  const lay = (m, firsts, seconds, ready, give) => {
    const put = (shelf, words, art, side) => words.map((w, i) => {
      const b = button('mix-card', `<span class="in">${art(w)}</span>`, w);
      shelf.append(b);
      handOver(b, machine, () => !Pause.n && ready(w, side), () => give(w, b, side));
      animate(b, [{ scale: '.2', opacity: 0 }, { scale: '1.06', opacity: 1, offset: 0.7 }, { scale: '1', opacity: 1 }], 420, { delay: i * 70, fill: 'backwards' });
      return b;
    });
    left.replaceChildren(); right.replaceChildren();
    return [put(left, firsts, mixerCard, 0), put(right, seconds, m.show, 1)];
  };
  // The picture falls into its funnel and looks out at the top.
  const feed = async (w, node, side, art) => {
    const hopper = $(side ? '.h-b' : '.h-a', machine);
    const going = fly(sc, art(w), node, hopper, { ms: 520 });
    node.style.visibility = 'hidden';
    await going;
    hopper.innerHTML = art(w);
    Sfx.bubble(side * 2);
  };
  // It shakes, it bubbles, and out comes the new thing.
  const mix = async text => {
    left.classList.add('gone'); right.classList.add('gone');
    machine.classList.add('rumble');
    for (let i = 0; i < 4; i++) { if (i % 2) Sfx.bubble(i); else Sfx.clunk(); await sc.wait(240); }
    machine.classList.remove('rumble');
    $$('.hopper', machine).forEach(h => { h.innerHTML = ''; });
    const made = sc.add(el('div', 'made', `<span class="in">${wordArt(text)}</span>${spell(text)}`));
    made.classList.toggle('with-word', !!$('.spell', made));
    Sfx.good(); Confetti.burst(26); popOut(made);
    bear.classList.add('is-open');
    const [a, b] = partsOf(text);
    await sc.lines(['Ta-da!', () => Sfx.word(kindOf(a) === 'feeling' ? a : b), `${pairName(text)}!`]);
    bear.classList.remove('is-open'); bear.classList.add('is-happy');
    return made;
  };
  const clear = async made => {
    if (made) await sc.guard(animate(made, [{ opacity: 1 }, { opacity: 0 }], 220));
    if (made) made.remove();
    bear.classList.remove('is-happy');
    left.replaceChildren(); right.replaceChildren();
    left.classList.remove('gone'); right.classList.remove('gone');
  };

  await sc.wait(400);
  if (run.i === 0) {
    bear.classList.add('is-waving');
    await sc.lines([() => { Sfx.clunk(); hop(machine, 5); }, 'Look! A magic machine!', 'Put two things in!']);
    bear.classList.remove('is-waving');
  }

  for (let first = true; run.i < run.list.length; first = false) {
    const text = run.list[run.i], [a, b] = partsOf(text), m = { kind: kindOf(a), ...MIX[kindOf(a)] };
    const known = mixKinds(playWords()).find(x => x.kind === m.kind) || m;
    const n = [2, 2, 3, 3, 3][run.i];
    const firsts = shuffle([a, ...others(known.first, a, n - 1)]), seconds = shuffle([b, ...others(known.second, b, n - 1)]);
    const got = [];
    const [L, R] = lay(m, firsts, seconds, () => !quiz.over && !quiz.asleep, (w, node) => quiz.attempt(w, node));
    const nodes = [L[firsts.indexOf(a)], R[seconds.indexOf(b)]];
    quiz = new PairQuiz(sc, {
      pair: [a, b], nodes, wrongLine: thatWas,
      lines: [`${cap(text)}, please!`], again: [`${cap(text)}, please!`],
      onPart: (w, node) => { const side = w === b ? 1 : 0; got.push(feed(w, node, side, side ? m.show : mixerCard)); sc.say(`${cap(w)}!`); },
    });
    const stopHand = first ? showHand(sc, nodes[0], machine) : null;
    await quiz.ask();
    if (stopHand) stopHand();
    await Promise.all(got);
    const made = await mix(text);
    await sc.lines([pick(['Thank you!', 'I like it!', 'Wow!'])]);
    await yourTurn(sc, text, run.i, made);
    await fly(sc, wordArt(text), $('.in', made), tray.slot(run.i));
    tray.fill(run.i, text); Sfx.sparkle();
    run.i++; Store.save();
    await clear(made);
    await Rest.pausePoint(sc);
  }

  // Now the machine belongs to the child: any two things, as often as wanted.
  quiz = null; sc.quiz = null;
  const go = sc.add(button('round go', ICONS.play, 'Go on'), sc.root);
  let finish, done = false;
  const enough = new Promise(r => { finish = () => { done = true; go.classList.add('used'); r('go'); }; });
  go.onclick = finish;
  const free = () => sc.lines(['Your turn!', 'Make something funny!']);
  repeat = free;
  free();
  for (let i = 0; i < 12 && !done; i++) {
    const m = pick(mixKinds(playWords()));
    let chosen;
    const both = new Promise(r => { chosen = r; }), put = [null, null], falling = [];
    const cards = lay(m, shuffle(m.first).slice(0, 3), shuffle(m.second).slice(0, 3), (w, side) => !done && !put[side], (w, node, side) => {
      put[side] = w;
      sc.say(`${cap(w)}!`); falling.push(feed(w, node, side, side ? m.show : mixerCard));
      if (put[0] && put[1]) chosen('mixed');
    });
    let stopHand = () => {}, idle = 0;
    sc.resume = free;
    const nudge = setInterval(() => {
      if (Pause.n || !sc.alive) return;
      idle++;
      stopHand();
      const side = put[0] ? 1 : 0;
      if (idle < 3) { if (!put[side]) stopHand = showHand(sc, cards[side][0]); free(); } else if (idle === 3) stopHand = showHand(sc, go); else finish();
    }, 9000);
    sc.ending.push(() => clearInterval(nudge));
    const what = await sc.guard(Promise.race([both, enough]));
    clearInterval(nudge); stopHand(); sc.resume = null;
    if (what === 'go') break;
    await Promise.all(falling);
    const made = await mix(phrase(put[0], put[1]));
    put.forEach(w => Store.count(w, 'heard'));
    await sc.guard(Promise.race([sc.wait(1200), enough]));
    await clear(made);
    await Rest.pausePoint(sc);
  }
  go.remove();
  await curtain(sc, 'mix', run.list);
};
