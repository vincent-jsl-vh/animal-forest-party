'use strict';
// Duck the postman: words from earlier days come back as letters (see Store.mailToday for the calendar).
//   1. Remember: a letter opens and only the picture comes out. Bear asks "What is it?" before he says the word.
//   2. Listen: hear the word and put the right picture into Duck's bag, among pictures from other islands.
// Only the second step moves a word on in the calendar, because a voice is measured but never judged.

// Words of these kinds can only be told apart from each other: every animal has a nose, an apple is red too.
const OWN_KIND = new Set(['color', 'number', 'action', 'family', 'feeling', 'body', 'shape']);
// Pictures that a child could rightly take for one another never stand in the same question.
const ALIKE = [['orange', 'ball', 'tomato', 'pumpkin', 'apple', 'sun', 'yo-yo'], ['car', 'van', 'bus'], ['rain', 'umbrella', 'cloud'], ['whale', 'fish', 'dolphin'],
  ['duck', 'hen'], ['horse', 'zebra', 'cow'], ['bear', 'panda'], ['box', 'bag'], ['milk', 'cup'], ['cake', 'bread'], ['doll', 'queen'], ['watermelon', 'pumpkin']];

const whatIs = w => {
  switch (kindOf(w)) {
    case 'color': return 'What color is it?';
    case 'number': return 'What number is it?';
    case 'action': return `What can ${cap(ACTOR[w])} do?`;
    case 'family': return 'Who is it?';
    case 'feeling': return 'How does Bear feel?';
    default: return PLURAL.has(w) ? 'What are these?' : 'What is it?';
  }
};
const whereIs = w => {
  switch (kindOf(w)) {
    case 'color': case 'number': return `Find ${w}!`;
    case 'action': return `Who can ${w}?`;
    case 'family': return `Where is ${CALL[w]}?`;
    case 'feeling': return `Who is ${w}?`;
    default: return `Where ${PLURAL.has(w) ? 'are' : 'is'} the ${w}?`;
  }
};
const thatOne = w => {
  switch (kindOf(w)) {
    case 'color': case 'number': return `That's ${w}.`;
    case 'family': return `That's ${CALL[w]}.`;
    case 'action': return `${cap(ACTOR[w])} can ${w}.`;
    default: return thatIs(w);
  }
};

// The word and n - 1 others: learned words from as many different islands as possible.
function mailChoice(word, n) {
  const own = GROUPS.find(g => g.words.includes(word)), known = w => !!Store.s.cards[w];
  const fine = w => w !== word && !ALIKE.some(a => a.includes(w) && a.includes(word));
  const mates = shuffle(own.words.filter(w => w !== word)).sort((a, b) => known(b) - known(a) || fine(b) - fine(a));
  if (OWN_KIND.has(own.kind)) return shuffle([word, ...mates.slice(0, n - 1)]);
  const others = shuffle(GROUPS.filter(g => g !== own && !OWN_KIND.has(g.kind))).map(g => shuffle(g.words.filter(w => known(w) && fine(w)))).filter(l => l.length);
  return shuffle([word, ...[...others.map(l => l[0]), ...others.flatMap(l => l.slice(1)), ...mates].slice(0, n - 1)]);
}

Scenes.mail = async sc => {
  const m = Store.mailToday();
  sc.back.innerHTML = SCENERY.mail();
  if (!m) { await sc.wait(50); Game.go('map'); return; }
  let quiz = null, resay = () => {};
  sc.hud({ repeat: () => (quiz ? quiz.repeat() : resay()) });
  const n = m.list.length, tray = new Tray(sc, n), ink = i => LETTER_INKS[i % LETTER_INKS.length];
  const duck = sc.add(el('div', 'mail-duck', `${POSTMAN()}<i class="mail-bag"></i>`)), bag = $('.mail-bag', duck);
  const plain = Store.s.settings.spell === 'off' ? ' no-word' : '';
  const quack = () => { Sfx.animal('duck'); duck.classList.add('is-open'); hop(duck, 7); setTimeout(() => duck.classList.remove('is-open'), 700); };
  duck.addEventListener('pointerdown', () => { Sfx.unlock(); quack(); });
  const opening = m.open < n;
  m.list.forEach((w, i) => { if (i < (opening ? m.open : m.i)) tray.fill(i, w); else if (opening) tray.slot(i).innerHTML = LETTER_ART.shut(ink(i)); });
  await sc.wait(350);

  /* ---------- 1. open the letters, remember the words ---------- */
  if (opening) {
    if (!m.open) await sc.lines([quack, 'Hello! I am the postman!', 'I have letters for you!']);
  }
  for (let first = true; m.open < n; first = false) {
    const i = m.open, word = m.list[i], k = ink(i);
    const letter = sc.add(el('div', 'mail-letter', `<span class="mail-back">${LETTER_ART.back()}</span>`));
    const card = sc.add(button(`mail-card${plain}`, `<span class="mail-pic">${wordArt(word)}</span>${spell(word)}`, 'A picture'), letter);
    letter.insertAdjacentHTML('beforeend', `<span class="mail-front">${LETTER_ART.front(k)}</span><span class="mail-flap">${LETTER_ART.flap(k)}</span>`);
    const seal = sc.add(button('mail-seal', '', 'Open the letter'), letter);
    // It flies out of the bag.
    const a = bag.getBoundingClientRect(), b = letter.getBoundingClientRect();
    tray.slot(i).classList.add('mail-gone');
    quack(); Sfx.whoosh();
    const from = `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px)`;
    await sc.guard(animate(letter, [{ transform: `${from} scale(.2) rotate(-20deg)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'none' }], 760, { easing: 'cubic-bezier(.3, 1.2, .5, 1)' }));

    const touched = new Promise(r => { seal.onclick = () => r(true); });
    resay = sc.resume = () => sc.lines(['Open the letter!']);
    sc.lines([first ? 'Look! A letter!' : i === n - 1 ? 'The last letter!' : 'One more letter!', 'Open the letter!']);
    let stopHand = first ? showHand(sc, seal) : () => {};
    if (!(await sc.guard(Promise.race([touched, sleep(8000)])))) {
      await sc.guard(Pause.gate());
      if (!first) stopHand = showHand(sc, seal);
      hop(letter, 5); resay();
      await sc.guard(Promise.race([touched, sleep(7000)]));       // and then Duck opens it
      await sc.guard(Pause.gate());
    }
    stopHand(); seal.remove(); sc.resume = null;
    sc.hush(); Sfx.pop();
    letter.classList.add('flap-up');
    await sc.wait(380);
    Sfx.whoosh(); letter.classList.add('card-up');
    await sc.wait(520);
    letter.classList.add('card-out');
    await sc.wait(560);

    // First the question, then a moment to think, and only then the word.
    Store.count(word, 'heard');
    const said = await yourTurn(sc, word, i, card, whatIs(word));
    card.classList.add('named'); card.setAttribute('aria-label', word);
    resay = sc.resume = () => sc.lines([introOf(word)]);
    await sc.lines([() => { Sfx.word(word); if (kindOf(word) === 'animal') card.classList.add('is-open'); hop(card, 6); }, introOf(word), ...(said ? [pick(PRAISE.slice(1))] : [`${cap(word)}!`])], { slow: true });
    card.classList.remove('is-open'); sc.resume = null; resay = () => {};
    await fly(sc, wordArt(word), $('.mail-pic', card), tray.slot(i), { ms: 620 });
    tray.slot(i).classList.remove('mail-gone'); tray.fill(i, word); Sfx.sparkle();
    m.open++; Store.save();
    await sc.guard(animate(letter, [{ opacity: 1 }, { opacity: 0 }], 220));
    letter.remove();
    await Rest.pausePoint(sc);
  }

  /* ---------- 2. listen, and put the pictures into the bag ---------- */
  if (opening) for (const s of tray.root.children) { s.innerHTML = ''; s.classList.remove('on'); }
  for (let first = true; m.i < n; first = false) {
    const i = m.i, word = m.list[i], choice = mailChoice(word, Store.s.cards[word].step >= 2 ? 4 : 3);
    const posts = sc.add(el('div', `mail-posts of${choice.length}`));
    const nodes = choice.map((w, j) => {
      const b = button(`mail-post${plain}`, `<span class="mail-pic">${wordArt(w)}</span>${spell(w)}`, w);
      posts.append(b);
      animate(b, [{ transform: 'translateY(30%) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, { delay: j * 90, fill: 'backwards' });
      b.onclick = () => quiz.attempt(w, b);
      return b;
    });
    const target = nodes[choice.indexOf(word)];
    quiz = new Quiz(sc, { word, target, wrongLine: thatOne, lines: [`${cap(word)}!`, whereIs(word)], again: [`${cap(word)}.`, whereIs(word)] });
    if (first) await quiz.greet(i ? ['Help Duck!'] : [quack, 'Now help Duck!', 'Put the pictures in the bag!']);
    const wrong = await quiz.ask();
    Store.reviewed(word, !wrong && quiz.idle < 2);
    m.i++; Store.save();

    posts.classList.add('chosen'); target.classList.add('picked', 'named');
    if (kindOf(word) === 'animal') target.classList.add('is-open');
    Sfx.word(word);
    await sc.lines([`Yes! ${cap(word)}!`]);
    duck.classList.add('is-happy');
    await fly(sc, wordArt(word), $('.mail-pic', target), bag, { ms: 700 });
    hop(duck, 6); tray.fill(i, word); Sfx.sparkle();
    await sc.guard(animate(posts, [{ opacity: 1 }, { opacity: 0 }], 240));
    posts.remove(); duck.classList.remove('is-happy');
    await Rest.pausePoint(sc);
  }
  quiz = null; resay = () => {}; sc.resume = null;
  duck.classList.add('is-happy');
  await sc.lines([quack, 'Thank you! See you!']);
  await celebrate(sc, 'mail', m.list, POSTMAN());
};

// Duck on the map: a visitor, never a gate. Nothing waits for him, and tomorrow he comes again.
function postmanCalls(sc, open) {
  if (!Store.mailToday()) return null;
  const b = sc.add(button('mail-call', `${POSTMAN()}<span class="mail-flag">${LETTER_ART.shut('red')}</span>`, 'Letters from Duck'));
  b.onclick = () => open(b);
  return b;
}
