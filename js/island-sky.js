'use strict';
// Island 15: choose the sun, the moon or the rain, and the whole sky changes.

const SKY_SAYS = {
  sun: ['Hello, sun!', "It's sunny!"], moon: ['Good night, moon!'], star: ['Twinkle, twinkle, little star!'],
  cloud: ['Float, cloud, float!'], rain: ['Drip, drop, drip, drop!', "It's raining!"],
};
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const SKY_SHOW = {
  sun: () => '<i class="beams"></i>',
  moon: () => many(12, i => `<i class="firefly f${i % 3}" style="left:${(i * 37 + 6) % 96}%;top:${(i * 23 + 8) % 56}%"></i>`),
  star: () => many(12, i => `<img class="twinkler" src="${IMG('star')}" alt="" style="left:${[3, 11, 19, 27, 34, 64, 71, 79, 87, 94, 8, 85][i]}%;top:${[20, 42, 24, 50, 16, 18, 48, 26, 44, 20, 62, 62][i]}%;animation-delay:-${(i * 0.37).toFixed(2)}s;--s:${0.6 + (i % 4) * 0.25}">`),
  cloud: () => many(8, i => `<img class="passing" src="${IMG('cloud')}" alt="" style="top:${10 + (i * 19) % 48}%;animation-delay:-${(i * 0.8).toFixed(1)}s;--s:${0.7 + (i % 3) * 0.3}">`),
  rain: () => many(46, i => `<i class="drop" style="left:${(i * 29) % 100}%;animation-delay:-${((i * 0.137) % 0.9).toFixed(2)}s"></i>`),
};
const SKY_MOOD = { sun: 'is-happy', moon: 'is-sleepy', star: 'is-waving', cloud: 'is-open', rain: 'is-happy' };

Scenes.sky = async sc => {
  sc.back.innerHTML = SCENERY.sky();
  let quiz = null;
  sc.hud({ repeat: () => quiz && quiz.repeat() });
  const run = planRun('sky', SKY, 6);
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i));
  await sc.wait(350);
  await meet(sc, 'sky', SKY);
  const bear = sc.add(el('div', 'sky-bear', ANIMAL_ART.bear()));
  if (run.i === 0) await sc.lines(['Look up!', "Let's change the sky!"]);

  for (let first = true; run.i < run.list.length; first = false) {
    const word = run.list[run.i], n = [2, 2, 3, 3, 4, 4][run.i];
    const options = shuffle([word, ...others(SKY, word, n - 1)]);
    const mobile = sc.add(el('div', `mobile n${n}`));
    const nodes = options.map((w, i) => {
      const b = button('charm', `<span class="sway" style="--i:${i}">${wordArt(w)}</span>`, w);
      mobile.append(b);
      b.onclick = () => quiz.attempt(w, b);
      return b;
    });
    const target = nodes[options.indexOf(word)];
    quiz = new Quiz(sc, {
      word, target, wrongLine: w => (w === 'rain' ? "That's rain." : `That's the ${w}.`),
      lines: [`${cap(word)}!`, `Find the ${word}!`],
      again: [`${cap(word)}.`, `Find the ${word}!`],
    });
    const stopHand = first ? showHand(sc, target) : null;
    await quiz.ask();
    if (stopHand) stopHand();

    const show = el('div', `sky-show on-${word}`, SKY_SHOW[word]());
    sc.back.append(show);
    const high = sc.add(el('div', 'high'));
    mobile.classList.add('gone');
    target.style.visibility = 'hidden';
    await fly(sc, wordArt(word), $('.sway', target), high, { ms: 640 });
    high.innerHTML = wordArt(word); mobile.remove();
    bear.classList.add(SKY_MOOD[word]);
    if (word === 'rain') { bear.append(el('span', 'brolly', pic('umbrella'))); Sfx.rain(); } else Sfx.sparkle();
    Confetti.burst(16);
    await sc.lines([`Yes! ${cap(word)}!`, ...SKY_SAYS[word]]);
    await sc.wait(500);
    await yourTurn(sc, word, run.i, high);
    await fly(sc, wordArt(word), high, tray.slot(run.i));
    tray.fill(run.i, word); Sfx.sparkle();
    run.i++; Store.save();
    high.remove();
    await sc.guard(animate(show, [{ opacity: 1 }, { opacity: 0 }], 420));
    show.remove(); bear.classList.remove(SKY_MOOD[word]);
    if ($('.brolly', bear)) $('.brolly', bear).remove();
    await Rest.pausePoint(sc);
  }
  bear.remove();
  await celebrate(sc, 'sky', run.list);
};
