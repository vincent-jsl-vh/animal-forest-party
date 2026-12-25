'use strict';
// Vocabulary and island definitions. Everything the child hears or taps comes from here.

const ANIMALS = ['bear', 'cat', 'dog', 'rabbit', 'duck'];
const FRUITS = ['apple', 'banana', 'orange', 'grape', 'strawberry'];
const COLORS = ['red', 'blue', 'yellow', 'green', 'purple'];
const NUMBERS = ['one', 'two', 'three', 'four', 'five'];
const FARM = ['pig', 'cow', 'sheep', 'horse', 'hen'];
const BODY = ['eyes', 'ears', 'nose', 'mouth', 'hands'];
const VEHICLES = ['car', 'bus', 'train', 'boat', 'plane'];
const ACTIONS = ['jump', 'run', 'dance', 'sleep', 'eat'];
const CLOTHES = ['hat', 'coat', 'scarf', 'shoes', 'bag'];
const ZOO = ['lion', 'monkey', 'elephant', 'panda', 'zebra'];
const FOOD = ['egg', 'milk', 'bread', 'cake', 'ice cream'];
const TOYS = ['ball', 'doll', 'robot', 'kite', 'yo-yo'];
const FAMILY = ['mom', 'dad', 'baby', 'grandma', 'grandpa'];
const SKY = ['sun', 'moon', 'star', 'cloud', 'rain'];
const VEGGIES = ['carrot', 'tomato', 'corn', 'potato', 'pumpkin'];
const SEA = ['whale', 'turtle', 'crab', 'octopus', 'dolphin'];
const SHAPES = ['circle', 'square', 'triangle', 'heart', 'diamond'];
const FEELINGS = ['happy', 'sad', 'angry', 'sleepy', 'scared'];
const BEDROOM = ['bed', 'chair', 'table', 'cup', 'book'];
// The alphabet: every letter has one word. Six of these words appear only here.
const ABC = {
  A: 'apple', B: 'bear', C: 'cat', D: 'dog', E: 'egg', F: 'fish', G: 'grape', H: 'hat', I: 'ice cream', J: 'jump', K: 'kite', L: 'lion', M: 'moon',
  N: 'nose', O: 'orange', P: 'pig', Q: 'queen', R: 'rabbit', S: 'sun', T: 'train', U: 'umbrella', V: 'van', W: 'watermelon', X: 'box', Y: 'yo-yo', Z: 'zebra',
};
const LETTERS = Object.keys(ABC);
const THINGS = ['fish', 'queen', 'umbrella', 'van', 'watermelon', 'box'];
// `from` is the island that teaches the group.
const GROUPS = [
  { kind: 'animal', zh: '动物', words: ANIMALS, from: 'meadow' },
  { kind: 'fruit', zh: '水果', words: FRUITS, from: 'picnic' },
  { kind: 'color', zh: '颜色', words: COLORS, from: 'bridge' },
  { kind: 'number', zh: '数字', words: NUMBERS, from: 'bridge' },
  { kind: 'animal', zh: '农场动物', words: FARM, from: 'farm' },
  { kind: 'body', zh: '身体', words: BODY, from: 'hill' },
  { kind: 'vehicle', zh: '交通工具', words: VEHICLES, from: 'town' },
  { kind: 'action', zh: '动作', words: ACTIONS, from: 'beach' },
  { kind: 'clothes', zh: '穿戴', words: CLOTHES, from: 'snow' },
  { kind: 'animal', zh: '动物园', words: ZOO, from: 'zoo' },
  { kind: 'food', zh: '好吃的', words: FOOD, from: 'kitchen' },
  { kind: 'toy', zh: '玩具', words: TOYS, from: 'toys' },
  { kind: 'family', zh: '家人', words: FAMILY, from: 'home' },
  { kind: 'sky', zh: '天空和天气', words: SKY, from: 'sky' },
  { kind: 'veggie', zh: '蔬菜', words: VEGGIES, from: 'garden' },
  { kind: 'sea', zh: '海洋动物', words: SEA, from: 'reef' },
  { kind: 'shape', zh: '图形', words: SHAPES, from: 'castle' },
  { kind: 'feeling', zh: '心情', words: FEELINGS, from: 'hugs' },
  { kind: 'house', zh: '家里的东西', words: BEDROOM, from: 'room' },
  { kind: 'thing', zh: '字母朋友', words: THINGS, from: 'letters' },
];
const ALL_WORDS = GROUPS.flatMap(g => g.words);
const KIND = Object.fromEntries(GROUPS.flatMap(g => g.words.map(w => [w, g.kind])));
// Little words that stand before another word: "big carrot", "dancing duck".
const SIZES = ['big', 'small'];
const DOING = { jumping: 'jump', running: 'run', dancing: 'dance', sleeping: 'sleep', eating: 'eat' };
const kindOf = w => KIND[w] || (ABC[w] ? 'letter' : SIZES.includes(w) ? 'size' : DOING[w] ? 'doing' : FRIENDS.includes(w) ? 'friend' : 'decor');
const PLURAL = new Set(['eyes', 'ears', 'hands', 'shoes']);
const numberValue = w => NUMBERS.indexOf(w) + 1;
const MASS = new Set(['milk', 'bread', 'ice cream', 'rain', 'corn']);      // no "a" in front
// Two words together: "red car", "two cats", "happy dog". The picture of a phrase is made in art.js.
const plural = w => (w === 'sheep' ? w : /y$/.test(w) && !/[aeo]y$/.test(w) ? `${w.slice(0, -1)}ies` : /(s|x|to)$/.test(w) ? `${w}es` : `${w}s`);
const SINGLE = Object.fromEntries(ALL_WORDS.map(w => [plural(w), w]));
const phrase = (a, b) => `${a} ${numberValue(a) > 1 ? plural(b) : b}`;
// The words in a phrase; a single word ("ice cream" too) stays as it is.
const partsOf = text => {
  const i = text.indexOf(' '), rest = text.slice(i + 1);
  return i < 0 || KIND[text] ? [text] : [text.slice(0, i), KIND[rest] ? rest : SINGLE[rest] || rest];
};
const withArticle = w => (MASS.has(w) ? '' : /^(?!uni)[aeiou]/.test(w) ? 'an ' : 'a ') + w;

const ISLANDS = [
  { id: 'meadow', name: 'Animal Meadow', zh: '躲猫猫草地' },
  { id: 'picnic', name: 'Fruit Picnic', zh: '水果野餐河' },
  { id: 'bridge', name: 'Rainbow Bridge', zh: '彩虹搭桥谷' },
  { id: 'cave', name: 'Magic Voice Cave', zh: '魔法树洞宝箱' },
  { id: 'party', name: 'Forest Party House', zh: '森林派对树屋' },
  // second map, reached by boat after the first party
  { id: 'farm', name: 'Happy Farm', zh: '开心农场' },
  { id: 'hill', name: 'Giggle Hill', zh: '咯咯笑山坡' },
  { id: 'town', name: 'Go-Go Town', zh: '嘀嘀小镇' },
  { id: 'beach', name: 'Jump and Dance Beach', zh: '蹦蹦跳沙滩' },
  { id: 'snow', name: 'Snowy Hill', zh: '雪花小山' },
  // third map, reached by hot-air balloon
  { id: 'zoo', name: 'Sunny Zoo', zh: '阳光动物园' },
  { id: 'kitchen', name: 'Yummy Kitchen', zh: '香香厨房' },
  { id: 'toys', name: 'Toy Room', zh: '玩具小屋' },
  { id: 'home', name: 'Cozy Home', zh: '温暖小家' },
  { id: 'sky', name: 'Magic Sky', zh: '魔法天空' },
  // fourth map, reached by train
  { id: 'garden', name: 'Veggie Garden', zh: '拔萝卜菜园' },
  { id: 'reef', name: 'Under the Sea', zh: '海底世界' },
  { id: 'castle', name: 'Shape Castle', zh: '图形城堡' },
  { id: 'hugs', name: 'Hug House', zh: '抱抱小屋' },
  { id: 'room', name: 'Good Night House', zh: '晚安小屋' },
];

// Every map ends with a party. The first one is the treehouse; the later ones open with the last island of their map.
const PARTIES = [
  { id: 'birthday', name: 'Beach Birthday Party', zh: '沙滩生日派对', page: 1 },
  { id: 'concert', name: 'Cloud Concert', zh: '云朵音乐会', page: 2 },
  { id: 'pajama', name: 'Starry Pajama Party', zh: '星空睡衣派对', page: 3 },
];

const PAGE = 5;                                  // islands on one map
const PARTY = ISLANDS.findIndex(x => x.id === 'party');
// Islands with games for a second and a third star, and the days of rest after the first and after the second star.
const GROWS = ISLANDS.map(x => x.id);
const GROW_DAYS = { 1: 2, 2: 4 };
// Who comes because the child speaks in a star game: one small visitor each time, and after FRIEND_AT times
// a new friend, who stays on the island and becomes a sticker for the parties. `uk` is the British name.
const FRIEND_AT = 5;
const GUESTS = {
  meadow: { name: 'butterfly', art: ['butterfly-blue', 'butterfly-coral', 'butterfly-gold'], friend: 'hedgehog', zh: ['蝴蝶', '小刺猬'] },
  picnic: { name: 'ladybug', uk: 'ladybird', art: ['visitor-ladybug'], friend: 'squirrel', zh: ['瓢虫', '小松鼠'] },
  bridge: { name: 'bird', art: ['visitor-bird-blue', 'visitor-bird-coral', 'visitor-bird-gold'], friend: 'frog', zh: ['小鸟', '小青蛙'] },
  cave: { name: 'firefly', art: ['visitor-firefly'], friend: 'owl', zh: ['萤火虫', '猫头鹰'] },
  party: { name: 'little star', art: ['visitor-twinkle'], friend: 'mouse', zh: ['小星星', '小老鼠'] },
  farm: { name: 'chick', art: ['visitor-chick'], friend: 'goat', zh: ['小鸡', '小山羊'] },
  hill: { name: 'bee', art: ['visitor-bee'], friend: 'fox', zh: ['小蜜蜂', '小狐狸'] },
  town: { name: 'balloon', art: ['visitor-balloon-red', 'visitor-balloon-blue', 'visitor-balloon-gold'], friend: 'raccoon', zh: ['气球', '小浣熊'] },
  beach: { name: 'seagull', art: ['visitor-seagull'], friend: 'seal', zh: ['海鸥', '小海豹'] },
  snow: { name: 'snowflake', art: ['visitor-snowflake'], friend: 'penguin', zh: ['雪花', '小企鹅'] },
  zoo: { name: 'parrot', art: ['visitor-parrot'], friend: 'giraffe', zh: ['鹦鹉', '长颈鹿'] },
  kitchen: { name: 'cupcake', art: ['visitor-cupcake'], friend: 'hamster', zh: ['杯子蛋糕', '小仓鼠'] },
  toys: { name: 'bubble', art: ['visitor-bubble'], friend: 'dinosaur', zh: ['泡泡', '小恐龙'] },
  home: { name: 'paper plane', art: ['visitor-paperplane'], friend: 'kangaroo', zh: ['纸飞机', '袋鼠'] },
  sky: { name: 'little cloud', art: ['visitor-cloud'], friend: 'unicorn', zh: ['小云朵', '独角兽'] },
  garden: { name: 'dragonfly', art: ['visitor-dragonfly'], friend: 'snail', zh: ['蜻蜓', '小蜗牛'] },
  reef: { name: 'little fish', art: ['visitor-fish-coral', 'visitor-fish-gold'], friend: 'seahorse', zh: ['小鱼', '小海马'] },
  castle: { name: 'dove', art: ['visitor-dove'], friend: 'dragon', zh: ['白鸽', '小飞龙'] },
  hugs: { name: 'little heart', art: ['visitor-heart'], friend: 'koala', zh: ['小爱心', '考拉'] },
  room: { name: 'little moon', art: ['visitor-moon'], friend: 'sloth', zh: ['小月亮', '树懒'] },
};
const FRIENDS = GROWS.map(id => GUESTS[id].friend);
ISLANDS.forEach((x, i) => { x.i = i; x.page = Math.floor(i / PAGE); });
// Letter stops lie on the paths, four on each of the first three maps. `after` is the island before the stop.
const STOPS = ['AB', 'CD', 'EF', 'GH', 'IJ', 'KL', 'MN', 'OP', 'QR', 'ST', 'UVW', 'XYZ'].map((s, k) => {
  const page = Math.floor(k / 4), after = page * PAGE + k % 4;
  return { id: `abc-${s.toLowerCase()}`, letters: [...s], name: `Letters ${[...s].join(', ')}`, zh: `字母 ${[...s].join(' ')}`, page, after, spot: k % 4 };
});
PARTIES.forEach(p => { p.party = true; p.after = p.page * PAGE + PAGE - 1; });
const ROUTE = ISLANDS.flatMap(x => [x, ...STOPS.concat(PARTIES).filter(s => s.after === x.i)]);
const partyOf = page => PARTIES.find(p => p.page === page) || ISLANDS[PARTY];
const learnedLetters = () => STOPS.filter(s => Store.s.settings.unlockAll || Store.isDone(s.id)).flatMap(s => s.letters);

// Words that are easy to say out loud, with what a recogniser tends to hear from a small child.
const SAYABLE = {
  cat: ['cat', 'cats', 'kat', 'cut', 'cap', 'cad', 'hat'],
  dog: ['dog', 'dogs', 'doc', 'dot', 'dock', 'dug'],
  duck: ['duck', 'ducks', 'dock', 'duct', 'doc', 'dark', 'tuck'],
  bear: ['bear', 'bears', 'bare', 'beer', 'pear', 'air', 'bell'],
  apple: ['apple', 'apples', 'app', 'able', 'april', 'ample'],
  banana: ['banana', 'bananas', 'nana', 'panama'],
  red: ['red', 'read', 'bread', 'rad', 'wed', 'led', 'head'],
  blue: ['blue', 'blew', 'boo', 'glue', 'blues'],
  green: ['green', 'greens', 'grin', 'queen', 'clean'],
  one: ['one', 'won', '1', 'want', 'wan', 'when', 'on'],
  two: ['two', 'to', 'too', '2', 'do', 'tool'],
  five: ['five', '5', 'fife', 'hive', 'fine', 'high five'],
  pig: ['pig', 'pigs', 'big', 'pick', 'peg', 'bic'],
  cow: ['cow', 'cows', 'cao', 'call', 'how', 'kow'],
  sheep: ['sheep', 'ship', 'cheap', 'chip', 'jeep'],
  hen: ['hen', 'hens', 'then', 'pen', 'hand', 'ten', 'han'],
  eyes: ['eyes', 'eye', 'ice', 'i', 'ies'],
  ears: ['ears', 'ear', 'years', 'here', 'is'],
  nose: ['nose', 'knows', 'no', 'notes', 'noise'],
  mouth: ['mouth', 'mouse', 'mouths', 'math', 'mao'],
  hands: ['hands', 'hand', 'hens', 'and', 'ends'],
  car: ['car', 'cars', 'car car', 'kar', 'call', 'card', 'ca'],
  bus: ['bus', 'buses', 'boss', 'bath', 'but', 'bass'],
  train: ['train', 'trains', 'chain', 'rain', 'try', 'twain'],
  boat: ['boat', 'boats', 'both', 'bow', 'bolt', 'vote'],
  plane: ['plane', 'plain', 'planes', 'play', 'plan', 'pain'],
  jump: ['jump', 'jumps', 'jam', 'john', 'junk', 'dump'],
  run: ['run', 'ran', 'one', 'wrong', 'rum', 'runs'],
  dance: ['dance', 'dense', 'then', 'dancing', 'stance'],
  sleep: ['sleep', 'slip', 'sheep', 'asleep', 'sleeping', 'leap'],
  eat: ['eat', 'it', 'eating', 'meat', 'heat', 'e'],
  hat: ['hat', 'hats', 'had', 'head', 'hot', 'at', 'heart'],
  coat: ['coat', 'coats', 'code', 'cold', 'goat', 'court'],
  shoes: ['shoes', 'shoe', 'choose', 'juice', 'shoot', 'she'],
  bag: ['bag', 'bags', 'back', 'beg', 'big', 'bad'],
  lion: ['lion', 'lions', 'line', 'lying', 'lian', 'iron'],
  monkey: ['monkey', 'monkeys', 'mommy', 'money', 'monk', 'manky'],
  panda: ['panda', 'pandas', 'ponder', 'banda', 'pan', 'fonda'],
  zebra: ['zebra', 'zebras', 'zeebra', 'libra', 'deborah'],
  egg: ['egg', 'eggs', 'ag', 'add', 'x', 'a', 'eight'],
  milk: ['milk', 'nick', 'mill', 'meal', 'mil'],
  bread: ['bread', 'red', 'bred', 'read', 'brad', 'bride'],
  cake: ['cake', 'cakes', 'kick', 'take', 'k', 'kate', 'cape'],
  ball: ['ball', 'balls', 'bow', 'boy', 'bowl', 'bore', 'four'],
  doll: ['doll', 'dolls', 'door', 'dog', 'dow', 'dol'],
  robot: ['robot', 'robots', 'robert', 'rowboat', 'rabbit'],
  kite: ['kite', 'kites', 'height', 'cat', 'tight', 'kai', 'guide'],
  'yo-yo': ['yo yo', 'yoyo', 'yo-yo', 'yo', 'yoyos'],
  mom: ['mom', 'mum', 'mommy', 'mummy', 'mama', 'ma', 'bomb'],
  dad: ['dad', 'daddy', 'dada', 'dead', 'that', 'bad'],
  baby: ['baby', 'babies', 'bebe', 'maybe', 'bay'],
  sun: ['sun', 'son', 'sand', 'some', 'sung', 'san'],
  moon: ['moon', 'mu', 'mood', 'move', 'men', 'noon'],
  star: ['star', 'stars', 'start', 'stop', 'sta', 'store'],
  rain: ['rain', 'ring', 'ran', 'reign', 'wayne', 'rainy', 'lane'],
  fish: ['fish', 'fishes', 'wish', 'fit', 'fis', 'face'],
  queen: ['queen', 'green', 'quinn', 'clean', 'win', 'cream'],
  van: ['van', 'fan', 'when', 'one', 'ban', 'wen'],
  box: ['box', 'boxes', 'books', 'fox', 'bucks', 'bok'],
  carrot: ['carrot', 'carrots', 'karat', 'parrot', 'carol', 'care'],
  corn: ['corn', 'con', 'cone', 'call', 'korn', 'horn'],
  whale: ['whale', 'whales', 'well', 'wale', 'wheel', 'way'],
  turtle: ['turtle', 'turtles', 'total', 'turdle', 'title', 'hurdle'],
  crab: ['crab', 'crabs', 'club', 'grab', 'crap', 'cab'],
  circle: ['circle', 'circles', 'sir', 'cycle', 'soco'],
  heart: ['heart', 'hearts', 'hot', 'hard', 'hat', 'art', 'hut'],
  happy: ['happy', 'hippie', 'hoppy', 'heavy', 'harpy'],
  sad: ['sad', 'set', 'said', 'sat', 'sand', 'side'],
  bed: ['bed', 'beds', 'bad', 'bet', 'bread', 'bird'],
  chair: ['chair', 'chairs', 'share', 'cheer', 'hair', 'there'],
  cup: ['cup', 'cups', 'cap', 'cop', 'come', 'cut'],
  book: ['book', 'books', 'look', 'cook', 'buck', 'boo'],
};
const CAVE_FIRST = ['cat', 'apple', 'red', 'duck', 'one'];

// What each finished island adds to the party tray.
const DECOR = ['flag', 'cake', 'gift', 'star', 'lantern'];
const PARTY_SETS = [
  { from: 'meadow', icon: 'duck', items: ANIMALS },
  { from: 'picnic', icon: 'apple', items: FRUITS },
  { from: 'bridge', icon: 'red', items: COLORS },
  { from: 'cave', icon: 'star', items: DECOR },
  { from: 'letters', icon: 'A', items: null },              // the letters learned so far, five at a time
  { from: 'farm', icon: 'pig', items: FARM },
  { from: 'town', icon: 'car', items: VEHICLES },
  { from: 'snow', icon: 'hat', items: CLOTHES },
  { from: 'zoo', icon: 'lion', items: ZOO },
  { from: 'kitchen', icon: 'egg', items: FOOD },
  { from: 'toys', icon: 'ball', items: TOYS },
  { from: 'home', icon: 'mom', items: FAMILY },
  { from: 'sky', icon: 'moon', items: SKY },
  { from: 'garden', icon: 'carrot', items: VEGGIES },
  { from: 'reef', icon: 'whale', items: SEA },
  { from: 'castle', icon: 'heart', items: SHAPES },
  { from: 'hugs', icon: 'happy', items: FEELINGS },
  { from: 'room', icon: 'bed', items: BEDROOM },
];

const shuffle = a => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = a => a[Math.floor(Math.random() * a.length)];
// The sentence that introduces a new word.
const introOf = w => {
  const W = cap(w);
  switch (kindOf(w)) {
    case 'number': return `${W}!`;
    case 'color': return `${W}! It's ${w}.`;
    case 'body': return PLURAL.has(w) ? `${W}! These are my ${w}.` : `${W}! This is my ${w}.`;
    case 'action': return `${W}! I can ${w}.`;
    case 'feeling': return `${W}! I'm ${w}.`;
    case 'family': return `${W}! This is ${w === 'baby' ? 'the baby' : `my ${w}`}.`;
    case 'sky': return w === 'rain' ? "Rain! It's raining." : `${W}! It's ${/sun|moon/.test(w) ? `the ${w}` : withArticle(w)}.`;
    default: return PLURAL.has(w) ? `${W}! These are ${w}.` : `${W}! It's ${withArticle(w)}.`;
  }
};
const cap = s => s[0].toUpperCase() + s.slice(1);
const isFor = k => (k === 'X' ? `X is in ${ABC.X}.` : `${k} is for ${ABC[k]}.`);
const thatIs = w => (PLURAL.has(w) ? `Those are ${w}.` : kindOf(w) === 'feeling' ? `I'm ${w}.` : `That's ${kindOf(w) === 'action' ? w : /^(sun|moon)$/.test(w) ? `the ${w}` : withArticle(w)}.`);
