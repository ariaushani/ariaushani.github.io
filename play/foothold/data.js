// Everything in the game that is a number or a name. Costs, strengths and times live here and nowhere else.
export const TICK = 20;                       // steps of the simulation in one second
export const MAX_POP = 120;
export const RES = ['food', 'wood', 'metal', 'insight'];
export const RES_NAMES = { food: 'Food', wood: 'Wood', metal: 'Metal', insight: 'Insight' };
export const SIZES = { 2: 96, 3: 112, 4: 128 };                                  // tiles across, by number of players
export const START = { food: 250, wood: 250, metal: 100, insight: 0, workers: 5 };

export const AGES = [
    { name: 'Stone Age', line: 'Fire, flint and a place to stand.' },
    { name: 'Iron Age', line: 'Riders, rams and written words.', cost: { food: 400, wood: 100 }, time: 30 },
    { name: 'Powder Age', line: 'Muskets and cannon end the age of walls.', cost: { food: 560, metal: 200, insight: 120 }, time: 40 },
    { name: 'Engine Age', line: 'Steel moves by itself, and some of it flies.', cost: { food: 750, metal: 410, insight: 300 }, time: 50 },
    { name: 'Signal Age', line: 'Machines that think. Light the Beacon.', cost: { food: 910, metal: 580, insight: 520 }, time: 60 }
];
export const AGE_NEEDS = 2;                    // kinds of building opened by the present age that must stand before the next (Hearth and House don't count)

// Kinds of ground. Nobody builds from SHALLOW up, and nobody walks from DEEP up.
export const GRASS = 0, DIRT = 1, SAND = 2, ROCK = 3, SHALLOW = 4, DEEP = 5, CLIFF = 6;

// How workers gather, per second, before any improvement. `node` is what stands on the map, `building` what they work in.
export const GATHER = {
    berry: { res: 'food', rate: .95 }, tree: { res: 'wood', rate: .8 }, ore: { res: 'metal', rate: .7 }, crystal: { res: 'insight', rate: .7 },
    farm: { res: 'food', rate: .72 }, library: { res: 'insight', rate: .5 }
};
export const NODE_OF = { food: 'berry', wood: 'tree', metal: 'ore', insight: 'crystal' }, PLACE_OF = { food: 'farm', insight: 'library' };       // the other way round
export const CARRY = 10;
export const NODES = {
    tree: { name: 'Tree', left: 100 }, berry: { name: 'Berries', left: 160 }, ore: { name: 'Ore', left: 600 }, crystal: { name: 'Crystal', left: 300 },
    ruin: { name: 'Ruin', left: 1, gift: { insight: 60, metal: 60 } }              // the first unit to touch it takes the gift
};

// Lines of units. Each grows with the ages by itself: lists run from the Stone Age to the Signal Age, and null means not yet.
// hp, hit (damage), armor (taken off each hit), range in tiles (0 is hand to hand), cool (seconds between hits), speed in tiles a second.
export const UNITS = {
    worker: {
        names: ['Forager', 'Builder', 'Craftsman', 'Mechanic', 'Fabricator'], pop: 1, time: 11, sight: 6, body: .28, class: 'worker',
        cost: [{ food: 50 }, { food: 50 }, { food: 50 }, { food: 50 }, { food: 50 }],
        hp: [40, 48, 56, 66, 80], hit: [3, 4, 5, 6, 8], armor: [0, 0, 0, 1, 1], range: [0, 0, 0, 0, 0], cool: 1.2, speed: [2.3, 2.35, 2.4, 2.5, 2.7],
        says: 'Gathers, builds and repairs.'
    },
    foot: {
        names: ['Clubman', 'Spearman', 'Musketeer', 'Rifleman', 'Sentinel'], pop: 1, time: 14, sight: 7, body: .3, class: 'foot',
        cost: [{ food: 55, wood: 15 }, { food: 60, wood: 25 }, { food: 65, metal: 25 }, { food: 75, metal: 35 }, { food: 90, metal: 50 }],
        hp: [60, 90, 110, 145, 200], hit: [7, 10, 15, 13, 20], armor: [0, 1, 1, 2, 4], range: [0, 0, 3.5, 4.5, 5], cool: [1, 1, 1.5, .9, .8], speed: [2.3, 2.3, 2.3, 2.4, 2.5],
        says: 'Holds the line. Strong against riders.'
    },
    bow: {
        names: ['Slinger', 'Archer', 'Grenadier', 'Machine gunner', 'Railgunner'], pop: 1, time: 15, sight: 8, body: .28, class: 'bow',
        cost: [{ food: 35, wood: 35 }, { food: 40, wood: 45 }, { food: 50, metal: 40 }, { food: 60, metal: 55 }, { food: 70, metal: 80 }],
        hp: [38, 52, 70, 90, 120], hit: [6, 9, 17, 6, 38], armor: [0, 0, 0, 1, 2], range: [4.5, 5.5, 5, 6.5, 8], cool: [1.5, 1.4, 1.9, .3, 1.8], speed: [2.3, 2.3, 2.3, 2.2, 2.3],
        splash: [0, 0, 1, 0, 0], says: 'Strikes from afar, even at the sky. Strong against foot soldiers.'
    },
    fast: {
        names: [null, 'Horseman', 'Dragoon', 'Armoured car', 'Hover lancer'], pop: 2, time: 18, sight: 9, body: .45, class: 'fast',
        cost: [null, { food: 90, wood: 30 }, { food: 100, metal: 40 }, { food: 90, metal: 90 }, { food: 100, metal: 130 }],
        hp: [0, 125, 155, 215, 280], hit: [0, 12, 17, 15, 24], armor: [0, 1, 2, 4, 5], range: [0, 0, 0, 4, 4.5], cool: [1, 1.1, 1.1, .8, .9], speed: [0, 4, 4.2, 4.4, 5],
        says: 'Runs down archers, workers and guns.'
    },
    siege: {
        names: [null, 'Ram', 'Cannon', 'Tank', 'Walker'], pop: 3, time: 28, sight: 7, body: .6, class: 'siege',
        cost: [null, { wood: 160, metal: 40 }, { wood: 100, metal: 150 }, { food: 60, metal: 230 }, { food: 80, metal: 300 }],
        hp: [0, 240, 200, 420, 620], hit: [0, 34, 48, 52, 70], armor: [0, 3, 1, 7, 9], range: [0, 0, 8, 6.5, 7.5], cool: [1, 2, 3.4, 2.6, 2.4], speed: [0, 1.5, 1.4, 2, 1.9],
        splash: [0, 0, 1.1, 1, 1.3], says: 'Breaks buildings. Guard it well.'
    },
    air: {
        names: [null, null, null, 'Biplane', 'Drone wing'], pop: 2, time: 24, sight: 11, body: .5, class: 'air', fly: 3.2,
        cost: [null, null, null, { food: 80, metal: 150 }, { food: 60, metal: 200 }],
        hp: [0, 0, 0, 130, 170], hit: [0, 0, 0, 30, 42], armor: [0, 0, 0, 1, 2], range: [0, 0, 0, 3, 4], cool: [1, 1, 1, 1.7, 1.5], speed: [0, 0, 0, 6, 6.6],
        splash: [0, 0, 0, .8, .8], says: 'Crosses water and cliffs. Only ranged units and towers can reach it.'
    },
    commander: {
        names: ['Chieftain', 'Warlord', 'Marshal', 'General', 'Overseer'], pop: 0, time: 40, sight: 10, body: .34, class: 'foot', unique: true,
        cost: [{ food: 150 }, { food: 200 }, { food: 250 }, { food: 300 }, { food: 350 }],
        hp: [260, 340, 430, 540, 700], hit: [14, 19, 26, 30, 44], armor: [1, 2, 3, 4, 6], range: [0, 0, 4.5, 5.5, 6.5], cool: [.9, .9, 1.1, .8, .8], speed: [2.8, 2.8, 2.9, 3, 3.2],
        says: 'Your best fighter. Troops nearby hit 10% harder, and Rally makes them faster for a while.'
    }
};
export const LINES = Object.keys(UNITS);
export const HITS_AIR = ['bow', 'commander', 'air', 'tower', 'hearth'];        // who can reach a flying unit (commander: once it has a gun)
// How much harder one class hits another.
export const BONUS = {
    foot: { fast: 1.7, building: .7 }, bow: { foot: 1.9, air: 1.7, building: .35 }, fast: { bow: 1.6, worker: 1.4, siege: 1.7, building: .5 },
    siege: { building: 3.2, foot: .35, fast: .6 }, air: { siege: 1.7, worker: 1.4, building: 1.2, air: .8 }, worker: { building: .5 }, tower: { siege: .7, air: 1.3 }
};
export const AURA = { reach: 7, hit: 1.1 };
export const RALLY = { reach: 9, lasts: 8, wait: 60, speed: 1.3, cool: .7 };
export const HEAL = { wait: 8, rate: 1.2 };     // hp a second on your own land, once out of a fight for `wait` seconds
export const AIM = 1.35;                       // hits aimed by hand, in first person, land this much harder

// Buildings. size in tiles, land is how far your border reaches from them, slots how many workers can work inside.
export const BUILDINGS = {
    hearth: { name: 'Hearth', age: 1, size: 4, hp: 2600, armor: 3, cost: { wood: 450, metal: 250 }, time: 70, pop: 10, sight: 11, land: 13, takes: RES, trains: ['worker', 'commander'], hit: 9, range: 7, cool: 1.1, says: 'The heart of your people. Lose every Hearth and you lose the war.' },
    house: { name: 'House', age: 0, size: 2, hp: 480, armor: 1, cost: { wood: 50 }, time: 12, pop: 8, sight: 5, land: 3, says: 'Room for 8 more.' },
    farm: { name: 'Farm', age: 0, size: 3, hp: 320, armor: 0, cost: { wood: 65 }, time: 10, sight: 4, land: 3, slots: 3, flat: true, says: 'Food that never runs out. Three can work it.' },
    depot: { name: 'Depot', age: 0, size: 2, hp: 620, armor: 1, cost: { wood: 80 }, time: 13, sight: 6, land: 5, takes: ['food', 'wood', 'metal', 'insight'], says: 'Workers drop what they carry here. Put it beside trees or ore.' },
    barracks: { name: 'Barracks', age: 0, size: 3, hp: 1250, armor: 2, cost: { wood: 140 }, time: 24, sight: 7, land: 7, trains: ['foot', 'bow'], says: 'Trains foot soldiers and archers.' },
    library: { name: 'Library', age: 1, size: 3, hp: 850, armor: 1, cost: { wood: 140, metal: 40 }, time: 24, sight: 6, land: 6, slots: 4, says: 'Four workers can study here for insight.' },
    yard: { name: 'Yard', names: ['Stable', 'Stable', 'Stable', 'Motor yard', 'Hover yard'], age: 1, size: 3, hp: 1250, armor: 2, cost: { wood: 160 }, time: 26, sight: 7, land: 7, trains: ['fast'], says: 'Trains riders, then machines on wheels.' },
    tower: { name: 'Tower', age: 1, size: 2, hp: 950, armor: 3, cost: { wood: 90, metal: 90 }, time: 24, sight: 11, land: 9, hit: [0, 11, 20, 18, 34], range: [0, 7, 7.5, 8, 8.5], cool: [1, 1.2, 1.5, .8, 1], says: 'Watches, shoots, and pushes your border out.' },
    market: { name: 'Market', age: 1, size: 3, hp: 800, armor: 1, cost: { wood: 150 }, time: 22, sight: 6, land: 6, says: 'Swap one resource for another. Each swap makes the next one dearer.' },
    foundry: { name: 'Foundry', age: 1, size: 3, hp: 1250, armor: 2, cost: { wood: 180, metal: 80 }, time: 30, sight: 7, land: 7, trains: ['siege'], says: 'Builds what breaks walls.' },
    airfield: { name: 'Airfield', age: 3, size: 4, hp: 1200, armor: 2, cost: { wood: 250, metal: 300 }, time: 34, sight: 9, land: 7, trains: ['air'], says: 'Sends machines into the sky.' },
    beacon: { name: 'The Beacon', age: 4, size: 4, hp: 3800, armor: 5, cost: { wood: 1200, metal: 1200, insight: 900 }, time: 150, sight: 12, land: 12, unique: true, says: 'Keep it lit for three minutes and you win. Everyone will see it.' }
};
export const BUILDING_AGE_HP = .22;            // buildings gain this share of their strength with every age
export const BEACON_HOLD = 180;                // seconds
export const REPAIR = .35;                     // share of the price it costs to bring a building back from nothing
export const SELL = .5;                        // share of the price you get back when you take a building down

// Studies. `does` multiplies a number of yours: gather.<resource>, hit.<line>, hp.<line>, speed.<line>, range.<line>, plus the ones on their own.
export const TECHS = {
    axes: { name: 'Keen axes', at: 'depot', age: 0, cost: { food: 100, wood: 50 }, time: 25, does: { 'gather.wood': 1.2 }, says: 'Wood comes 20% faster.' },
    picks: { name: 'Deep picks', at: 'depot', age: 1, cost: { food: 120, wood: 100 }, time: 30, does: { 'gather.metal': 1.2 }, says: 'Metal comes 20% faster.' },
    ploughs: { name: 'Ploughs', at: 'depot', age: 1, cost: { wood: 150, metal: 60 }, time: 30, does: { 'gather.food': 1.2 }, says: 'Food comes 20% faster.' },
    carts: { name: 'Handcarts', at: 'depot', age: 1, cost: { food: 150, wood: 120 }, time: 35, does: { carry: 1.6, 'speed.worker': 1.12 }, says: 'Workers carry 60% more and walk faster.' },
    sawmills: { name: 'Sawmills', at: 'depot', age: 2, cost: { food: 250, metal: 120 }, time: 40, needs: 'axes', does: { 'gather.wood': 1.25 }, says: 'Wood comes 25% faster again.' },
    drills: { name: 'Steam drills', at: 'depot', age: 3, cost: { food: 350, wood: 250 }, time: 45, needs: 'picks', does: { 'gather.metal': 1.3 }, says: 'Metal comes 30% faster again.' },
    engines: { name: 'Tractors', at: 'depot', age: 3, cost: { wood: 300, metal: 250 }, time: 45, needs: 'ploughs', does: { 'gather.food': 1.3 }, says: 'Food comes 30% faster again.' },
    script: { name: 'Script', at: 'library', age: 1, cost: { insight: 60, wood: 80 }, time: 30, does: { 'gather.insight': 1.2 }, says: 'Insight comes 20% faster.' },
    masonry: { name: 'Masonry', at: 'library', age: 1, cost: { insight: 80, wood: 120 }, time: 35, does: { 'hp.building': 1.2, build: 1.2 }, says: 'Buildings are 20% stronger and go up faster.' },
    maps: { name: 'Cartography', at: 'library', age: 1, cost: { insight: 70 }, time: 25, does: { sight: 1.25 }, says: 'Everyone sees 25% further.' },
    medicine: { name: 'Medicine', at: 'library', age: 2, cost: { insight: 140, food: 150 }, time: 40, does: { heal: 2.5 }, says: 'Wounds close much faster on your land.' },
    printing: { name: 'Printing press', at: 'library', age: 2, cost: { insight: 150, metal: 100 }, time: 40, needs: 'script', does: { 'gather.insight': 1.3 }, says: 'Insight comes 30% faster again.' },
    frontier: { name: 'Hard frontier', at: 'library', age: 2, cost: { insight: 180, food: 200 }, time: 45, does: { attrition: 1.6 }, says: 'Enemies on your land slowly wear down.' },
    drafts: { name: 'Conscription', at: 'library', age: 3, cost: { insight: 260, food: 300 }, time: 45, does: { train: 1.3 }, says: 'Units train 30% faster.' },
    network: { name: 'Network', at: 'library', age: 4, cost: { insight: 500, metal: 300 }, time: 60, does: { sight: 1.2, 'gather.insight': 1.3, train: 1.15 }, says: 'Everything is a little faster, and you see more.' },
    drill: { name: 'Drill', at: 'barracks', age: 1, cost: { food: 150, metal: 60 }, time: 30, does: { 'hp.foot': 1.15, 'hp.bow': 1.15 }, says: 'Foot soldiers and archers are 15% tougher.' },
    bodkins: { name: 'Better shot', at: 'barracks', age: 1, cost: { wood: 150, metal: 80 }, time: 30, does: { 'hit.bow': 1.15, 'hit.tower': 1.15 }, says: 'Archers and towers hit 15% harder.' },
    marching: { name: 'Marching boots', at: 'barracks', age: 2, cost: { food: 200, metal: 100 }, time: 35, does: { 'speed.foot': 1.12, 'speed.bow': 1.12 }, says: 'Foot soldiers and archers move 12% faster.' },
    rifling: { name: 'Rifling', at: 'barracks', age: 3, cost: { insight: 180, metal: 250 }, time: 45, does: { 'range.foot': 1.15, 'range.bow': 1.15, 'hit.foot': 1.12 }, says: 'Guns reach further.' },
    saddles: { name: 'War saddles', at: 'yard', age: 1, cost: { food: 150, metal: 80 }, time: 30, does: { 'hp.fast': 1.2 }, says: 'Riders are 20% tougher.' },
    fuel: { name: 'Better fuel', at: 'yard', age: 3, cost: { insight: 160, metal: 220 }, time: 40, does: { 'speed.fast': 1.12, 'speed.siege': 1.15 }, says: 'Machines move faster.' },
    casting: { name: 'Fine casting', at: 'foundry', age: 2, cost: { metal: 220, insight: 100 }, time: 40, does: { 'hit.siege': 1.2 }, says: 'Siege hits 20% harder.' },
    plating: { name: 'Plating', at: 'foundry', age: 3, cost: { metal: 320, insight: 180 }, time: 45, does: { 'hp.siege': 1.25, 'hp.fast': 1.1 }, says: 'Tanks and cars are tougher.' },
    engineering: { name: 'Aerodynamics', at: 'airfield', age: 4, cost: { metal: 350, insight: 300 }, time: 45, does: { 'hp.air': 1.25, 'hit.air': 1.15 }, says: 'Aircraft are tougher and hit harder.' }
};

// Swapping at a market: you give SWAP of one resource and get this much of the other, less after every swap; the price drifts back.
export const SWAP = { give: 100, best: 78, worst: 25, step: 5, back: .12 };

// What your people are good at. `does` works like a study.
export const DOCTRINES = {
    masons: { name: 'Masons', does: { build: 1.35, 'hp.building': 1.2, 'gather.wood': 1.1 }, says: 'Buildings go up 35% faster and stand 20% stronger, and wood comes 10% faster.' },
    riders: { name: 'Riders', does: { 'speed.fast': 1.12, 'trains.fast': 1.3, 'gather.food': 1.11 }, says: 'Riders are faster to train and to move, and food comes 11% faster.' },
    scholars: { name: 'Scholars', does: { 'cost.study': .87, 'gather.insight': 1.15 }, says: 'Studies and ages cost 13% less, and insight comes 15% faster.' },
    smiths: { name: 'Smiths', does: { 'gather.metal': 1.18, 'hp.foot': 1.1, 'hp.siege': 1.1 }, says: 'More metal, and tougher foot soldiers and siege.' }
};

// The four sides. Yours is always the first one.
export const SIDES = [
    { name: 'You', color: [200, 255, 62], css: '#C8FF3E' },
    { name: 'Ember', color: [255, 104, 56], css: '#FF6838' },
    { name: 'Tide', color: [74, 176, 255], css: '#4AB0FF' },
    { name: 'Violet', color: [196, 120, 255], css: '#C478FF' }
];
export const DIFFICULTY = {
    easy: { name: 'Easy', says: 'Slow to grow and slow to attack.', think: 3, workers: 22, army: .55, gather: .85, first: 420 },
    normal: { name: 'Normal', says: 'Grows steadily and attacks when it is ready.', think: 1.5, workers: 38, army: .8, gather: 1, first: 300 },
    hard: { name: 'Hard', says: 'Grows fast, scouts, raids and counters what you build. It plays by the same rules as you.', think: .7, workers: 52, army: 1, gather: 1, first: 210 }
};
export const LANDS = {
    vale: { name: 'Vale', says: 'Open country with woods and a few hills.' },
    river: { name: 'River', says: 'A river splits the land. Fight for the fords.' },
    crags: { name: 'Crags', says: 'High ground, narrow passes and rich ore.' }
};

// Reading a list that may be one number for every age.
export const at = (v, age) => Array.isArray(v) ? v[age] : v;
export const buildingName = (type, age) => { const b = BUILDINGS[type]; return b.names ? b.names[age] : b.name; };
export const unitName = (line, age) => UNITS[line].names[age];
