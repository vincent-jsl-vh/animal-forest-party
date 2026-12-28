'use strict';
// What has to be recorded for the game, read out of js/*.js.
//   node tools/voice-lines.js          prints a JSON list of recordings
//   node tools/voice-lines.js --all    prints every sentence the game can say
//   node tools/voice-lines.js --joins  prints the sentences that tools/voice-join.py can make out of others
//   node tools/voice-lines.js --index  writes js/recorded.js, the list of recordings the game can use; run it after recording
// A sentence that was recorded whole stays whole. Any other sentence is recorded clause by clause, and a clause only once:
// "Say: red bus!" needs "Say:" and "Red bus!", and "Red bus!" is there already.
// Statements and orders can also take their last words from another whole sentence: "The cat wants the" + "red bus.".
// Plain strings are found by themselves. A pattern such as `Where is the ${word}?` needs a row in FILL below;
// a pattern without a row stops the tool, so new game text cannot stay without a recording unnoticed.
// Keep to one free word or phrase in a sentence of the game. "The ${hero} likes the ${thing}!" would be hundreds of recordings, "The ${hero} likes it!" is a few.
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', 'js');

// The game's own constants and sentence helpers, loaded without a browser.
const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : any), apply: () => any, construct: () => any, set: () => true });
const box = vm.createContext({ window: any, document: any, location: { protocol: 'http:' }, navigator: { userAgent: '', platform: '' }, localStorage: any, console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, addEventListener() {}, matchMedia: () => any, Image: any, Audio: any });
const order = [...fs.readFileSync(path.join(JS, '..', 'index.html'), 'utf8').matchAll(/src="js\/([\w-]+\.js)"/g)].map(m => m[1]).filter(f => f !== 'main.js');
for (const f of order) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), box, { filename: f });
const G = vm.runInContext(`({ GROUPS, ALL_WORDS, LETTERS, ABC, ANIMALS, COLORS, NUMBERS, ACTIONS, DECOR, ISLANDS, PARTIES, STOPS, CALL, ACTOR, BAND, PLURAL,
  introOf, thatIs, isFor, cap, withArticle, whereIs, thatOne, whatIs, phrase, dishName,
  HERDS, BALLOONS, DISHES, WISHES, COLOR_PAIRS, NUMBER_PAIRS, PLANKS, TREATS, DANCERS, SAY_ALOUD, GUESTS, FRIENDS,
  partsOf, plural, callOf, ING, DOING, BATHS, WASH_BOTH, TOUCH_BOTH, FACE_PAINT, TRAFFIC, TRIPS, BUSY, FIRST_THEN, OUTFIT, LOOKS,
  PHOTO_BOTH, PHOTO_WITH, FOOD_FOR, RECIPES, PLAYTHINGS, TIDY_BOTH, AT_HOME, FAMILY_FUN, IN_THE_SKY, SKY_MIX,
  macWords, rowWords, twinkleWords, wayWords, HARVEST, VEGGIES_FOR, SHOALS, ON_TOP, PANES, BLOCKS, MOODS, TWO_MOODS, IN_THE_DARK, HIDDEN,
  kindOf, MIX, OBEY, HEROES, STORY_PLACES, SURPRISES, TALE_ENDS })`, box);
const { cap } = G, from = id => G.GROUPS.filter(g => g.from === id).flatMap(g => g.words), called = Object.values(G.CALL), players = Object.keys(G.BAND);
const spoken = [...G.ALL_WORDS, ...G.LETTERS, ...G.DECOR, ...G.FRIENDS];
const each = (list, f) => list.map(f);

const PARTS = new Set(from('hill'));
// The little theatre: what the magic machine can make, what can be in the present, and the end of the story for the hero alone and with a friend.
const mixed = Object.values(G.MIX).flatMap(m => m.first.flatMap(a => m.second.map(b => G.phrase(a, b))));
const places = Object.values(G.STORY_PLACES), presents = Object.entries(G.SURPRISES).filter(([kind]) => kind !== 'feeling').flatMap(([, v]) => v.words);
const named = presents.map(w => (G.kindOf(w) === 'sky' ? cap(w) : cap(G.withArticle(w)))), ending = act => [...each(G.HEROES, h => G.TALE_ENDS[act]({ hero: h, friend: '', both: `The ${h}` })), G.TALE_ENDS[act]({ friend: 'friend', both: 'They' })];
const s1 = "${s.friend ? '' : 's'}";
const FILL = {
  '${cap(w)}!': each(spoken, w => `${cap(w)}!`), '${cap(w)}.': each([...G.ALL_WORDS, ...G.LETTERS], w => `${cap(w)}.`),
  '${letter}!': [], '${k}!': [], '${k}.': [], '${cap(word)}!': [], '${cap(word)}.': [], '${cap(id)}!': [], '${cap(a)}!': [], '${cap(a)}.': [],
  '${cap(say)}.': [], '${cap(NUMBERS[n])}!': [], '${cap(NUMBERS[i])}!': [], '${cap(COLORS[k])}!': [],                                  // all inside the first two
  'Yes! ${cap(word)}!': each(G.ALL_WORDS, w => `Yes! ${cap(w)}!`), 'Yes! ${k}!': each(G.LETTERS, k => `Yes! ${k}!`),
  'Say: ${word}!': each([...G.ALL_WORDS, ...G.SAY_ALOUD, ...mixed], w => `Say: ${w}!`),
  'Wow! ${cap(word)}! Perfect!': each(G.ALL_WORDS, w => `Wow! ${cap(w)}! Perfect!`), 'Yes! ${cap(word)}! Great job!': each(G.ALL_WORDS, w => `Yes! ${cap(w)}! Great job!`),
  // islands
  'Where is the ${word}?': each(['meadow', 'garden', 'reef', 'room', 'town', 'zoo'].flatMap(from), w => `Where is the ${w}?`), 'Hello, ${word}!': each(from('meadow'), w => `Hello, ${w}!`),
  'The ${guest} is hungry.': each(G.ANIMALS, a => `The ${a} is hungry.`), '${cap(word)}, please!': each(from('picnic'), w => `${cap(w)}, please!`), 'Yum! ${cap(word)}!': each(from('picnic'), w => `Yum! ${cap(w)}!`),
  'Find the ${word} one.': each(G.COLORS, w => `Find the ${w} one.`), 'Find number ${word}.': each(G.NUMBERS, w => `Find number ${w}.`),
  'Wash the ${word}!': each(from('farm'), w => `Wash the ${w}!`), 'The ${word} is clean!': each(from('farm'), w => `The ${w} is clean!`),
  'Touch my ${word}!': each([...PARTS], w => `Touch my ${w}!`), 'Now touch your ${word}!': each([...PARTS], w => `Now touch your ${w}!`), 'Yes! Your ${word}!': each([...PARTS], w => `Yes! Your ${w}!`),
  'Those are my ${w}.': each([...PARTS].filter(w => G.PLURAL.has(w)), w => `Those are my ${w}.`), "That's my ${w}.": each([...PARTS].filter(w => !G.PLURAL.has(w)), w => `That's my ${w}.`),
  'The ${guest} wants the ${word}.': G.ANIMALS.flatMap(a => from('town').map(w => `The ${a} wants the ${w}.`)), 'Go, ${word}, go!': each(from('town'), w => `Go, ${w}, go!`),
  'Show me ${word}!': each(G.ACTIONS, w => `Show me ${w}!`),
  'Put on the ${word}!': each(from('snow').filter(w => w !== 'bag'), w => `Put on the ${w}!`), 'I like my ${word}!': each(from('snow'), w => `I like my ${w}!`),
  'Yes! ${cap(withArticle(word))}!': each(from('zoo'), w => `Yes! ${cap(G.withArticle(w))}!`),
  'Can I have the ${word}, please?': each(from('kitchen'), w => `Can I have the ${w}, please?`), 'The ${word}, please!': each(from('kitchen'), w => `The ${w}, please!`),
  'Put the ${word} in the box!': each(from('toys'), w => `Put the ${w} in the box!`),
  'Where is ${who}?': each(called, w => `Where is ${w}?`), 'Hello, ${who}!': each(called, w => `Hello, ${w}!`), "That's ${CALL[w]}.": each(called, w => `That's ${w}.`),
  'Find the ${word}!': each([...from('sky'), ...from('room'), ...Object.values(G.ABC).filter(w => !G.ACTIONS.includes(w))], w => `Find the ${w}!`), "That's the ${w}.": each(from('sky'), w => `That's the ${w}.`),
  'What a nice ${word}!': each(from('garden'), w => `What a nice ${w}!`),
  'Put the ${word} on the castle!': each(from('castle'), w => `Put the ${w} on the castle!`), 'A ${word} window!': each(from('castle'), w => `A ${w} window!`),
  'Who is ${word}?': each(from('hugs'), w => `Who is ${w}?`), 'I see the ${word}!': each(from('room'), w => `I see the ${w}!`),
  // islands that grow
  '${cap(text)}!': each([...G.SAY_ALOUD, ...mixed], t => `${cap(t)}!`), '${cap(food)}!': [], '${cap(NUMBERS[k])}!': [], '${cap(NUMBERS[k++])}!': [],
  'Where are the ${text}?': each([...G.HERDS, ...G.SHOALS], t => `Where are the ${t}?`), '${cap(withArticle(text))}, please!': each(G.DISHES, t => `${cap(G.withArticle(t))}, please!`),
  'Find the ${who} with the ${color} balloon!': each(G.BALLOONS, t => `Find the ${t.split(' ')[1]} with the ${t.split(' ')[0]} balloon!`), 'Yes! The ${who} has a ${color} balloon!': each(G.BALLOONS, t => `Yes! The ${t.split(' ')[1]} has a ${t.split(' ')[0]} balloon!`),
  'The ${who} wants ${dishName(food)}.': each(G.WISHES, ([a, f]) => `The ${a} wants ${G.dishName(f)}.`), '${cap(phrase(n, what))}, please!': each(G.TREATS, ([n, w]) => `${cap(G.phrase(n, w))}, please!`),
  '${cap(a)} and ${b}!': each([...G.COLOR_PAIRS, ...G.NUMBER_PAIRS], ([a, b]) => `${cap(a)} and ${b}!`), 'Two ${a} ones and one ${b} one, please!': each(G.PLANKS, ([a, b]) => `Two ${a} ones and one ${b} one, please!`),
  'The ${a} and the ${b} want to dance!': each(G.DANCERS, ([a, b]) => `The ${a} and the ${b} want to dance!`),
  'Look! ${cap(withArticle(guestName(id)))}!': each(Object.values(G.GUESTS).flatMap(v => [v.name, v.uk].filter(Boolean)), w => `Look! ${cap(G.withArticle(w))}!`), 'Look! ${cap(withArticle(who))}!': each(G.FRIENDS, w => `Look! ${cap(G.withArticle(w))}!`),
  // the star games of the later maps
  'Yes! ${cap(partsOf(word).pop())}!': [], '${cap(ride)}!': [], '${cap(b)}!': each(G.BLOCKS, x => `${cap(x[1])}!`), '${cap(x)}!': each(G.BLOCKS, x => `${cap(x[0])}!`), '${cap(thing)}!': each(G.PHOTO_WITH, x => `${cap(x[1])}!`),
  'Wash ${text}!': each(G.BATHS, t => `Wash ${t}!`), 'Wash the ${a} and the ${b}!': each(G.WASH_BOTH, ([a, b]) => `Wash the ${a} and the ${b}!`), 'The ${a} is clean!': [], 'The ${b} is clean!': [],
  'Touch my ${a} and my ${b}!': each(G.TOUCH_BOTH, ([a, b]) => `Touch my ${a} and my ${b}!`), 'Now touch your ${w}!': [], 'Paint my ${part} ${color}!': each(G.FACE_PAINT, t => `Paint my ${t.split(' ')[1]} ${t.split(' ')[0]}!`),
  'Where is the ${text}?': each([...G.TRAFFIC, ...G.MOODS], t => `Where is the ${t}?`), 'The ${who} wants the ${ride}.': each(G.TRIPS, ([a, t]) => `The ${a} wants the ${t}.`), 'The ${who} wants the ${food}.': each(G.VEGGIES_FOR, ([a, t]) => `The ${a} wants the ${t}.`),
  'Find the ${text}!': each([...G.BUSY, ...G.HARVEST, ...G.IN_THE_DARK], t => `Find the ${t}!`), 'First ${a}, then ${b}!': each(G.FIRST_THEN, ([a, b]) => `First ${a}, then ${b}!`), 'First the ${a}, then the ${b}!': each(G.RECIPES, ([a, b]) => `First the ${a}, then the ${b}!`),
  'Give me the ${text}!': each(G.OUTFIT.filter(t => t.endsWith('bag')), t => `Give me the ${t}!`), 'Put on the ${text}!': each(G.OUTFIT.filter(t => !t.endsWith('bag')), t => `Put on the ${t}!`), 'Who has the ${a} and the ${b}?': each(G.LOOKS, ([a, b]) => `Who has the ${a} and the ${b}?`),
  'Take a photo of the ${a} and the ${b}!': each(G.PHOTO_BOTH, ([a, b]) => `Take a photo of the ${a} and the ${b}!`), 'Take a photo of the ${who} with the ${thing}!': each(G.PHOTO_WITH, ([a, t]) => `Take a photo of the ${a} with the ${t}!`),
  '${cap(withArticle(food))} for the ${who}, please!': each(G.FOOD_FOR, ([f, a]) => `${cap(G.withArticle(f))} for the ${a}, please!`), 'Put the ${text} in the box!': each(G.PLAYTHINGS, t => `Put the ${t} in the box!`), 'Put the ${a} and the ${b} in the box!': each(G.TIDY_BOTH, ([a, b]) => `Put the ${a} and the ${b} in the box!`),
  'Where are ${CALL[a]} and ${CALL[b]}?': each(G.AT_HOME, ([a, b]) => `Where are ${G.CALL[a]} and ${G.CALL[b]}?`), 'Hello, ${CALL[w]}!': [], 'Hello, ${CALL[who]}!': [], '${callOf(who)} is ${ING[does]}!': each(G.FAMILY_FUN, ([a, w]) => `${G.callOf(a)} is ${G.ING[w]}!`),
  'Put ${text} in the sky!': each(G.IN_THE_SKY, t => `Put ${t} in the sky!`), 'Two ${plural(a)} and one ${b}, please!': each(G.SKY_MIX, ([a, b]) => `Two ${G.plural(a)} and one ${b}, please!`),
  'Find the ${a} on the ${b}!': each(G.ON_TOP, ([a, b]) => `Find the ${a} on the ${b}!`), 'Put the ${text} on the castle!': each(G.PANES, t => `Put the ${t} on the castle!`), 'A ${w} window!': [], 'Put the ${a} on the ${b}!': each(G.BLOCKS, ([a, b]) => `Put the ${a} on the ${b}!`),
  'The ${a} is ${f}, and the ${b} is ${g}.': each(G.TWO_MOODS, ([x, y]) => `The ${x.split(' ')[1]} is ${x.split(' ')[0]}, and the ${y.split(' ')[1]} is ${y.split(' ')[0]}.`),
  'Find the ${a} ${where} the ${b}!': each(G.HIDDEN, ([a, p, b]) => `Find the ${a} ${p} the ${b}!`), 'I see the ${a}!': each(G.HIDDEN, x => `I see the ${x[0]}!`),
  '${cap(last)}!': [],
  // little theatre
  'Look! I can ${w}!': each(G.ACTIONS, w => `Look! I can ${w}!`), 'I like my ${w}!': [], "I'm ${w}!": each(from('hugs'), w => `I'm ${w}!`), 'Hello, ${w}!': each(G.HEROES, w => `Hello, ${w}!`), 'Go, ${w}, go!': [],
  '${cap(word)}! Okay!': each(G.ALL_WORDS.filter(w => G.OBEY[G.kindOf(w)]), w => `${cap(w)}! Okay!`),
  'The ${s.hero}!': each(G.HEROES, h => `The ${h}!`), 'The ${s.hero}.': each(G.HEROES, h => `The ${h}.`), 'Good night, ${s.hero}!': each(G.HEROES, h => `Good night, ${h}!`), 'Where does the ${s.hero} go?': each(G.HEROES, h => `Where does the ${h} go?`),
  'To ${STORY_PLACES[s.place]}!': each(places, p => `To ${p}!`), '${cap(STORY_PLACES[s.place])}.': each(places, p => `${cap(p)}.`), 'Oh no! The ${s.hero} is ${w}.': G.HEROES.flatMap(h => ['sad', 'scared'].map(w => `Oh no! The ${h} is ${w}.`)),
  '${cap(withArticle(thing))}!': each(named, t => `${t}!`), '${cap(withArticle(thing))}.': each(named, t => `${t}.`), '${cap(thing)}.': [], '${cap(act)}!': [],
  ['${s.both} dance' + s1 + ' and dance' + s1 + '!']: ending('dance'), ['${s.both} jump' + s1 + ' up and down!']: ending('jump'), ['${s.both} run' + s1 + ' home!']: ending('run'), ['${s.both} eat' + s1 + ' an apple!']: ending('eat'),
  '${cap(text)}! Please!': each(mixed, t => `${cap(t)}! Please!`), 'The ${s.hero} likes it!': each(G.HEROES, h => `The ${h} likes it!`),
  'One day, the ${s.hero} goes on a trip. To ${STORY_PLACES[s.place]}!': G.HEROES.flatMap(h => places.map(p => `One day, the ${h} goes on a trip. To ${p}!`)),
  // the shows of the later theatres: nothing but words and sentences from the rows above
  'Hello, ${m.who}!': [], '${cap(said)}!': [], 'The ${p.who}!': [], "I'm ${p.mood}!": [], '${cap(p.act)}!': [], 'Look! I can ${p.act}!': [],
  'Who is ${run.list[a].mood}?': [], 'Who can ${run.list[b].act}?': [], 'Yes! ${cap(p[key])}!': [],
  // letters
  "Let's draw ${k}!": each(G.LETTERS, k => `Let's draw ${k}!`), '${k}! Good job!': each(G.LETTERS, k => `${k}! Good job!`), 'Pop the ${k}!': each(G.LETTERS, k => `Pop the ${k}!`),
  '${k}. ${cap(word)}!': each(G.LETTERS, k => `${k}. ${cap(G.ABC[k])}!`), "That's ${x}.": each(G.LETTERS, k => `That's ${k}.`),
  'Who can ${word}?': each(G.ACTIONS, w => `Who can ${w}?`),
  // postman: three helpers that choose their sentence by the kind of word
  'What can ${cap(ACTOR[w])} do?': each(G.ALL_WORDS, G.whatIs), 'Where ${PLURAL.has(w) ? \'are\' : \'is\'} the ${w}?': each(G.ALL_WORDS, G.whereIs), '${cap(ACTOR[w])} can ${w}.': each(G.ALL_WORDS, G.thatOne),
  'Find ${w}!': [], 'Who can ${w}?': [], 'Where is ${CALL[w]}?': [], 'Who is ${w}?': [],
  // parties
  '${cap(a)} plays the bells!': each(players.filter(a => G.BAND[a] === 'bells'), a => `${cap(a)} plays the bells!`),
  '${cap(a)} plays the ${BAND[a]}!': each(players.filter(a => G.BAND[a] !== 'bells'), a => `${cap(a)} plays the ${G.BAND[a]}!`),
  "${cap(BAND[a] === 'bells' ? 'bells' : `the ${BAND[a]}`)}!": each(players, a => (G.BAND[a] === 'bells' ? 'Bells!' : `The ${G.BAND[a]}!`)),
  '${cap(w)}! A ${w} balloon.': each(G.COLORS, w => `${cap(w)}! A ${w} balloon.`),
  'Where is the ${a}?': each(players, a => `Where is the ${a}?`),
  'Find the ${word} lantern.': each(G.COLORS, w => `Find the ${w} lantern.`), "That's ${w}.": each(G.COLORS, w => `That's ${w}.`), 'A ${form}!': ['A heart!', 'A star!'],
  'Good night, ${cap(a)}!': each(G.ANIMALS, a => `Good night, ${cap(a)}!`),
  // map
  '${p.name}!': [], '${goal.name}!': each([...G.ISLANDS, ...G.PARTIES], x => `${x.name}!`), "Letter bubbles! ${goal.letters.join(', ')}!": each(G.STOPS, s => `Letter bubbles! ${s.letters.join(', ')}!`),
  "${p.letters.join('! ')}!": each(G.STOPS, s => `${s.letters.join('! ')}!`),
};

const out = new Set(), unknown = new Set();
const source = f => fs.readFileSync(path.join(JS, f), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
for (const f of order) {
  if (/^(letters|store|mic|art|audio)\.js$/.test(f)) continue;
  const s = source(f);
  for (const m of s.matchAll(/'((?:[^'\\\n]|\\.)+[.!?])'|"((?:[^"\\\n]|\\.)+[.!?])"/g)) {
    const t = (m[1] || m[2]).replace(/\\'/g, "'");
    if (/^[A-Z][a-zA-Z',.!? -]*$/.test(t)) out.add(t);
  }
  if (f === 'data.js') continue;                                  // its helpers are called below
  for (const m of s.matchAll(/`((?:[^`\\\n$]|\$\{(?:[^{}`]|`[^`]*`)*\})*[.!?])`/g)) {
    const t = m[1];
    if (!t.includes('${') || /[<>=:;/#]|--|px/.test(t.replace(/\$\{(?:[^{}`]|`[^`]*`)*\}/g, '').replace('Say:', 'Say'))) continue;
    if (FILL[t]) FILL[t].forEach(x => out.add(x)); else unknown.add(`${f}: ${t}`);
  }
}
for (const w of G.ALL_WORDS) { out.add(G.introOf(w)); out.add(G.thatIs(w)); }
for (const k of G.LETTERS) { out.add(G.isFor(k)); out.add(`${k}. ${G.isFor(k)}`); }       // the second one is in the parent area

for (const t of [G.macWords, G.rowWords, G.twinkleWords, G.wayWords].flatMap(f => f())) out.add(t);                                                    // the words of the songs, line by line

if (unknown.size) { console.error('No row in FILL for:\n' + [...unknown].join('\n')); process.exit(1); }
const { slug, clauses } = vm.runInContext('({ slug: t => Voice.slug(t), clauses: t => Voice.clauses(t) })', box), VOICE = path.join(JS, '..', 'voice');
const files = Object.fromEntries(['us', 'uk'].map(a => [a, fs.readdirSync(path.join(VOICE, a)).filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4)).sort()]));
if (process.argv[2] === '--index') {
  const uk = new Set(files.uk), us = new Set(files.us), both = files.us.filter(s => uk.has(s)), only = (a, other) => files[a].filter(s => !other.has(s));
  const text = `'use strict';\n// Made by node tools/voice-lines.js --index: the recordings in voice/us and voice/uk.\nconst RECORDED = (() => {
  const both = '${both.join(' ')}', us = '${only('us', uk).join(' ')}', uk = '${only('uk', us).join(' ')}';
  return { us: new Set(\`\${both} \${us}\`.split(' ')), uk: new Set(\`\${both} \${uk}\`.split(' ')) };\n})();\n`;
  fs.writeFileSync(path.join(JS, 'recorded.js'), text);
  console.log(`js/recorded.js: us ${files.us.length}, uk ${files.uk.length}`);
} else if (process.argv[2] === '--all') console.log(JSON.stringify([...out].sort()));
else {
  const STATE = path.join(__dirname, 'voice-joined.json'), state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { joined: [], whole: [] };
  const joined = new Set(state.joined), whole = new Set(state.whole), there = new Set([...files.us, ...files.uk]);
  const list = [...new Set([...out].flatMap(t => (there.has(slug(t)) ? [t] : clauses(t))))].sort(), recorded = t => there.has(slug(t)) && !joined.has(t);
  // Opening and last words. An opening sounds different before a vowel ("the apple"), and "!" is said in another way than ".".
  const WORDS = new Set([...spoken, ...G.SAY_ALOUD].map(w => w.toLowerCase())), ask = t => t.endsWith('?');
  const parts = t => {
    const w = t.toLowerCase().replace(/[.!?]$/, '').split(' ');
    if (/[.!?:] /.test(t)) return null;
    for (let k = 2; k < w.length; k++) {
      const end = w.slice(k).join(' ');
      if (WORDS.has(end)) return { end, open: `${w.slice(0, k).join(' ')} ${/^[aeiou]/.test(end) ? 'V' : 'C'}`, tail: end + (t.endsWith('!') ? '!' : '.') };
    }
    return null;
  };
  const P = new Map(list.map(t => [t, parts(t)]).filter(x => x[1]));
  // Record as few as possible: again and again the sentence whose opening and last words help the most others.
  const opens = new Set(), tails = new Set(), add = t => { const p = P.get(t); if (p) { if (!ask(t)) opens.add(p.open); tails.add(p.tail); } };
  const must = t => recorded(t) || ask(t) || whole.has(t) || !P.has(t);
  list.filter(must).forEach(add);
  let left = list.filter(t => !must(t)); const made = new Set();
  for (;;) {
    left = left.filter(t => { const p = P.get(t), can = opens.has(p.open) && tails.has(p.tail); if (can) made.add(t); return !can; });
    if (!left.length) break;
    const helps = t => { const p = P.get(t); return left.filter(u => u !== t && (opens.has(P.get(u).open) || P.get(u).open === p.open) && (tails.has(P.get(u).tail) || P.get(u).tail === p.tail)).length; };
    const best = left.map(t => [helps(t), t]).sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1))[0][1];
    add(best); left.splice(left.indexOf(best), 1);
  }
  if (/^--joins/.test(process.argv[2] || '')) {
    // --joins-test: the same for sentences that are recorded, to compare the result with the real recording
    const from = list.filter(t => P.has(t) && !made.has(t)), rows = process.argv[2] === '--joins' ? [...made].filter(t => !there.has(slug(t))) : from.filter(t => recorded(t) && !ask(t));
    console.log(JSON.stringify(rows.map(text => { const p = P.get(text); return { text, end: p.end, opens: from.filter(t => !ask(t) && P.get(t).open === p.open).map(t => [t, P.get(t).end]), ends: from.filter(t => P.get(t).tail === p.tail) }; })));
  } else console.log(JSON.stringify(list.filter(t => !made.has(t))));
}
