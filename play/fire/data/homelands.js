// What the land itself decides: how houses look there, its landmark, its year and its great trial. Only a few lands have their own so far; everywhere else the game is as before.
//   HOMELANDS[id of the land]   { trial, … }
export const HOMELANDS = { nilevalley: {}, tworivers: {}, upprhine: {} };
export const homeland = s => HOMELANDS[s.world?.home] || null;
//   mark   its landmark · own: what the list of lands says about it · year, when: the names of its seasons, and how a sentence speaks of them
//   look   { kind of building: the model that stands for it here } · clad: what is only dressed in the manner of the land · walls: { kind: [wall, tower, gate] } · names: { kind: [name, says] } · goals: { goal: text } · tips: { idea: what makes it easier }
Object.assign(HOMELANDS.nilevalley, {
    mark: 'bankmark', own: 'Own houses, the mark on the bank, the flood', year: ['Flood', 'Sowing', 'Harvest', 'Dry winter'], when: ['in the flood', 'at sowing', 'at harvest', 'in the dry winter'],
    look: { shelter: 'nileshelter', tent: 'nilehouse', longhouse: 'nilelong', mudhouse: 'nilebrick', courtyard: 'nileyard', pit: 'nilepit', granary: 'nilegranary', storehouse: 'nilestore', court: 'nilecourt', temple: 'niletemple', ziggurat: 'nilesteps', greatarchive: 'mastaba', watchtower: 'nilewatch', canoes: 'nilelanding', dock: 'niledock' },
    clad: ['bronzesmith', 'loom', 'scribes', 'bathhouse', 'barracks'], walls: { citywall: ['nile_wall', 'nile_tower', 'nile_gate'] },
    names: { field: ['Wheat field', 'Ploughed, sown and harvested. Most of the food comes at harvest.'], tent: ['Palm-roof hut', 'Walls of mud, hides on the floor, palm leaves on top. Room for 4 people.'], ziggurat: ['Great white steps', 'A white mountain built by hand. Everyone within ten days of walking has heard of you.'], citywall: ['White wall', 'Thick and whitewashed, all round the town, with gates that shut at night.'] },
    goals: { tent1: 'Learn Working hides, and build a palm-roof hut' }, tips: { seeds: 'Fill your store of food at harvest' }
});
Object.assign(HOMELANDS.tworivers, {
    mark: 'reedhall', own: 'Own houses, the great reed hall, high water', year: ['High water', 'Summer', 'Harvest', 'Winter'], when: ['at high water', 'in summer', 'at harvest', 'in winter'],
    look: { shelter: 'reedshelter', tent: 'reedhouse', longhouse: 'reedlong', mudhouse: 'brickhouse', courtyard: 'brickcourt', pit: 'reedpit', granary: 'brickbins', storehouse: 'brickstore', court: 'brickmiddle', temple: 'whitetemple', canoes: 'reedlanding', dock: 'reeddock' },
    clad: ['bronzesmith', 'loom', 'scribes', 'bathhouse', 'barracks', 'greatarchive'], walls: {},
    names: { field: ['Wheat field', 'Ploughed, sown and harvested. Most of the food comes at harvest.'], tent: ['Reed house', 'Arches of reed, and hides on the floor. Room for 4 people.'] },
    goals: { tent1: 'Learn Working hides, and build a reed house' }, tips: { seeds: 'Fill your store of food at harvest' }
});
Object.assign(HOMELANDS.upprhine, {
    mark: 'postring', own: 'Own houses, the ring of posts, hard winters', year: ['Spring', 'Long days', 'Autumn', 'Hard winter'], when: ['in spring', 'in the long days', 'in autumn', 'in the hard winter'],
    look: { shelter: 'timbershelter', tent: 'timberhut', longhouse: 'timberlong', mudhouse: 'posthouse', courtyard: 'farmstead', pit: 'stiltpit', granary: 'stiltgranary', storehouse: 'stiltstore', court: 'timbercourt', temple: 'timbertemple', ziggurat: 'greatbarrow', greatarchive: 'timberarchive', watchtower: 'postwatch' },
    clad: ['bronzesmith', 'loom', 'scribes', 'bathhouse', 'barracks'], walls: { citywall: ['post_wall', 'post_tower', 'post_gate'], fence: ['wicker_wall', 'wicker_tower', 'wicker_gate'] },
    names: { tent: ['Thatched hut', 'Wicker, clay and hides, under a roof of straw. Room for 4 people.'], mudhouse: ['Timber house', 'Oak posts, clay walls and a hearth of brick. Room for 6 workers.'], courtyard: ['Farmstead', 'A long house, a barn and one yard between them. Room for 13 workers.'], ziggurat: ['Great barrow', 'A green hill built by hand. Everyone within ten days of walking has heard of you.'], citywall: ['Town wall', 'Oak posts on a bank of stone and clay, all round the town, with gates that shut at night.'], fence: ['Wicker fence', 'Goes round the whole camp. Wolves and raiders think twice.'] },
    goals: { tent1: 'Learn Working hides, and build a thatched hut' }
});
// The three landmarks, each with one rule (sim/homelands.js). land: only there · by: the idea that opens it, one that everybody learns.
export const LANDMARKS = {
    bankmark: { line: 'landmark', age: 1, land: 'nilevalley', by: 'stories', name: 'Mark on the bank', shore: true, size: [2, 2], unique: true, cost: { stone: 24, wood: 6 }, time: 30, says: 'Lines cut in stone, down into the water. At each flood it shows how good the harvest will be.' },
    reedhall: { line: 'home', age: 1, land: 'tworivers', by: 'kinship', name: 'Great reed hall', shore: true, size: [4, 4], cost: { food: 55 }, time: 48, homes: 11, spirits: 1, says: 'Reed from the bank, bound into arches. It takes no wood at all, only food for those who cut it.' },
    postring: { line: 'landmark', age: 1, land: 'upprhine', by: 'stories', name: 'Ring of posts', size: [4, 4], unique: true, cost: { wood: 45 }, time: 44, radius: 9, says: 'Inside its circle no danger ever breaks anything. Outside it, people work 12% quicker.' }
};
export const LANDGOALS = [
    { chapter: 'beyond', before: 'lookout1', id: 'land_mark', text: 'Build the mark on the bank', why: 'In the flood it tells you how good the harvest will be.', is: (s, q) => [q.count('bankmark'), 1], show: { build: 'bankmark' } },
    { chapter: 'beyond', before: 'lookout1', id: 'land_hall', text: 'Build a great reed hall', why: 'Room for 11 people, and not one tree is cut.', is: (s, q) => [q.count('reedhall'), 1], show: { build: 'reedhall' } },
    { chapter: 'beyond', before: 'lookout1', id: 'land_ring', text: 'Set up the ring of posts', why: 'You choose what lies inside. Nothing there is ever broken.', is: (s, q) => [q.count('postring'), 1], show: { build: 'postring' } }
];
// Which model stands for a building in a land: [name, what is passed to it], or nothing where it looks as everywhere. The same for the pieces of a wall.
export const lookOf = (land, kind) => { const H = HOMELANDS[land]; return H?.look?.[kind] ? [H.look[kind], {}] : H?.clad?.includes(kind) ? [kind, { land }] : null; }, wallOf = (land, kind) => HOMELANDS[land]?.walls?.[kind];
