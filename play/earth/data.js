// The rules as numbers. Everything else reads them from here and nowhere else.
//
// One second at normal speed is one day. TICK steps make a second. Lengths are tiles (about 25 km), money is billions of dollars, people are thousands.
export const TICK = 10, YEAR = 365, FIRST = 120, START_DAY = Date.UTC(2027, 0, 1 + FIRST) / 864e5;   // the war begins on the 1st of May, `FIRST` days into the year: green and well lit in north and south alike

// ---- What a country has in store. `raw` comes out of the ground, `made` out of a factory. Power can't be stored: it is only made and used.
export const GOODS = {
    money: { name: 'Money', kind: 'state', says: 'Taxes from your cities, and trade.', start: 14, price: 0 },
    people: { name: 'Manpower', kind: 'state', says: 'Trained men and women ready to serve, in thousands. Your cities supply them.', start: 60, price: 0 },
    food: { name: 'Food', kind: 'raw', says: 'Farms feed your cities and your forces. Hungry cities grow restless.', start: 60, price: .0055 },
    oil: { name: 'Crude oil', kind: 'raw', says: 'Wells and rigs. Refineries turn it into fuel.', start: 40, price: .0165 },
    gas: { name: 'Natural gas', kind: 'raw', says: 'Gas fields. Burned for power.', start: 30, price: .0099 },
    coal: { name: 'Coal', kind: 'raw', says: 'Mines. For power, and for making steel.', start: 40, price: .0066 },
    iron: { name: 'Iron ore', kind: 'raw', says: 'Mines. Steelworks need it.', start: 30, price: .0077 },
    uranium: { name: 'Uranium', kind: 'raw', says: 'Rare mines. For reactors and warheads.', start: 4, price: .066 },
    rare: { name: 'Rare earths', kind: 'raw', says: 'A few mines in a few countries. Electronics can’t be made without them.', start: 10, price: .044 },
    fuel: { name: 'Fuel', kind: 'made', says: 'Everything that drives, flies or sails burns it.', start: 80, price: .0248 },
    steel: { name: 'Steel', kind: 'made', says: 'Vehicles, ships and buildings.', start: 80, price: .022 },
    chips: { name: 'Electronics', kind: 'made', says: 'Guidance, radar, research. Modern forces are nothing without them.', start: 30, price: .0825 }
};
export const RES = Object.keys(GOODS), RAW = RES.filter(r => GOODS[r].kind === 'raw'), MADE = RES.filter(r => GOODS[r].kind === 'made'), TRADED = [...RAW, ...MADE];

// ---- Forces. One unit is a brigade, a squadron or a ship. `hit` is damage a shot against each class; a class left out can't be attacked.
// class: soft, armour, air, ship, sub. `at` is the building that makes it. `cool` in steps, `days` to make it, `keep` billions a day, `burn` fuel a tile.
export const UNITS = {
    infantry: { name: 'Infantry brigade', kind: 'land', class: 'soft', at: 'base', cost: { money: .30, people: 6, steel: 2 }, days: 6, hp: 90, hit: { soft: 9, armour: 3.5, build: 6 }, range: 1.0, cool: 10, speed: .75, sight: 3.5, keep: .006, burn: .01, takes: 1, says: 'Cheap, and at home in cities, forests and mountains. Only ground forces can take a city.' },
    special: { name: 'Special forces', kind: 'land', class: 'soft', at: 'base', cost: { money: .60, people: 2, chips: 2 }, days: 12, hp: 70, hit: { soft: 16, armour: 12, build: 22 }, range: 1.2, cool: 10, speed: 1.1, sight: 5, keep: .012, burn: .01, takes: 1.5, hidden: 2, says: 'Hard to see until they are close. Quick to take a city that is poorly held.', needs: 'recon' },
    mech: { name: 'Mechanised brigade', kind: 'land', class: 'armour', at: 'works', cost: { money: .70, people: 5, steel: 8, chips: 1 }, days: 10, hp: 130, hit: { soft: 14, armour: 9.5, air: 5, build: 9 }, range: 1.3, cool: 9, speed: 1.2, sight: 4, keep: .012, burn: .05, takes: 1.4, says: 'Infantry in fighting vehicles: fast, tough, and good at taking cities.' },
    tank: { name: 'Tank brigade', kind: 'land', class: 'armour', at: 'works', cost: { money: 1.2, people: 3, steel: 14, chips: 2 }, days: 14, hp: 190, hit: { soft: 23, armour: 26, build: 15 }, range: 1.6, cool: 12, speed: 1.1, sight: 4, keep: .018, burn: .09, takes: .7, says: 'Breaks lines in the open. Weak against aircraft, and in cities without infantry.' },
    artillery: { name: 'Artillery brigade', kind: 'land', class: 'armour', at: 'works', cost: { money: .9, people: 3, steel: 9, chips: 1 }, days: 12, hp: 80, hit: { soft: 24, armour: 15, build: 26 }, range: 4, least: .8, cool: 24, speed: .8, sight: 3, keep: .013, burn: .05, splash: .6, says: 'Self-propelled guns. Outranges almost everything on the ground, helpless up close.' },
    rockets: { name: 'Rocket artillery', kind: 'land', class: 'armour', at: 'works', cost: { money: 1.6, people: 2, steel: 9, chips: 5 }, days: 16, hp: 70, hit: { soft: 52, armour: 42, build: 48, ship: 14 }, range: 7, least: 1.5, cool: 50, speed: .9, sight: 3, keep: .018, burn: .05, splash: 1.1, needs: 'rocketry', says: 'Saturates a wide area from far behind the front.' },
    sam: { name: 'Air defence brigade', kind: 'land', class: 'armour', at: 'works', cost: { money: 1.3, people: 2, steel: 6, chips: 6 }, days: 14, hp: 100, hit: { air: 55 }, range: 6, cool: 14, speed: .9, sight: 9, keep: .015, burn: .05, stops: .35, says: 'Missiles and radar against aircraft and drones. Now and then it stops a missile too.' },
    heli: { name: 'Attack helicopters', kind: 'air', class: 'air', at: 'airbase', cost: { money: 1.1, people: 1, steel: 4, chips: 4 }, days: 12, hp: 80, hit: { soft: 18, armour: 30, ship: 10, build: 12 }, range: 1.8, cool: 9, speed: 3.6, sight: 6, keep: .018, burn: .10, reach: 18, rounds: 14, alt: .8, says: 'Hunts tanks close to its base.' },
    fighter: { name: 'Fighter squadron', kind: 'air', class: 'air', at: 'airbase', cost: { money: 1.6, people: 1, steel: 4, chips: 7 }, days: 16, hp: 100, hit: { air: 42, soft: 6, armour: 6, ship: 6 }, range: 3.6, cool: 14, speed: 11, sight: 11, keep: .024, burn: .14, reach: 42, rounds: 8, alt: 3, says: 'Rules the sky. Send it to patrol, and it meets what comes.' },
    strike: { name: 'Strike squadron', kind: 'air', class: 'air', at: 'airbase', cost: { money: 1.8, people: 1, steel: 5, chips: 7 }, days: 18, hp: 100, hit: { air: 14, soft: 34, armour: 44, ship: 42, build: 48 }, range: 2.6, cool: 16, speed: 9, sight: 8, keep: .027, burn: .16, reach: 46, rounds: 6, alt: 2.6, says: 'Bombs and missiles for whatever stands, drives or sails.' },
    bomber: { name: 'Stealth bombers', kind: 'air', class: 'air', at: 'airbase', cost: { money: 4.5, people: 1, steel: 10, chips: 20 }, days: 34, hp: 120, hit: { soft: 60, armour: 60, ship: 40, build: 130 }, range: 1.4, cool: 20, speed: 8, sight: 7, keep: .053, burn: .3, reach: 170, rounds: 5, alt: 3.4, splash: 1, hidden: 2.5, needs: 'stealth', says: 'Crosses oceans, and is seen too late.' },
    uav: { name: 'Combat drones', kind: 'air', class: 'air', at: 'airbase', cost: { money: .6, steel: 2, chips: 4 }, days: 7, hp: 40, hit: { soft: 16, armour: 24, build: 12, ship: 8 }, range: 2.2, cool: 18, speed: 4.5, sight: 9, keep: .006, burn: .02, reach: 40, rounds: 6, alt: 2, hidden: 5, needs: 'drones', says: 'No crew to lose. Sees far, strikes small, and costs little.' },
    corvette: { name: 'Corvettes', kind: 'sea', class: 'ship', at: 'port', cost: { money: 1.0, people: 1, steel: 12, chips: 3 }, days: 16, hp: 150, hit: { ship: 11, sub: 17, air: 14, soft: 8, build: 8 }, range: 3, cool: 14, speed: 2.4, sight: 7, keep: .015, burn: .06, says: 'Coast guard, escort and submarine hunter.' },
    destroyer: { name: 'Destroyer', kind: 'sea', class: 'ship', at: 'port', cost: { money: 2.4, people: 1, steel: 26, chips: 10 }, days: 28, hp: 360, hit: { ship: 34, sub: 14, air: 46, soft: 16, armour: 15, build: 23 }, range: 7, cool: 12, speed: 2.1, sight: 10, keep: .033, burn: .12, stops: .4, says: 'Guns, missiles and air defence for a whole fleet.' },
    submarine: { name: 'Attack submarine', kind: 'sea', class: 'sub', at: 'port', cost: { money: 2.6, people: 1, steel: 20, chips: 10 }, days: 30, hp: 160, hit: { ship: 90, sub: 40 }, range: 3, cool: 26, speed: 1.7, sight: 6, keep: .03, burn: .04, hidden: 2.2, needs: 'sonar', says: 'Unseen until it fires. Cuts sea trade.' },
    carrier: { name: 'Aircraft carrier', kind: 'sea', class: 'ship', at: 'port', cost: { money: 9, people: 5, steel: 70, chips: 24 }, days: 60, hp: 620, hit: { air: 20, ship: 10 }, range: 3, cool: 12, speed: 1.8, sight: 12, keep: .09, burn: .2, holds: 5, needs: 'carriers', says: 'An air base that sails. Five squadrons can fly from it. Never send it alone.' }
};
export const LINES = Object.keys(UNITS);
// Land forces at the coast take ship by themselves: slower, soft, and unable to fight until they are ashore.
export const AFLOAT = { hp: 1, speed: 1.6, soft: 2.2, boards: 4 };
// Missiles are stock, not units: made at a missile complex, launched once.
export const MISSILES = {
    cruise: { name: 'Cruise missile', cost: { money: .25, steel: 1, chips: 2 }, days: 4, hit: 110, splash: .5, reach: 70, speed: 9, alt: .6, eludes: .25, says: 'Low, precise, for one building or ship.' },
    ballistic: { name: 'Ballistic missile', cost: { money: .6, steel: 2, chips: 3 }, days: 7, hit: 220, splash: 1.1, reach: 160, speed: 22, alt: 14, eludes: .5, needs: 'rocketry', says: 'Fast and hard to stop. For bases and plants.' },
    nuke: { name: 'Nuclear missile', cost: { money: 5, steel: 4, chips: 10, uranium: 14 }, days: 60, hit: 2600, splash: 3.6, reach: 900, speed: 26, alt: 40, eludes: .55, needs: 'warheads', says: 'Destroys a city and everything near it. The whole world will turn on whoever fires first.' }
};

// ---- Buildings. `on`: land, coast, sea, or a deposit (then `digs` says what it can stand on). `size` is its radius. `makes` and `takes` a day; `power` made (+) or used (-).
export const BUILDINGS = {
    farm: { name: 'Farmland', group: 'supply', on: 'land', cost: { money: .20 }, days: 8, hp: 80, size: .7, makes: { food: 2.6 }, power: -.2, says: 'Best on fertile plains; deserts and cold land give little.' },
    well: { name: 'Oil field', group: 'supply', on: 'deposit', digs: ['oil'], cost: { money: .6, steel: 6 }, days: 14, hp: 120, size: .6, makes: { oil: 2.2 }, power: -.6, says: 'Pumps crude oil. At sea it stands as a rig.' },
    gasfield: { name: 'Gas field', group: 'supply', on: 'deposit', digs: ['gas'], cost: { money: .5, steel: 5 }, days: 12, hp: 120, size: .6, makes: { gas: 2.4 }, power: -.4, says: 'Natural gas for power stations and export.' },
    mine: { name: 'Mine', group: 'supply', on: 'deposit', digs: ['coal', 'iron', 'uranium', 'rare'], cost: { money: .5, steel: 5 }, days: 14, hp: 150, size: .7, makes: { coal: 2.6, iron: 2.4, uranium: .25, rare: .5 }, power: -.8, says: 'Digs whatever lies there: coal, iron, uranium or rare earths.' },
    refinery: { name: 'Oil refinery', group: 'industry', on: 'land', cost: { money: .9, steel: 10 }, days: 18, hp: 160, size: .65, makes: { fuel: 2.4 }, takes: { oil: 2 }, power: -1.4, says: 'Turns crude oil into fuel. Burns fiercely when hit.' },
    steelworks: { name: 'Steelworks', group: 'industry', on: 'land', cost: { money: .8, steel: 8 }, days: 18, hp: 200, size: .7, makes: { steel: 2.2 }, takes: { iron: 1.8, coal: 1.2 }, power: -1.8, says: 'Iron ore and coal in, steel out.' },
    fab: { name: 'Electronics plant', group: 'industry', on: 'land', cost: { money: 2.2, steel: 10 }, days: 28, hp: 140, size: .65, makes: { chips: .9 }, takes: { rare: .45 }, power: -3, says: 'Chips, sensors and guidance. Slow to build and easy to break.' },
    coalplant: { name: 'Coal power station', group: 'power', on: 'land', cost: { money: .6, steel: 6 }, days: 14, hp: 160, size: .6, takes: { coal: 1.1 }, power: 9, says: 'Cheap power, as long as the coal comes.' },
    gasplant: { name: 'Gas power station', group: 'power', on: 'land', cost: { money: .7, steel: 6 }, days: 12, hp: 150, size: .55, takes: { gas: 1 }, power: 10, says: 'Clean enough and quick to build.' },
    nuclear: { name: 'Nuclear power station', group: 'power', on: 'land', cost: { money: 4, steel: 24, chips: 6 }, days: 45, hp: 300, size: .7, takes: { uranium: .05 }, power: 34, needs: 'reactors', says: 'Huge power from very little fuel. A disaster if it is destroyed.' },
    solar: { name: 'Solar farm', group: 'power', on: 'land', cost: { money: .8, chips: 2 }, days: 10, hp: 60, size: .7, power: 5, needs: 'renewables', says: 'No fuel at all. Best where the sun is strong.' },
    wind: { name: 'Wind farm', group: 'power', on: 'land', cost: { money: .9, steel: 5 }, days: 10, hp: 70, size: .7, power: 5, needs: 'renewables', says: 'No fuel at all. Best on coasts and in the north.' },
    base: { name: 'Army base', group: 'forces', on: 'land', cost: { money: .5, steel: 4 }, days: 10, hp: 220, size: .7, power: -.5, trains: ['infantry', 'special'], says: 'Trains soldiers and supplies those nearby.', supply: 9 },
    works: { name: 'Arms factory', group: 'forces', on: 'land', cost: { money: 1.4, steel: 12 }, days: 20, hp: 240, size: .7, power: -2, trains: ['mech', 'tank', 'artillery', 'rockets', 'sam'], says: 'Builds fighting vehicles, guns and air defence.' },
    airbase: { name: 'Air base', group: 'forces', on: 'land', cost: { money: 1.6, steel: 12, chips: 2 }, days: 20, hp: 260, size: .9, power: -1.5, trains: ['uav', 'heli', 'fighter', 'strike', 'bomber'], holds: 8, sight: 12, says: 'Builds aircraft and keeps eight squadrons.' },
    port: { name: 'Naval base', group: 'forces', on: 'coast', cost: { money: 1.6, steel: 16 }, days: 22, hp: 300, size: .9, power: -1.2, trains: ['corvette', 'destroyer', 'submarine', 'carrier'], supply: 9, trade: .25, says: 'Builds and repairs ships, and carries trade by sea.' },
    silo: { name: 'Missile complex', group: 'forces', on: 'land', cost: { money: 2.2, steel: 14, chips: 8 }, days: 30, hp: 360, size: .7, power: -2, arms: ['cruise', 'ballistic', 'nuke'], holds: 6, says: 'Makes missiles and keeps up to six ready.' },
    battery: { name: 'Air and missile defence', group: 'defence', on: 'land', cost: { money: 1.4, steel: 6, chips: 7 }, days: 16, hp: 200, size: .5, power: -1.2, hit: { air: 55 }, range: 8, cool: 16, sight: 12, stops: .6, says: 'Shoots down aircraft, and most missiles within reach.' },
    bunker: { name: 'Fortifications', group: 'defence', on: 'land', cost: { money: .5, steel: 8 }, days: 10, hp: 420, size: .5, hit: { soft: 16, armour: 18 }, range: 2, cool: 11, sight: 4, says: 'Trenches, bunkers and guns to hold a border or a city.' },
    radar: { name: 'Radar station', group: 'defence', on: 'land', cost: { money: .6, steel: 3, chips: 4 }, days: 9, hp: 90, size: .45, power: -.8, sight: 24, finds: 1, says: 'Sees far, and picks up stealth twice as early.' },
    depot: { name: 'Supply depot', group: 'defence', on: 'land', cost: { money: .3, steel: 3 }, days: 6, hp: 140, size: .5, supply: 10, says: 'Keeps an army fed, fuelled and repaired far from home.' },
    lab: { name: 'Research centre', group: 'state', on: 'land', cost: { money: 1.8, steel: 5, chips: 5 }, days: 22, hp: 120, size: .6, power: -2, study: 1, says: 'New technology. Each one after the first helps a little less.' }
};
export const GROUPS = { supply: 'Resources', industry: 'Industry', power: 'Power', forces: 'Forces', defence: 'Defence', state: 'State' };
export const SELL = .4;                        // the share of its price you get back for a building you take down

// ---- Research. `days` with one research centre. `gives` changes numbers by a factor; `opens` is what now can be made (named by `needs` above).
export const TECHS = {
    efficiency: { name: 'Efficient industry', branch: 'economy', tier: 1, days: 40, cost: { money: 1.5 }, gives: { made: 1.15 }, says: 'Factories make 15% more.' },
    farming: { name: 'Precision farming', branch: 'economy', tier: 1, days: 35, cost: { money: 1 }, gives: { food: 1.25 }, says: 'Farms give 25% more.' },
    renewables: { name: 'Renewable energy', branch: 'economy', tier: 1, days: 40, cost: { money: 1.5, chips: 4 }, says: 'Opens solar and wind farms.' },
    drilling: { name: 'Deep drilling', branch: 'economy', tier: 2, after: 'efficiency', days: 50, cost: { money: 2 }, gives: { raw: 1.2 }, says: 'Wells and mines give 20% more.' },
    reactors: { name: 'Nuclear power', branch: 'economy', tier: 2, after: 'renewables', days: 70, cost: { money: 3, chips: 6 }, says: 'Opens nuclear power stations.' },
    automation: { name: 'Automation', branch: 'economy', tier: 3, after: 'drilling', days: 90, cost: { money: 4, chips: 14 }, gives: { made: 1.2, train: 1.2 }, says: 'Factories make 20% more, and forces are ready 20% sooner.' },
    recon: { name: 'Satellite reconnaissance', branch: 'land', tier: 1, days: 40, cost: { money: 1.5, chips: 4 }, gives: { sight: 1.25 }, says: 'Everyone sees 25% further. Opens special forces.' },
    armour: { name: 'Composite armour', branch: 'land', tier: 1, days: 45, cost: { money: 2, steel: 12 }, gives: { 'hp.armour': 1.18 }, says: 'Vehicles stand 18% more.' },
    rocketry: { name: 'Guided rockets', branch: 'land', tier: 2, after: 'recon', days: 60, cost: { money: 3, chips: 8 }, says: 'Opens rocket artillery and ballistic missiles.' },
    netwar: { name: 'Networked warfare', branch: 'land', tier: 2, after: 'armour', days: 65, cost: { money: 3, chips: 10 }, gives: { 'hit.land': 1.15 }, says: 'Ground forces hit 15% harder.' },
    active: { name: 'Active protection', branch: 'land', tier: 3, after: 'netwar', days: 85, cost: { money: 4, chips: 14 }, gives: { 'hp.armour': 1.2 }, says: 'Vehicles stand 20% more.' },
    drones: { name: 'Combat drones', branch: 'air', tier: 1, days: 45, cost: { money: 2, chips: 6 }, says: 'Opens combat drones.' },
    sonar: { name: 'Quiet submarines', branch: 'air', tier: 1, days: 50, cost: { money: 2.5, chips: 6 }, says: 'Opens attack submarines.' },
    precision: { name: 'Precision weapons', branch: 'air', tier: 2, after: 'drones', days: 60, cost: { money: 3, chips: 10 }, gives: { 'hit.air': 1.18, 'hit.sea': 1.12 }, says: 'Aircraft hit 18% harder, ships 12%.' },
    carriers: { name: 'Carrier groups', branch: 'air', tier: 2, after: 'sonar', days: 75, cost: { money: 4, steel: 30, chips: 8 }, says: 'Opens aircraft carriers.' },
    stealth: { name: 'Stealth', branch: 'air', tier: 3, after: 'precision', days: 95, cost: { money: 6, chips: 20 }, says: 'Opens stealth bombers.' },
    shield: { name: 'Missile defence', branch: 'strategic', tier: 1, days: 55, cost: { money: 3, chips: 10 }, gives: { stops: 1.3 }, says: 'Defences stop 30% more missiles.' },
    cyber: { name: 'Cyber command', branch: 'strategic', tier: 2, after: 'shield', days: 70, cost: { money: 3, chips: 12 }, gives: { spy: 1.5 }, says: 'Agents abroad do half as well again, and yours are harder to catch.' },
    warheads: { name: 'Nuclear warheads', branch: 'strategic', tier: 3, after: 'cyber', days: 140, cost: { money: 10, uranium: 20, chips: 20 }, says: 'Opens nuclear missiles. Every other country will take notice.' }
};
export const BRANCHES = { economy: 'Economy', land: 'Land forces', air: 'Air and sea', strategic: 'Strategic' };

// ---- Between countries. Opinion runs from -100 to 100, and each side has its own.
export const PACTS = {
    trade: { name: 'Trade agreement', says: 'Both earn more, and buy from each other at a better price.', least: -5 },
    calm: { name: 'Non-aggression pact', says: 'Neither may attack. Breaking it is remembered for years.', least: 0 },
    transit: { name: 'Military access', says: 'Your forces may cross each other’s land and use each other’s supplies.', least: 20 },
    ally: { name: 'Defence alliance', says: 'An attack on one is an attack on both. You see what your ally sees.', least: 45 }
};
export const TRUCE = 180, OPINION = { war: -60, broke: -45, nuke: -70, capital: -20, city: -8, gift: 12, trade: 8, ally: 25, sanction: -25, foe: 10, demand: -15, near: -6 };
// Smaller things that count towards an opinion while they last. `growth` is for each hundredth of the world's might a country has gained beyond a fair margin.
export const FEELING = { calm: 5, transit: 6, foeOfAlly: -14, friendOfFoe: -12, city: -8, most: 40, growth: -2.4, close: 60 };
// What countries remember of each other: how strongly at first, after how many days half of it has faded, and what the rest of the world makes of it.
export const MEMORY = {
    war: { by: -30, half: 300 }, attack: { by: -15, half: 420, all: -9 }, broke: { by: -45, half: 520, all: -14 }, city: { by: -8, half: 260 }, capital: { by: -20, half: 420 },
    nuked: { by: -30, half: 900 }, nuke: { by: 0, half: 800, all: -70 }, gift: { by: 12, half: 220, most: 36 }, aid: { by: 24, half: 520, all: 2 }, left: { by: -28, half: 420, all: -7 },
    demand: { by: -15, half: 260 }, bluff: { by: 0, half: 300, all: -5 }, sanction: { by: -8, half: 160 }, refused: { by: -3, half: 60 }, ended: { by: -8, half: 150 }, mercy: { by: 16, half: 380 },
    incident: { by: -14, half: 300, most: 42 }, thaw: { by: 9, half: 260, most: 24 }
};
// Leagues of today's world: what membership is worth between two members, and which agreements they start with.
export const BLOCS = {
    NATO: { by: 18, pacts: ['ally', 'trade'] }, EU: { by: 16, pacts: ['trade', 'transit'] }, G7: { by: 8, pacts: ['trade'] }, BRICS: { by: 10, pacts: ['trade'] }, CSTO: { by: 18, pacts: ['ally', 'trade'] }, SCO: { by: 6, pacts: ['calm'] },
    ASEAN: { by: 12, pacts: ['trade', 'calm'] }, GCC: { by: 16, pacts: ['ally', 'trade'] }, AU: { by: 5, pacts: [] }, ECOWAS: { by: 8, pacts: ['trade'] }, MERCOSUR: { by: 12, pacts: ['trade', 'calm'] }, USMCA: { by: 8, pacts: ['trade'] },
    AL: { by: 7, pacts: [] }, OPEC: { by: 5, pacts: [] }, ANZUS: { by: 18, pacts: ['ally', 'trade'] }, AUKUS: { by: 12, pacts: ['ally'] }, QUAD: { by: 8, pacts: [] }, CPTPP: { by: 5, pacts: ['trade'] }, CIS: { by: 6, pacts: ['trade'] }, SAARC: { by: 3, pacts: [] }
};
export const RIVAL_BLOCS = { 'CSTO-NATO': -16, 'BRICS-G7': -4 };
// How a country behaves when a computer leads it. `dare`: the odds it wants before a war (lower is bolder), `arms`: the share of its spending on forces, `trust`: how it takes to others.
export const KINDS = {
    cautious: { name: 'Cautious', says: 'Slow to fight, quick to look for friends.', dare: 2.6, arms: .8, trust: 3, greed: .4 },
    trader: { name: 'Merchant', says: 'Would rather buy than take.', dare: 2.9, arms: .7, trust: 6, greed: .25 },
    steady: { name: 'Steady', says: 'Keeps its word, and a balanced army.', dare: 2.1, arms: 1, trust: 2, greed: .6 },
    proud: { name: 'Proud', says: 'Gives nothing up and forgets nothing.', dare: 1.8, arms: 1.15, trust: -3, greed: .75 },
    expander: { name: 'Ambitious', says: 'Watches its neighbours for weakness.', dare: 1.5, arms: 1.25, trust: -2, greed: 1.3 }
};
export const STANDING = [[-60, 'Hostile'], [-20, 'Tense'], [20, 'Neutral'], [55, 'Friendly'], [101, 'Trusted']];

// ---- Rules of thumb used all over.
export const CITY = { hold: 100, take: 7, ring: 1.6, heal: 1.2, calm: 60, supply: 7, sight: 5, share: .30 };   // `take` a day for each point of `takes` standing in the ring; a city falls at `hold`
export const TAX = [{ name: 'Low', money: .75, calm: 8 }, { name: 'Normal', money: 1, calm: 0 }, { name: 'High', money: 1.3, calm: -10 }, { name: 'War tax', money: 1.6, calm: -24 }];
export const GROUND = { plain: { cover: 1, slow: 1 }, city: { cover: .55, slow: 1 }, forest: { cover: .75, slow: 1.35 }, hills: { cover: .8, slow: 1.5 }, peaks: { cover: .7, slow: 2.6 }, desert: { cover: 1.05, slow: 1.15 }, ice: { cover: 1, slow: 1.7 } };   // cover: the share of damage soft forces still take
export const RANKS = [0, 120, 320, 700], RANK_GAIN = .1;     // damage dealt to rise a rank, and what each rank adds
export const LEVELS = {
    calm: { name: 'Calm', says: 'Rivals build slowly and seldom start a war.', pace: .7, nerve: .5, gift: 1.25 },
    fair: { name: 'Realistic', says: 'Everyone plays by the same rules as you.', pace: 1, nerve: 1, gift: 1 },
    harsh: { name: 'Harsh', says: 'Rivals waste nothing and see weakness quickly.', pace: 1.15, nerve: 1.35, gift: 1 }
};
// ---- How a country lives. All of it a day. [a, b] stands for a * x ^ b, which brings big and small countries closer together.
export const LIFE = {
    tax: [.0024, .6],                          // billions, out of the real economy in billions; shared over the cities by what each adds
    eats: [.30, .6], serve: [.030, .6],        // food, and thousands who join up, out of the real population in millions
    most: [50, 4.5],                           // thousands waiting to serve at most: 50, and 4.5 * people ^ .6
    soil: [.3, .8],                            // the share of its food a country grows by itself: on the worst soil, and this much more on the best
    fuel: .9, power: 1.2, spare: 3,            // fuel for each billion of tax; power for each step of a city's size above 2; what small stations give everyone
    hoard: [60, .015],                         // money beyond so many days of taxes is not left lying: this share of it goes a day
    running: .003, ration: .03, grow: .0004, grown: [.6, 2]   // what a finished building costs a day, as a share of its price; food for a brigade; how fast a calm city grows, and how small and big it can get beside today
};
// What moves a city's calm. It drifts to CITY.calm with these added; below `riot` people rise, by this `chance` a day, for so many `days`.
export const MOOD = { nature: .15, food: -45, power: -25, fuel: -8, money: -15, weary: -20, held: -34, healed: 500, guard: 4, guards: 16, siege: -14, pact: 1, pacts: 6, drift: 1.2, riot: 15, chance: .04, days: 30 };
// The world market: what is lost between buying and selling, how much a country can ship a day, how many a day move the price by a tenth, and how far it can go.
export const TRADE = {
    spread: .2, room: [10, 45], cut: .7, back: .05, least: .35, most: 3, barred: [.9, 1.5], pact: .4, half: 6,
    depth: { food: 80, oil: 32, gas: 28, coal: 36, iron: 36, uranium: 2, rare: 6, fuel: 24, steel: 28, chips: 8 }
};
export const SUPPLY = { out: .05, back: .25, low: .35, slow: .6, hit: .6, loss: .012, least: .2 };      // how fast supplies run out and come back; under `low` a force is slower, hits less, and at none it wastes away
export const MEND = { wait: 5, field: .015, base: .05, air: .09, port: .07, building: .02, after: 10 }; // the share of full strength that comes back in a day, some days after the last hit
export const FLY = { gas: 2.6, circle: .4, rest: 4, scramble: 15, guard: 12, turn: .5, ring: 1.6 };     // tiles in the tank for each tile of reach, fuel burnt while circling, days between flights, how far those at home go out by themselves
export const SHOTS = { gun: 26, shell: 11, rocket: 14, sam: 18, bomb: 12, torpedo: 4 };                  // tiles a day
export const CHASE = 3, WEARY = { war: .035, lost: .5, city: 5, back: .12 }, DODGE = .3;                 // how far a free force leaves its post; tired of war: a day, a unit, a city, and a day of peace; the chance a missile misses an aircraft
export const NUKE = { dead: .45, ruin: .85, heal: .0010, calm: -45, near: 2.2, waste: 120 };             // the share of people who die, how much of the city goes, how fast it is rebuilt, how long the ground around stays deadly (days)
export const LIMITS = { units: 1000, war: 1150, own: 130, buildings: 1800, ownBuildings: 110, queue: 12, orders: 16, reach: 10, gap: .95, town: .5 };   // `units`: from this many in the world on, computers in peace raise no more, and from `war` on none do; `reach`: how far from a city you may build, and `town`: how much of its middle stays free
export const FALLEN = .6;                      // a country that has lost its capital and this share of its cities gives up
// ---- The first day. How many forces a country has comes from its strength (`arms`, 0 to 100), what kinds from these shares; what it knows, from its strength and wealth.
export const START = {
    thrift: .4,                               // a country’s army costs it at most this share of its taxes on the first day: where people earn little, soldiers do too
    stock: [.35, .9, 2],                       // the share of GOODS.start: a and b * its economy, c at most
    forces: [4, .22], minor: [1, 12, 26, 42],  // for the big countries a + b * arms; the others get one more force at each of these
    mix: { infantry: .20, mech: .12, tank: .13, artillery: .07, sam: .07, rockets: .03, fighter: .11, strike: .07, heli: .05, uav: .03, bomber: .03, destroyer: .08, corvette: .05, submarine: .05, carrier: .06 },
    knows: { recon: 25, armour: 35, drones: 40, rocketry: 42, sonar: 42, shield: 56, precision: 60, netwar: 66, carriers: 58, cyber: 82, stealth: 90 },        // from this strength on
    skilled: { efficiency: 75, farming: 66, renewables: 60 }, atoms: 1700                                                                                      // from this skill (`tech`, 0 to 100), and nuclear power from this economy (billions)
};
// The ways a game can end well: hold this share of the world's cities by yourself, or together with your allies.
export const VICTORY = { alone: .40, together: .65 };
