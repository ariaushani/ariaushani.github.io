// The Earth of the game: natural lands of the real planet, its seas, and what can be found where.
//
// LANDS: { id, name, lat, lon, size 1–3, land: 'plains' | 'forest' | 'hills' | 'mountains' | 'steppe' | 'desert' | 'jungle' | 'tundra', climate: 'cold' | 'mild' | 'dry' | 'hot' | 'wet' | 'desert', river, coast,
//          near: [ids: neighbours on foot, longest border first], straits: [ids across a narrow water, nearest first], sea: [ids of the seas on its coast], stream: [ids of the great rivers in it], finds: [ids in FINDS],
//          wonder?: { name, says }, start?: 'why one might begin here' }
// SEAS: { id, name, lat, lon, near: [ids], open: true when only ocean ships (age 4) can cross it }. STREAMS: { id: { name, sea } }: great rivers, and the sea they run into.
// FINDS: { id: { id, name, says, ages: [first, last], in: [{ from, to, gives: { good: share }, boost: [[key, by]] }] } }; `findGives(id, age, level)` turns shares into goods a season.
// STARTS: ids of the lands offered at the beginning, the easiest first.
// loadMap() → { w, h, land }: which land every dot of the globe belongs to: 0 nothing (lakes), n = LANDS[n - 1], 1000 + n = SEAS[n]. Row 0 is the north edge, column 0 is 180° west. landAt(map, lat, lon) → id or null.
import { LANDS, SEAS, STARTS, STREAMS } from './earth/lands.js';
export { LANDS, SEAS, STARTS, STREAMS };
// Some plants know which side of the ocean they are on.
export const inAmericas = id => { const l = LAND[id]; return !!l && l.lon > -170 && l.lon < -34; };
export const LAND = Object.fromEntries(LANDS.map(l => [l.id, l])), SEA = Object.fromEntries(SEAS.map(s => [s.id, s]));

// What one unit of a good is worth against the others: about how much work is in it. The finds, the lands and all trade count with these.
export const VALUE = { food: 1, wood: 1.2, stone: 1.5, hides: 1.9, bricks: 1.8, bronze: 3.6, cloth: 2.6, coin: 1.8, iron: 2.8, tools: 4, horses: 5, luxury: 6, books: 6, powder: 5, materials: 1.7, coal: 1.6, steel: 3.4, machines: 6.5, wares: 3, oil: 2.6, electronics: 7, uranium: 14, alloys: 7, fuel: 5, ice: 3, helium: 20 };
// Incomes grow from age to age, and what lands and routes bring grows with them.
export const GROWTH = [.6, 1, 1.6, 2.6, 4.1, 6.5, 10.5, 16.8];
export const SHARE = 6.5;         // worth of one whole share at level 1, in the second age
export const LEVELS = [1, 1.4, 1.85, 2.4, 3];

const F = {}, find = (id, name, says, ...parts) => { F[id] = { id, name, says, ages: [parts[0][0], parts.at(-1)[1]], in: parts.map(([from, to, gives, ...boost]) => ({ from, to, gives, boost })) }; };
find('fish', 'Fish', 'The nets are never quite empty.', [1, 8, { food: 1.1 }]);
find('game', 'Great herds', 'The ground shakes when they pass.', [1, 1, { food: .6, hides: .5 }], [2, 8, { food: 1.1 }]);
find('rice', 'Rice', 'One bowl makes a hundred, if your feet are wet enough.', [1, 8, { food: 1.2 }]);
find('palms', 'Palms', 'Oil, wine, roofs and shade, all from one tree.', [1, 8, { food: 1 }]);
find('honey', 'Wild honey', 'Worth every sting.', [1, 8, { food: .8 }, ['spirits', 1]]);
find('flint', 'Good flint', 'Black, glassy, and sharper than you think.', [1, 2, { stone: 1 }], [3, 4, { stone: .7 }], [5, 8, { materials: .7 }]);
find('obsidian', 'Black glass', 'A mountain threw it out. It cuts like nothing else.', [1, 1, { stone: 1 }], [2, 4, { stone: .5, coin: .5 }], [5, 8, { materials: .7 }]);
find('salt', 'Salt', 'Keeps meat good for a year. Everyone needs it, and few have it.', [1, 1, { food: .4 }, ['store.food', .1]], [2, 5, { coin: .7 }, ['store.food', .1]], [6, 8, { materials: .7 }, ['store.food', .1]]);
find('furs', 'Furs', 'Thick, soft, and warmer than any fire.', [1, 1, { hides: 1.1 }], [2, 4, { cloth: 1 }], [5, 8, { wares: .8 }]);
find('timber', 'Tall timber', 'Straight trunks, forty steps long. For roofs, ships and temples.', [1, 4, { wood: 1.2 }], [5, 8, { materials: 1 }]);
find('clay', 'Fine clay', 'So smooth that every fingerprint stays.', [1, 1, { stone: .5 }], [2, 2, { bricks: 1.1 }], [3, 3, { stone: .5, coin: .5 }], [4, 5, { luxury: .8 }], [6, 8, { wares: .9 }]);
find('marble', 'Marble', 'White stone that seems to hold the light.', [2, 4, { stone: 1 }, ['spirits', 2]], [5, 8, { materials: .8 }, ['spirits', 2]]);
find('wool', 'Sheep country', 'Grass, wind and wool as far as you can see.', [1, 1, { food: .6, hides: .4 }], [2, 4, { cloth: 1.1 }], [5, 8, { wares: 1 }]);
find('cotton', 'Cotton', 'White tufts that grow into shirts.', [2, 4, { cloth: 1.1 }], [5, 8, { wares: 1.1 }]);
find('dyes', 'Dyes', 'Red, blue and a purple that only kings can pay for.', [2, 4, { cloth: .5, coin: .6 }], [5, 8, { wares: .9 }]);
find('silk', 'Silk', 'A worm makes it, and will not say how.', [2, 2, { cloth: 1.1 }], [3, 5, { luxury: 1.1 }], [6, 8, { wares: 1 }]);
find('olives', 'Olive groves', 'Slow trees. Plant them for your grandchildren.', [2, 8, { food: 1 }, ['spirits', 1]]);
find('wine', 'Vineyards', 'Stony slopes, sweet grapes and long evenings.', [2, 5, { food: .4, coin: .5 }, ['spirits', 2]], [6, 8, { wares: .8 }, ['spirits', 2]]);
find('copper', 'Copper', 'Green rock, red metal.', [2, 2, { bronze: 1 }], [3, 3, { tools: .9 }], [4, 4, { coin: .9 }], [5, 5, { machines: .9 }], [6, 8, { electronics: 1 }]);
find('tin', 'Tin', 'Soft and dull, but one part of it turns copper into bronze.', [2, 2, { bronze: 1 }, ['make.bronze', .15]], [3, 3, { tools: .9 }], [4, 4, { coin: .9 }], [5, 5, { wares: .9 }], [6, 8, { electronics: .9 }]);
find('iron', 'Iron', 'Red hills that will one day be ploughs, swords and railways.', [3, 4, { iron: 1.1 }], [5, 6, { steel: 1.1 }], [7, 8, { alloys: 1 }]);
find('gold', 'Gold', 'It does not rust, it does not feed anyone, and everyone wants it.', [2, 8, { coin: 1.1 }]);
find('silver', 'Silver', 'What most things in the world are really paid with.', [2, 5, { coin: 1 }], [6, 8, { electronics: .9 }]);
find('gems', 'Precious stones', 'Small, bright and easy to carry off.', [2, 8, { coin: 1 }]);
find('jade', 'Jade', 'Green as deep water, and cool in the hand.', [2, 8, { coin: 1 }]);
find('amber', 'Amber', 'Drops of old sunshine, some with a fly inside.', [2, 8, { coin: 1 }]);
find('pearls', 'Pearls', 'Somebody has to hold their breath for each of them.', [2, 8, { coin: 1 }]);
find('camels', 'Camels', 'Rude, proud, and able to cross a desert.', [2, 4, { food: .4 }, ['load', .06]], [5, 8, { food: .8 }]);
find('horses', 'Wild horses', 'Catch one, and the world becomes smaller.', [2, 2, { food: .4 }, ['load', .06]], [3, 3, { horses: 1.1 }], [4, 4, { food: .4 }, ['load', .06]], [5, 8, { food: .9 }]);
find('incense', 'Incense trees', 'The smoke that every temple in the world is waiting for.', [2, 2, { coin: 1 }], [3, 5, { luxury: 1 }], [6, 8, { wares: .8 }]);
find('spice', 'Spices', 'People will sail round the world for this, and never find out what is wrong with salt.', [2, 2, { coin: .9 }], [3, 5, { luxury: 1.1 }], [6, 8, { food: 1 }]);
find('sugar', 'Sugar cane', 'Sweet, tall, and very hard work.', [2, 2, { food: 1 }], [3, 5, { luxury: 1 }], [6, 8, { food: 1.1 }]);
find('tea', 'Tea', 'A bitter leaf, and suddenly everyone is awake and polite.', [3, 5, { luxury: 1 }, ['ideas', .02]], [6, 8, { wares: .8 }, ['ideas', .02]]);
find('coffee', 'Coffee', 'The goats found it first, and did not sleep.', [2, 2, { coin: .6 }], [3, 5, { luxury: 1 }, ['ideas', .03]], [6, 8, { wares: .8 }, ['ideas', .03]]);
find('cocoa', 'Cocoa', 'Bitter beans that some have used as money.', [2, 2, { coin: .8 }], [3, 5, { luxury: 1 }], [6, 8, { wares: .9 }, ['spirits', 1]]);
find('saltpetre', 'Saltpetre', 'White crust on old walls and dry ground. It makes fire angry.', [4, 4, { powder: 1.1 }], [5, 8, { food: 1 }]);
find('phosphate', 'Phosphate', 'Old bones of the sea. Fields love it.', [5, 8, { food: 1.3 }]);
find('coal', 'Coal', 'A forest that has waited three hundred million years to burn.', [5, 6, { coal: 1.2 }], [7, 8, { materials: 1 }]);
find('rubber', 'Rubber trees', 'They bleed white, and it bounces.', [4, 4, { coin: .8 }], [5, 6, { machines: 1 }], [7, 8, { wares: 1.1 }]);
find('nickel', 'Hard metals', 'A little of this makes steel that does not give in.', [5, 6, { steel: 1.1 }], [7, 8, { alloys: 1.1 }]);
find('bauxite', 'Bauxite', 'Red earth that turns into a light, bright metal.', [5, 5, { materials: .9 }], [6, 6, { steel: 1.1 }], [7, 8, { alloys: 1.2 }]);
find('oil', 'Oil', 'Black, stinking, and the most wanted thing in the world for a while.', [2, 5, { coin: .4 }], [6, 6, { oil: 1.3 }], [7, 8, { fuel: 1.2 }]);
find('uranium', 'Uranium', 'A heavy yellow stone that is warm for no good reason.', [6, 8, { uranium: 1.1 }]);
find('rare', 'Rare earths', 'Not so rare, but very hard to get apart. Every screen needs some.', [6, 8, { electronics: 1.2 }]);
find('helium', 'Helium wells', 'It came up with the gas, and there is no more of it anywhere near.', [7, 7, { fuel: 1 }], [8, 8, { helium: 1 }]);
find('ice', 'Old ice', 'Snow that fell before the first city was built.', [7, 7, { materials: .6 }, ['ideas', .02]], [8, 8, { ice: 1.3 }]);
export const FINDS = F;
// What a find is good for in an age: { gives: { good: a season }, boost: [[key, by]] } or null when nobody has a use for it yet.
export function findGives(id, age, level = 1) { const p = F[id]?.in.find(p => p.from <= age && age <= p.to); if (!p) return null; const k = SHARE * GROWTH[age - 1] * LEVELS[level - 1], gives = {}; for (const g in p.gives) gives[g] = p.gives[g] * k / VALUE[g]; return { gives, boost: p.boost.map(([key, by]) => [key, by]) }; }
export const nextUse = (id, age) => F[id]?.in.find(p => p.from > age)?.from || null;

// What the people of a land can put their minds to. `from`: the first age it is offered in.
export const FOCUS = {
    food: { name: 'Fields', icon: 'food', from: 1, says: 'They grow food for you.' },
    build: { name: 'Timber and stone', icon: 'wood', from: 1, says: 'They cut and quarry for you.' },
    craft: { name: 'Workshops', icon: 'craft', from: 2, says: 'They make what takes skill.' },
    finds: { name: 'What the land is known for', icon: 'star', from: 1, says: 'Everyone works on what the land has, and it gives twice as much.' },
    coin: { name: 'Market town', icon: 'coin', from: 2, says: 'They trade, and send you a share.' },
    guard: { name: 'Watch', icon: 'guard', from: 2, says: 'They keep the roads and the border. Your safety grows, and robbers take less from your traders.' },
    learn: { name: 'Schools', icon: 'idea', from: 3, says: 'They send ideas.' }
};
// What workshops make in each age, as shares.
export const CRAFTS = [{ hides: .6 }, { bricks: .6, cloth: .5 }, { tools: .6, cloth: .5 }, { books: .6, powder: .3, cloth: .3 }, { wares: .6, machines: .5 }, { electronics: .6, wares: .5 }, { alloys: .5, electronics: .6 }, { alloys: .6, electronics: .6 }];
// How good a kind of ground is for fields and for timber and stone: [food, wood, stone].
export const GROUND = { plains: [1.35, .6, .3], hills: [.95, .6, .7], forest: [.85, 1.2, .2], mountains: [.55, .5, .95], steppe: [.9, .2, .5], desert: [.45, .1, .8], jungle: [.8, 1.2, .1], tundra: [.4, .5, .4] };
export const WARMTH = { cold: .8, mild: 1.05, dry: .95, hot: 1, wet: 1.05, desert: .95 };

/* ---------- the map ---------- */

let map = null; export const MAP = { w: 2048, h: 1024 };
export const readMap = bytes => { const n = MAP.w * MAP.h, land = new Uint16Array(n); for (let q = 0; q < n; q++) land[q] = bytes[q] | bytes[n + q] << 8; return { ...MAP, land }; };
export const loadMap = () => map ||= fetch(new URL('./earth/lands.gz', import.meta.url)).then(r => { if (!r.ok) throw new Error('The map could not be loaded.'); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }).then(b => readMap(new Uint8Array(b))).catch(e => { map = null; throw e; });
export function landAt(m, lat, lon) { const y = Math.min(m.h - 1, Math.max(0, Math.floor((90 - lat) / 180 * m.h))), x = (Math.floor((lon + 180) / 360 * m.w) % m.w + m.w) % m.w, v = m.land[y * m.w + x]; return v && v < 1000 ? LANDS[v - 1].id : null; }
