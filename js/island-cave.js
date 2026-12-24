'use strict';
// Island 4: say the word, open the chest. Any clear voice opens it, and so does the second try.

Scenes.cave = async sc => {
  let run = Store.s.mid.cave;
  if (!run || !Array.isArray(run.list) || run.i >= run.list.length) {
    let list = CAVE_FIRST;
    if (Store.isDone('cave')) {
      // One word from each group the child has met, the least spoken first.
      const groups = GROUPS.filter(g => g.from === 'letters' || ISLANDS.findIndex(x => x.id === g.from) < PARTY || Store.isDone(g.from))
        .map(g => shuffle(g.words.filter(w => SAYABLE[w] && (g.from !== 'letters' || learnedLetters().some(k => ABC[k] === w)))).sort((a, b) => Store.word(a).said - Store.word(b).said));
      list = [];
      for (let k = 0; list.length < 5; k++) {
        const next = shuffle(groups.map(g => g[k]).filter(Boolean)).sort((a, b) => Store.word(a).said - Store.word(b).said);
        list.push(...next.slice(0, 5 - list.length));
      }
    }
    run = Store.s.mid.cave = { list: shuffle(list), i: 0 };
  }
  await openChests(sc, run);
  await celebrate(sc, 'cave', run.list);
};

// `run.list` holds words, phrases ("two cats") or whole sentences ("I see a cat!"); `picture` finds what a sentence is about.
async function openChests(sc, run, { picture = w => w, spoken = async () => {} } = {}) {
  sc.back.innerHTML = SCENERY.cave();
  let word = '', replay = null;
  sc.hud({ repeat: () => replay && replay() });
  const tray = new Tray(sc, run.list.length, run.list.slice(0, run.i).map(picture));
  await sc.wait(350);

  for (let first = true; run.i < run.list.length; first = false) {
    word = run.list[run.i];
    const shown = picture(word), sentence = shown !== word, call = sentence ? word : KIND[word] ? `${cap(word)}.` : `${cap(word)}!`;
    Store.count(shown, 'heard');
    const nook = sc.add(el('div', 'nook'));
    const card = sc.add(button(`echo-card k-${kindOf(shown)}`, wordArt(shown) + spell(shown), word), nook);
    card.classList.toggle('with-word', !!$('.spell', card));
    const chest = sc.add(el('div', 'chest-box', PROPS.chest()), nook);
    const talk = sc.add(button('round talk', `<span class="ring"></span>${ICONS.mic}`, `Say ${word}`), nook);
    const ring = $('.ring', talk);
    animate(card, [{ scale: '.3', opacity: 0 }, { scale: '1', opacity: 1 }], 480);

    if (run.i === 0) await sc.lines(['Welcome to the magic cave!', sentence ? 'Say it with me. Open the box!' : 'Say the word. Open the box!']);

    const model = () => sc.lines([call, () => { Sfx.word(partsOf(shown).pop()); hop(card); }, call], { slow: true });
    let listening = false;
    replay = () => { if (!listening) model(); };
    card.onclick = replay;
    await model();

    // The button starts the microphone; after the first time it starts by itself.
    const pressed = () => new Promise(r => { talk.onclick = () => r(true); });
    let result = { voiced: false, matched: false }, byTap = false;
    for (let attempt = 1; attempt <= 2 && !result.voiced; attempt++) {
      let tapAlong = Mic.state === 'none' || Store.s.settings.mic === 'off';
      if (!tapAlong) {
        talk.classList.add('ready');
        await sc.lines([attempt === 1 ? 'Your turn!' : 'Try again!', sentence ? word : `Say: ${word}!`]);
        if (Mic.state === 'unknown' || (Mic.ios && first && attempt === 1)) {
          const stop = showHand(sc, talk);
          await sc.guard(pressed());
          stop();
        }
        await sc.wait(260);                    // let the speaker fall silent first
        listening = true; talk.classList.add('listening');
        result = await sc.guard(Mic.listen(word, {
          recognise: !!SAYABLE[word], maxMs: sentence ? 6500 : 5200,
          onLevel: v => ring.style.setProperty('--level', v.toFixed(2)),
          cancelled: () => !sc.alive || Pause.n > 0,
        }));
        listening = false; talk.classList.remove('listening', 'ready');
        await sc.guard(Pause.gate());
        if (result.noMic) tapAlong = true;
        else if (!result.voiced && attempt === 1) { Sfx.soft(); await model(); }
      }
      if (tapAlong) { byTap = true; result.voiced = await clapAlong(); break; }
    }

    // No microphone: tap three times and say it together with Bear.
    async function clapAlong() {
      let tapped = false;
      talk.innerHTML = `<span class="ring"></span>${ICONS.clap}`;
      talk.classList.add('ready');
      await sc.lines(['Tap and say it with me!']);
      const stop = first ? showHand(sc, talk) : () => {};
      for (let i = 1; i <= 3; i++) {
        tapped = await sc.guard(Promise.race([pressed(), sleep(7000)])) || tapped;
        stop();
        Sfx.marimba([523, 659, 784][i - 1]); hop(talk);
        animate($('.chest', chest), [0, -3, 3, 0].map(r => ({ rotate: `${r}deg` })), 360, { easing: 'ease-in-out' });
        await sc.say(sentence ? word : `${cap(word)}!`);
      }
      talk.classList.remove('ready');
      return tapped;
    }

    if (result.voiced && !byTap) Store.count(shown, 'said', ...(result.matched ? ['matched'] : []));
    talk.classList.add('gone');
    Sfx.creak(); chest.classList.add('opening');
    await sc.wait(420);
    chest.classList.add('open'); Sfx.cheer(); Confetti.burst(result.matched ? 90 : 50);
    const prize = sc.add(el('div', 'prize', wordArt(shown)), nook);
    animate(prize, [{ translate: '0 60%', scale: '.2', opacity: 0 }, { translate: '0 0', scale: '1', opacity: 1 }], 640);
    await sc.lines(sentence || !KIND[word] ? [call, 'Great job!'] : [result.matched ? `Wow! ${cap(word)}! Perfect!` : `Yes! ${cap(word)}! Great job!`]);
    if (result.voiced) await spoken(prize);
    await fly(sc, wordArt(shown), prize, tray.slot(run.i));
    tray.fill(run.i, shown);
    run.i++; Store.save();
    await sc.guard(animate(nook, [{ opacity: 1 }, { opacity: 0 }], 260));
    nook.remove();
    await Rest.pausePoint(sc);
  }
  Mic.close();
}
