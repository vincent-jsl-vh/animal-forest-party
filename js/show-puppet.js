'use strict';
// The puppet show of the castle theatre. Three times the child chooses a puppet, how it feels and what it does, and sees it play.
// Then all three hang there together: "Who is happy?" - "Who can dance?" The child knows, it was its own idea.

const PUPPETS = HEROES.filter(a => !FACES[a].bill);          // a beak has no other face
const ACTS = 3;
// A puppet hangs on a wooden cross.
const hanging = inner => `<span class="strings">${svg(345, 640, line('M172 20V-900M55 66L92 420M172 66V330M290 66L262 420', '#8a6a48', 3.4) + image('cross', 300, 110, '', 22, 0))}</span><span class="puppet-body">${inner}</span>`;
const moody = (who, mood, act = '') => { const own = creature(who, [], '', FEEL_FACE[mood] ? '' : mood); return feeling(mood, act ? acting(act, own) : own); };
const isPlay = x => x && PUPPETS.includes(x.who) && FEELINGS.includes(x.mood) && ACTIONS.includes(x.act);

Scenes.puppet = async sc => {
  enterStage(sc, 'puppet');
  let quiz = null, repeat = () => {};
  sc.hud({ repeat: () => repeat() });
  const mid = Store.s.mid.puppet, words = playWords();
  const run = mid && Array.isArray(mid.list) && mid.list.length <= ACTS && mid.list.every(isPlay) ? mid : (Store.s.mid.puppet = { list: [], i: 0 });
  const tray = new Tray(sc, ACTS), photo = i => { const p = run.list[i], s = tray.slot(i); s.innerHTML = moody(p.who, p.mood); s.classList.add('on'); };
  run.list.forEach((_, i) => photo(i));
  const again = f => { repeat = f; };
  // Three to choose from, nothing that was on stage already; what is known comes first.
  const three = (all, key) => { const free = all.filter(w => !run.list.some(p => p[key] === w)), known = free.filter(w => words.includes(w)); return shuffle((known.length > 2 ? homely(known) : [...known, ...shuffle(free.filter(w => !known.includes(w)))]).slice(0, 3)); };
  const drop = async node => { Sfx.whoosh(); await sc.guard(animate(node, [{ translate: '0 -130%' }, { translate: '0 5%', offset: 0.7 }, { translate: '0 -2%', offset: 0.86 }, { translate: '0 0' }], 900, { easing: 'ease-out' })); };
  const lift = async node => { Sfx.whoosh(); await sc.guard(animate(node, [{ translate: '0 0' }, { translate: '0 -130%' }], 620, { easing: 'ease-in' })); node.remove(); };

  await sc.wait(400);
  Sfx.sparkle();
  while (run.list.length < ACTS) {
    const i = run.list.length;
    const who = await pickCard(sc, { cls: 'of-puppet', list: three(PUPPETS, 'who'), art: w => ANIMAL_ART[w](), question: 'Who is in the show?', again });
    const p = { who: who.word };
    await sc.lines([() => Sfx.animal(p.who), `The ${p.who}!`]);
    await cardsAway(sc, who.row);
    const node = sc.add(button('puppet', hanging(ANIMAL_ART[p.who]()), p.who)), body = $('.puppet-body', node);
    await sc.guard(Pictures.ready(node) || Promise.resolve());
    await drop(node);

    node.classList.add('aside');
    const mood = await pickCard(sc, { cls: 'of-mood', list: three(FEELINGS, 'mood'), art: w => moody(p.who, w), question: 'How do you feel?', again });
    p.mood = mood.word;
    body.innerHTML = moody(p.who, p.mood); hop(node, 6);
    await sc.lines([() => Sfx.feeling(p.mood), `I'm ${p.mood}!`]);
    await cardsAway(sc, mood.row);
    const act = await pickCard(sc, { cls: 'of-mood', list: three(ACTIONS, 'act'), art: w => actArt(w, p.who), question: 'What can you do?', again });
    p.act = act.word;
    await sc.lines([`${cap(p.act)}!`]);
    await cardsAway(sc, act.row);

    // The play. While the music goes on, every touch makes the puppet hop.
    node.classList.remove('aside');
    body.innerHTML = moody(p.who, p.mood, p.act); node.classList.add('playing');
    const stop = beatOf(sc, p.act);
    node.onclick = () => { if (Pause.n) return; Sfx.marimba(pick([523, 587, 659, 784]), 0, 0.3); hop(body, 12); Confetti.burst(5); };
    repeat = () => sc.lines([`Look! I can ${p.act}!`]);
    await sc.wait(500);
    await sc.lines([`I'm ${p.mood}!`, `Look! I can ${p.act}!`]);
    const hand = i ? () => {} : showHand(sc, node);
    await sc.wait(i ? 3000 : 4200);
    hand(); stop(); node.onclick = null; node.classList.remove('playing');
    body.innerHTML = moody(p.who, p.mood);
    Sfx.clap(); Confetti.burst(30);
    await sc.lines(['Clap your hands!', () => Sfx.clap()]);
    await yourTurn(sc, i ? p.act : p.mood, i, node);
    Store.count(p.who, 'heard'); Store.count(p.mood, 'heard'); Store.count(p.act, 'heard');
    run.list.push(p); Store.save();
    await fly(sc, moody(p.who, p.mood), body, tray.slot(i));
    photo(i); Sfx.pop();
    await lift(node);
    await Rest.pausePoint(sc);
  }

  // Who was who?
  const row = sc.add(el('div', 'troupe')), bodies = [];
  const nodes = run.list.map(p => { const b = button('puppet', hanging(moody(p.who, p.mood)), p.who); row.append(b); bodies.push($('.puppet-body', b)); return b; });
  await sc.guard(Pictures.ready(row) || Promise.resolve());
  await Promise.all(nodes.map((b, i) => sc.wait(i * 160).then(() => drop(b))));
  const [a, b] = shuffle([0, 1, 2]), test = [[a, 'mood', `Who is ${run.list[a].mood}?`], [b, 'act', `Who can ${run.list[b].act}?`]];
  repeat = () => quiz && quiz.repeat();
  for (const [k, key, line] of test) {
    const p = run.list[k];
    if (key === 'act') run.list.forEach((x, i) => { bodies[i].innerHTML = moody(x.who, x.mood, x.act); });
    nodes.forEach((n, i) => { n.onclick = () => quiz.attempt(run.list[i][key], n); });
    quiz = new Quiz(sc, { word: p[key], target: nodes[k], lines: [line], again: [line], wrongLine: w => (key === 'mood' ? `I'm ${w}!` : `Look! I can ${w}!`) });
    await quiz.ask();
    nodes[k].classList.add('picked'); hop(bodies[k], 10); Confetti.burst(20);
    await sc.lines([`Yes! ${cap(p[key])}!`]);
    nodes[k].classList.remove('picked');
  }
  // Everybody plays at once.
  sc.resume = null; repeat = () => {}; nodes.forEach(n => { n.onclick = null; });
  run.list.forEach((x, i) => { bodies[i].innerHTML = moody(x.who, x.mood, x.act); });
  const stop = beatOf(sc, 'dance');
  Sfx.clap(); Confetti.burst(40);
  await sc.lines(['Clap your hands!']);
  await sc.wait(1800);
  stop();
  await curtain(sc, 'puppet', run.list.map(p => p.who), moody(run.list[0].who, run.list[0].mood));
};
