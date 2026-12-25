'use strict';
// Every English sentence the game can say, read out of js/*.js.   node tools/voice-lines.js  prints a JSON list.
// Plain strings are found by themselves. A pattern such as `Where is the ${word}?` needs a row in FILL below;
// a pattern without a row stops the tool, so new game text cannot stay without a recording unnoticed.
// Bear's little theatre also puts two words together ("Red car, please!"). Those are thousands of sentences, and the
// browser reads them:  node tools/voice-lines.js --recorded  leaves them out. tools/voices-gemini.py bakes that list.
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
  kindOf, OBEY, MIX, pairName, HEROES, STORY_PLACES, SURPRISES, TALE_ENDS, FACES })`, box);
const { cap } = G, from = id => G.GROUPS.filter(g => g.from === id).flatMap(g => g.words), called = Object.values(G.CALL), players = Object.keys(G.BAND);
const spoken = [...G.ALL_WORDS, ...G.LETTERS, ...G.DECOR, ...G.FRIENDS];
const each = (list, f) => list.map(f);

const PARTS = new Set(from('hill'));
// Sentences with two free words are marked: they are not recorded, unless another row has the same sentence too.
const pairs = list => list.map(t => `~${t}`);
// The magic machine: every pair it can make. Bear never orders "one ...", but the child can mix it.
const mixes = Object.values(G.MIX).flatMap(m => m.first.flatMap(a => m.second.map(b => [a, b])));
const MIXED = mixes.map(([a, b]) => G.phrase(a, b)), ORDERS = mixes.filter(([a]) => a !== 'one').map(([a, b]) => G.phrase(a, b));
// The story: who, where, what is in the present, and how it ends (alone, or with the friend from the present).
const places = Object.values(G.STORY_PLACES), gifts = kind => G.SURPRISES[kind].words;
const presents = Object.keys(G.SURPRISES).filter(k => k !== 'feeling' && k !== 'sky').flatMap(gifts);
const friends = G.HEROES.flatMap(h => gifts('animal').filter(w => w !== h).map(w => [h, w]));
const ends = act => [...each(G.HEROES, h => G.TALE_ENDS[act]({ hero: h, friend: '', both: `The ${h}` })),
  ...pairs(friends.map(([h, w]) => G.TALE_ENDS[act]({ hero: h, friend: w, both: `The ${h} and the ${w}` })))];
const FILL = {
  '${cap(w)}!': each(spoken, w => `${cap(w)}!`), '${cap(w)}.': each([...G.ALL_WORDS, ...G.LETTERS], w => `${cap(w)}.`),
  '${letter}!': [], '${k}!': [], '${k}.': [], '${cap(word)}!': pairs(each(ORDERS, t => `${cap(t)}!`)), '${cap(word)}.': [], '${cap(id)}!': [], '${cap(a)}!': [], '${cap(a)}.': [],
  '${cap(say)}.': [], '${cap(NUMBERS[n])}!': [], '${cap(NUMBERS[i])}!': [], '${cap(COLORS[k])}!': [],                                  // the words are all inside the first two
  'Yes! ${cap(word)}!': each(G.ALL_WORDS, w => `Yes! ${cap(w)}!`), 'Yes! ${k}!': each(G.LETTERS, k => `Yes! ${k}!`),
  'Say: ${word}!': [...each([...G.ALL_WORDS, ...G.SAY_ALOUD], w => `Say: ${w}!`), ...pairs(each(ORDERS, t => `Say: ${t}!`))],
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
  '${cap(text)}!': each(G.SAY_ALOUD, t => `${cap(t)}!`), '${cap(food)}!': [], '${cap(NUMBERS[k])}!': [], '${cap(NUMBERS[k++])}!': [],
  'Where are the ${text}?': each(G.HERDS, t => `Where are the ${t}?`), '${cap(withArticle(text))}, please!': each(G.DISHES, t => `${cap(G.withArticle(t))}, please!`),
  'Find the ${who} with the ${color} balloon!': each(G.BALLOONS, t => `Find the ${t.split(' ')[1]} with the ${t.split(' ')[0]} balloon!`), 'Yes! The ${who} has a ${color} balloon!': each(G.BALLOONS, t => `Yes! The ${t.split(' ')[1]} has a ${t.split(' ')[0]} balloon!`),
  'The ${who} wants ${dishName(food)}.': each(G.WISHES, ([a, f]) => `The ${a} wants ${G.dishName(f)}.`), '${cap(phrase(n, what))}, please!': each(G.TREATS, ([n, w]) => `${cap(G.phrase(n, w))}, please!`),
  '${cap(a)} and ${b}!': each([...G.COLOR_PAIRS, ...G.NUMBER_PAIRS], ([a, b]) => `${cap(a)} and ${b}!`), 'Two ${a} ones and one ${b} one, please!': each(G.PLANKS, ([a, b]) => `Two ${a} ones and one ${b} one, please!`),
  'The ${a} and the ${b} want to dance!': each(G.DANCERS, ([a, b]) => `The ${a} and the ${b} want to dance!`),
  'Look! ${cap(withArticle(guestName(id)))}!': each(Object.values(G.GUESTS).flatMap(v => [v.name, v.uk].filter(Boolean)), w => `Look! ${cap(G.withArticle(w))}!`), 'Look! ${cap(withArticle(who))}!': each(G.FRIENDS, w => `Look! ${cap(G.withArticle(w))}!`),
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
  'Find the ${word} lantern.': each(G.COLORS, w => `Find the ${w} lantern.`), "That's ${w}.": each([...G.COLORS, ...G.NUMBERS], w => `That's ${w}.`), 'A ${form}!': ['A heart!', 'A star!'],
  'Good night, ${cap(a)}!': each(G.ANIMALS, a => `Good night, ${cap(a)}!`),
  // theatre: the magic machine
  '${pairName(text)}!': pairs(each(MIXED, t => `${G.pairName(t)}!`)), '${cap(text)}, please!': pairs(each(ORDERS, t => `${cap(t)}, please!`)),
  // theatre: tell Bear (the greetings and "Go, ..." are in the story too)
  'Look! I can ${w}!': each(G.ACTIONS, w => `Look! I can ${w}!`), 'I like my ${w}!': each(from('snow'), w => `I like my ${w}!`), "I'm ${w}!": each(from('hugs'), w => `I'm ${w}!`),
  'Hello, ${w}!': each(G.HEROES, w => `Hello, ${w}!`), 'Go, ${w}, go!': each(from('town'), w => `Go, ${w}, go!`),
  '${cap(word)}! Okay!': each(G.ALL_WORDS.filter(w => G.OBEY[G.kindOf(w)]), w => `${cap(w)}! Okay!`),
  // theatre: the story
  'The ${s.hero}!': each(G.HEROES, h => `The ${h}!`), 'The ${s.hero}.': each(G.HEROES, h => `The ${h}.`), 'Where does the ${s.hero} go?': each(G.HEROES, h => `Where does the ${h} go?`),
  'To ${STORY_PLACES[s.place]}!': each(places, p => `To ${p}!`), '${cap(STORY_PLACES[s.place])}.': each(places, p => `${cap(p)}.`),
  'One day, the ${s.hero} goes to ${STORY_PLACES[s.place]}.': pairs(G.HEROES.flatMap(h => places.map(p => `One day, the ${h} goes to ${p}.`))),
  '${cap(thing)}!': each(gifts('sky'), w => `${cap(w)}!`), '${cap(thing)}.': each(gifts('sky'), w => `${cap(w)}.`),
  '${cap(withArticle(thing))}!': each(presents, w => `${cap(G.withArticle(w))}!`), '${cap(withArticle(thing))}.': each(presents, w => `${cap(G.withArticle(w))}.`),
  'The ${s.hero} and the ${w} are friends!': pairs(friends.map(([h, w]) => `The ${h} and the ${w} are friends!`)),
  'The ${s.hero} likes the ${w}!': pairs(G.HEROES.flatMap(h => ['vehicle', 'treat', 'toy'].flatMap(gifts).map(w => `The ${h} likes the ${w}!`))),
  'Oh no! The ${s.hero} is ${w}.': G.HEROES.filter(h => !G.FACES[h].bill).flatMap(h => gifts('feeling').map(w => `Oh no! The ${h} is ${w}.`)),      // a beak has no sad face
  '${cap(act)}!': [],
  "${s.both} dance${s.friend ? '' : 's'} and dance${s.friend ? '' : 's'}!": ends('dance'), "${s.both} jump${s.friend ? '' : 's'} up and down!": ends('jump'),
  "${s.both} run${s.friend ? '' : 's'} home!": ends('run'), "${s.both} eat${s.friend ? '' : 's'} an apple!": ends('eat'), 'Good night, ${s.hero}!': each(G.HEROES, h => `Good night, ${h}!`),
  // map
  '${p.name}!': [], '${goal.name}!': each([...G.ISLANDS, ...G.PARTIES], x => `${x.name}!`), "Letter bubbles! ${goal.letters.join(', ')}!": each(G.STOPS, s => `Letter bubbles! ${s.letters.join(', ')}!`),
  "${p.letters.join('! ')}!": each(G.STOPS, s => `${s.letters.join('! ')}!`),
};

const out = new Set(), live = new Set(), unknown = new Set();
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
    if (FILL[t]) FILL[t].forEach(x => (x[0] === '~' ? live.add(x.slice(1)) : out.add(x))); else unknown.add(`${f}: ${t}`);
  }
}
for (const w of G.ALL_WORDS) { out.add(G.introOf(w)); out.add(G.thatIs(w)); }
for (const k of G.LETTERS) { out.add(G.isFor(k)); out.add(`${k}. ${G.isFor(k)}`); }       // the second one is in the parent area

if (unknown.size) { console.error('No row in FILL for:\n' + [...unknown].join('\n')); process.exit(1); }
if (!process.argv.includes('--recorded')) live.forEach(t => out.add(t));
console.log(JSON.stringify([...out].sort()));
