'use strict';
// The shadow show of the tent theatre. The light is low and only black shapes stand on the cloth.
// By turns the child finds a shadow by its name ("Where is the lion?") and guesses whose shadow it is ("Who is it?").
// When it is found the light goes on and the shadow becomes a picture. No new art: a shadow is the picture without its colours.

// Things that can be told by their outline alone, and those among them that look too much alike to stand side by side.
const SHADY = [...ANIMALS, ...FARM, ...ZOO, 'banana', 'grape', 'egg', 'milk', 'bread', 'cake', 'ice cream', 'ball', 'doll', 'robot', 'kite', ...VEHICLES, 'cup', 'bed', 'chair', 'table', 'carrot', 'corn'];
const SAME_SHAPE = [['bear', 'panda', 'pig'], ['horse', 'zebra', 'cat'], ['duck', 'hen'], ['dog', 'elephant', 'monkey'], ['cow', 'sheep'], ['ball', 'egg'], ['carrot', 'corn'], ['milk', 'bread'], ['car', 'bus']];
const sameShape = (a, b) => soundsLike(a, b) || SAME_SHAPE.some(g => g.includes(a) && g.includes(b));
const TURNS = [['find', 2], ['guess', 3], ['find', 3], ['guess', 3], ['find', 4]];
const isAlive = w => HEROES.includes(w);

const shadyWords = () => { const known = SHADY.filter(w => playWords().includes(w)); return known.length < 8 ? [...new Set([...known, ...ANIMALS, 'banana', 'grape'])] : known; };
// `w` and others that cannot be mistaken for it or for each other; `akin`: rather animals with animals and things with things.
function shadesWith(w, n, akin = false) {
  const set = [w], words = homely(shadyWords());
  for (const x of akin ? [...words.filter(y => isAlive(y) === isAlive(w)), ...words] : words) if (set.length < n && !set.some(y => y === x || sameShape(x, y))) set.push(x);
  return shuffle(set);
}
// Five words; things and animals both come when both are known.
function shadowList() {
  const words = homely(shadyWords()), some = words.filter(isAlive).slice(0, 3), things = words.filter(w => !isAlive(w)).slice(0, 2);
  return shuffle([...some, ...things, ...words.filter(w => !some.includes(w) && !things.includes(w))].slice(0, TURNS.length));
}

Scenes.shadow = async sc => {
  enterStage(sc, 'shadow');
  let quiz = null, repeat = () => quiz && quiz.repeat();
  sc.hud({ repeat: () => repeat() });
  const mid = Store.s.mid.shadow;
  const run = mid && Array.isArray(mid.list) && mid.list.length === TURNS.length && mid.i < mid.list.length && mid.list.every(w => SHADY.includes(w)) ? mid : (Store.s.mid.shadow = { list: shadowList(), i: 0 });
  sc.back.append(el('div', 'dusk'));
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  const cloth = sc.add(el('div', 'cloth', pic('screen')));
  const host = sc.add(el('div', 'cloth-host', ANIMAL_ART.lion()));
  const light = on => { sc.root.classList.toggle('lights', on); if (on) Sfx.match(); };
  const shade = w => `<span class="cut"><span class="in">${wordArt(w)}</span></span>`;

  await sc.wait(400);
  let first = run.i === 0;
  if (first) await sc.lines([() => { Sfx.animal('lion'); hop(host, 8); }, 'Look at the shadows!']);
  for (; run.i < run.list.length; run.i++, Store.save()) {
    const word = run.list[run.i], [way, n] = TURNS[run.i], all = shadesWith(word, n, way === 'guess'), field = sc.add(el('div', `shades n${way === 'find' ? n : 1}`), cloth);
    let star, asked, stop = () => {};
    light(false);
    if (way === 'find') {
      const nodes = all.map((w, i) => {
        const b = button('shade', shade(w), 'shadow');
        field.append(b);
        animate(b, [{ opacity: 0, translate: '0 12%' }, { opacity: 1, translate: '0 0' }], 520, { delay: i * 140, fill: 'backwards', easing: 'ease-out' });
        b.onclick = () => quiz.attempt(w, b);
        return b;
      });
      star = nodes[all.indexOf(word)];
      const line = `Where is the ${word}?`;
      quiz = new Quiz(sc, { word, target: star, lines: [line], again: [line], wrongLine: thatIs });
      asked = quiz.ask();
      if (first) stop = showHand(sc, star);
      await asked;
    } else {
      star = sc.add(button('shade', shade(word), 'shadow'), field);
      animate(star, [{ translate: '-70% 0', opacity: 0 }, { translate: '0 0', opacity: 1 }], 900, { easing: 'ease-out' });
      host.classList.add('gone');
      const row = sc.add(el('div', 'guesses')), line = isAlive(word) ? 'Who is it?' : 'What is it?', noise = () => { Sfx.word(word); hop($('.cut', star), 5); };
      const nodes = all.map((w, i) => {
        const b = button('guess', `<span class="in">${wordArt(w)}</span>`, w);
        row.append(b);
        animate(b, [{ scale: '.2', opacity: 0 }, { scale: '1.07', opacity: 1, offset: 0.7 }, { scale: '1', opacity: 1 }], 460, { delay: i * 90, fill: 'backwards' });
        b.onclick = () => quiz.attempt(w, b);
        return b;
      });
      const right = nodes[all.indexOf(word)];
      quiz = new Quiz(sc, { word, target: right, again: [noise, line], wrongLine: thatIs,
        lines: [noise, line, ...all.flatMap((w, i) => [() => { if (!quiz.over) hop(nodes[i], 7); }, `${cap(w)}!`]), line] });
      star.onclick = () => { if (!quiz.over) quiz.repeat(); };
      await quiz.ask();
      row.classList.add('chosen'); right.classList.add('picked');
      await fly(sc, wordArt(word), right, star, { shrink: false });
      row.remove(); host.classList.remove('gone');
    }
    stop(); first = false;
    field.classList.add('chosen'); star.classList.add('lit'); light(true);
    Confetti.burst(18); Sfx.sparkle();
    await sc.wait(350);
    host.classList.add('is-happy', 'is-open'); star.classList.add('is-happy', 'is-open'); hop($('.cut', star), 8);
    await sc.lines([`Yes! ${cap(word)}!`, () => Sfx.word(word)]);
    await yourTurn(sc, word, run.i, star);
    host.classList.remove('is-happy', 'is-open');
    await fly(sc, wordArt(word), star, tray.slot(run.i));
    tray.fill(run.i, word); Sfx.pop();
    await sc.guard(animate(field, [{ opacity: 1 }, { opacity: 0 }], 260));
    field.remove();
    await Rest.pausePoint(sc);
  }

  // All of them dance over the cloth, first as shadows, then in the light.
  sc.resume = null; repeat = () => {};
  light(false);
  const row = sc.add(el('div', 'shades parade n5', run.list.map((w, i) => `<span class="shade" style="--i:${i}">${shade(w)}</span>`).join('')), cloth);
  const stop = beatOf(sc, 'dance');
  await sc.guard(animate(row, [{ opacity: 0, translate: '-30% 0' }, { opacity: 1, translate: '0 0' }], 1400, { easing: 'ease-out' }));
  await sc.wait(1900);
  light(true); [...row.children].forEach(x => x.classList.add('lit', 'is-happy', 'is-open'));
  Sfx.clap(); Confetti.burst(40);
  await sc.lines(['Lights on!']);
  await sc.wait(1500);
  stop();
  await curtain(sc, 'shadow', run.list, ANIMAL_ART.lion());
};
