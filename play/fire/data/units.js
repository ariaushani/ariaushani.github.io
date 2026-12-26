// Soldiers of all ages, how they fight, and who leads them. Fixed roles, each good against one other, so that they are learned once.
//
// UNITS[id] = { id, age, role, name, one, power, cost, upkeep (a season), time (seconds in the barracks), tech?: an older idea that also opens it, free?: open as soon as soldiers can be trained, says }
// A unit is open when an idea `opens` it, or `tech` is known, or `free`; a unit that no idea opens is open from its age on.
export const ROLES = {
    line: { name: 'Line', beats: 'fast', says: 'Stands and holds. Riders break on it.', good: 'Good against fast units' },
    shot: { name: 'Shot', beats: 'line', says: 'Hurts from far away. Bad at standing its ground.', good: 'Good against the line' },
    fast: { name: 'Fast', beats: 'shot', says: 'Rides down those who shoot.', good: 'Good against shot' },
    heavy: { name: 'Heavy', beats: 'wall', says: 'Slow and strong. Breaks walls, and the line behind them.', good: 'Halves what walls are worth' },
    ship: { name: 'Ship', beats: 'coast', says: 'Fights at coasts and on rivers, and carries armies over the sea.', good: 'Good against coasts' },
    plane: { name: 'Air', beats: 'heavy', says: 'Sees everything, and strikes what is slow.', good: 'Good against heavy units' },
    missile: { name: 'Missile', beats: 'peace', says: 'Not there to be used. While you have one, few dare to attack.', good: 'Keeps others from attacking' }
};
const WORTH = [4, 10, 22, 48, 100, 210, 400, 750];     // what one ordinary unit is worth in each age
const u = (age, role, name, one, k, cost, says, more = {}) => ({ age, role, name, one, power: Math.round(WORTH[age - 1] * k), cost, upkeep: { coin: [0, .5, .8, 1.2, 1.8, 2.6, 3.6, 4.6][age - 1], food: .5 }, time: 26 + age * 3 + (role === 'heavy' || role === 'ship' ? 14 : 0) + (role === 'missile' ? 40 : 0), says, ...more });
export const UNITS = {
    u_spears: u(2, 'line', 'Spearmen', 'spearman', .8, { wood: 10, cloth: 4, coin: 8 }, 'Farmers with long spears and a week of practice.', { free: true }),
    u_archers: u(2, 'shot', 'Archers', 'archer', .9, { wood: 14, cloth: 4, coin: 9 }, 'The old hunting bow, a hundred of them at once.', { tech: 'bows' }),
    u_spearline: u(2, 'line', 'Shield wall', 'shield bearer', 1.3, { bronze: 9, wood: 6, coin: 10 }, 'Shield beside shield, and bronze in front of it.'),
    u_chariot: u(2, 'fast', 'Chariots', 'chariot', 1.45, { bronze: 10, wood: 18, coin: 14 }, 'Two horses, one driver and one archer.'),
    u_ram: u(2, 'heavy', 'Battering ram', 'ram crew', .7, { wood: 44, coin: 10 }, 'A tree on ropes under a wet roof. Gates do not like it.', { tech: 'walls' }),

    u_footmen: u(3, 'line', 'Iron footmen', 'footman', 1, { iron: 10, wood: 8, coin: 14 }, 'Iron helmets, long shields and a drum.'),
    u_longbow: u(3, 'shot', 'Longbowmen', 'longbowman', 1.05, { wood: 24, cloth: 6, coin: 14 }, 'It takes ten years to learn, and ten breaths to use up the arrows.'),
    u_knight: u(3, 'fast', 'Knights', 'knight', 1.5, { horses: 8, iron: 14, coin: 24 }, 'One rider costs as much as a small village.'),
    u_trebuchet: u(3, 'heavy', 'Trebuchet', 'trebuchet crew', .8, { wood: 60, stone: 20, coin: 18 }, 'Throws a millstone over a wall, and does it again after lunch.'),

    u_musket: u(4, 'line', 'Musketeers', 'musketeer', 1, { iron: 14, powder: 6, coin: 22 }, 'Load, stand, wait, and then all together.'),
    u_fieldgun: u(4, 'shot', 'Field guns', 'gunner', 1.15, { iron: 26, powder: 10, coin: 28 }, 'Six horses pull it, and everybody hears it.'),
    u_dragoon: u(4, 'fast', 'Dragoons', 'dragoon', 1.3, { iron: 12, cloth: 14, coin: 34 }, 'They ride to the battle, and shoot when they get there.'),
    u_mortar: u(4, 'heavy', 'Siege guns', 'siege gunner', .9, { iron: 40, powder: 16, coin: 34 }, 'Short, fat and very patient with walls.'),
    u_warship: u(4, 'ship', 'Ship of the line', 'ship', 1.9, { wood: 120, iron: 24, powder: 12, coin: 60 }, 'Seventy guns, six hundred people and one cook.'),

    u_rifles: u(5, 'line', 'Riflemen', 'rifleman', 1, { steel: 10, wares: 8, coin: 36 }, 'They no longer stand in rows. It took too long to learn that.'),
    u_howitzer: u(5, 'shot', 'Howitzers', 'gun crew', 1.2, { steel: 26, coin: 48 }, 'Shoots over the hill at something only a map can see.'),
    u_armouredcar: u(5, 'fast', 'Armoured cars', 'car', 1.3, { steel: 18, machines: 8, coin: 52 }, 'Quick, loud and hot inside.'),
    u_landship: u(5, 'heavy', 'Land ships', 'land ship', 1.5, { steel: 40, machines: 14, coin: 70 }, 'A steel box that drives over a trench as if it were not there.'),
    u_ironclad: u(5, 'ship', 'Ironclad', 'ironclad', 2.1, { steel: 70, machines: 16, coin: 110 }, 'A fortress with an engine in it.'),
    u_biplane: u(5, 'plane', 'Biplanes', 'biplane', 1.2, { steel: 8, machines: 16, wares: 10, coin: 64 }, 'Wood, cloth, wire and a very brave person.'),

    u_mechanised: u(6, 'line', 'Motor infantry', 'soldier', 1, { steel: 16, oil: 8, coin: 60 }, 'They ride in, get out and hold.'),
    u_rocketgun: u(6, 'shot', 'Rocket guns', 'launcher crew', 1.2, { steel: 22, electronics: 8, coin: 80 }, 'Twelve at once, and then it drives away quickly.'),
    u_gunship: u(6, 'fast', 'Helicopters', 'helicopter', 1.35, { machines: 14, electronics: 10, oil: 12, coin: 110 }, 'Comes from behind the trees, before you hear it.'),
    u_tank: u(6, 'heavy', 'Tanks', 'tank', 1.5, { steel: 50, machines: 14, oil: 14, coin: 120 }, 'Sixty tonnes, and it can turn on the spot.'),
    u_carrier: u(6, 'ship', 'Aircraft carrier', 'carrier', 2.4, { steel: 140, electronics: 24, oil: 40, coin: 260 }, 'A small city that can be wherever there is water.'),
    u_jet: u(6, 'plane', 'Jets', 'jet', 1.5, { machines: 20, electronics: 14, oil: 18, coin: 140 }, 'It is gone before its noise arrives.'),
    u_missile: u(6, 'missile', 'Missile', 'crew', 1, { uranium: 12, electronics: 20, coin: 220 }, 'The only weapon whose whole use is that nobody uses it.'),

    u_exo: u(7, 'line', 'Exo infantry', 'soldier', 1, { alloys: 12, electronics: 10, coin: 100 }, 'A suit that carries you, and you carry the rest.'),
    u_railgun: u(7, 'shot', 'Rail guns', 'gun crew', 1.2, { alloys: 20, electronics: 16, coin: 130 }, 'No powder, only a great deal of electricity.'),
    u_drones: u(7, 'fast', 'Drones', 'pilot', 1.35, { alloys: 10, electronics: 22, coin: 130 }, 'A thousand small ones are worse than one big one.'),
    u_walker: u(7, 'heavy', 'Walkers', 'walker', 1.5, { alloys: 40, electronics: 20, coin: 180 }, 'Goes where wheels cannot.'),
    u_submarine: u(7, 'ship', 'Submarine', 'submarine', 2.2, { alloys: 80, uranium: 8, electronics: 26, coin: 280 }, 'It has been there the whole time.'),
    u_stealth: u(7, 'plane', 'Silent wings', 'aircraft', 1.6, { alloys: 36, electronics: 30, coin: 240 }, 'On the screen it is the size of a bee.'),
    u_shield: u(7, 'missile', 'Missile shield', 'crew', 1.1, { alloys: 30, electronics: 40, coin: 280 }, 'Hits a bullet with a bullet. Mostly.'),

    u_sentinel: u(8, 'line', 'Sentinels', 'sentinel', 1, { alloys: 20, electronics: 20, coin: 150 }, 'They do not sleep, and they always ask first.'),
    u_lance: u(8, 'shot', 'Light lances', 'lance', 1.2, { alloys: 26, electronics: 30, coin: 190 }, 'Quicker than anything, because it is light.'),
    u_swarm: u(8, 'fast', 'Swarms', 'swarm', 1.35, { alloys: 14, electronics: 36, coin: 190 }, 'It has no front and no back.'),
    u_colossus: u(8, 'heavy', 'Colossus', 'colossus', 1.6, { alloys: 60, electronics: 30, coin: 260 }, 'Built for low gravity, and still not light.'),
    u_orbiter: u(8, 'plane', 'Orbit wings', 'wing', 1.8, { alloys: 50, fuel: 20, electronics: 30, coin: 320 }, 'Up there, everything is close.')
};
for (const id in UNITS) UNITS[id].id = id;
// What bandits and peoples fight with: the free or oldest units of each role.
export const HOSTS = { 1: ['u_spears'], 2: ['u_spears', 'u_archers', 'u_spearline', 'u_chariot'], 3: ['u_footmen', 'u_longbow', 'u_knight'], 4: ['u_musket', 'u_fieldgun', 'u_dragoon'], 5: ['u_rifles', 'u_howitzer', 'u_armouredcar', 'u_landship'], 6: ['u_mechanised', 'u_rocketgun', 'u_gunship', 'u_tank'], 7: ['u_exo', 'u_railgun', 'u_drones', 'u_walker'], 8: ['u_sentinel', 'u_lance', 'u_swarm', 'u_colossus'] };

// Three ways to fight a battle. `by` changes our strength; `lose` how many soldiers it costs (1 is usual); `wants` names a role that makes it better, and `fears` one of theirs that makes it worse.
export const TACTICS = {
    hold: { name: 'Hold the ground', says: 'Let them come. Fewer losses, and a smaller victory.', by: 0, lose: .7, wants: 'line', fears: 'shot', spoils: .7, ages: [1, 8], home: .06 },
    charge: { name: 'Straight at them', says: 'Quick and costly. Best when you are stronger.', by: .06, lose: 1.3, wants: 'heavy', fears: 'line', spoils: 1.2, ages: [1, 8] },
    circle: { name: 'Round the side', says: 'Riders go the long way round. Wonderful, when it works.', by: 0, lose: 1, wants: 'fast', fears: 'fast', spoils: 1.3, ages: [1, 8] },
    shoot: { name: 'Shoot first', says: 'Keep them far away for as long as you can.', by: 0, lose: .85, wants: 'shot', fears: 'fast', spoils: .9, ages: [2, 8] },
    night: { name: 'Go at night', says: 'Good for the weaker side, and nobody can say how it will end.', by: .1, lose: 1.1, wants: 'fast', fears: 'line', spoils: 1, ages: [2, 8], wild: true },
    surround: { name: 'Surround the walls', says: 'No storming. You wait until they are hungry. It takes two seasons.', by: .25, lose: .35, wants: 'line', fears: 'fast', spoils: .8, ages: [2, 8], siege: true }
};
export const LEADERS = { careful: { name: 'Careful', says: 'Loses fewer people.', lose: -.2 }, bold: { name: 'Bold', says: 'Attacks a little better.', attack: .1 }, stubborn: { name: 'Stubborn', says: 'Defends a little better.', defend: .1 }, loved: { name: 'Loved', says: 'The army keeps its spirits.', spirit: 15 }, quick: { name: 'Quick', says: 'Marches a third faster.', speed: .33 } };
export const LEADERNAMES = ['Tovik', 'Marren', 'Isholde', 'Keldra', 'Orrin Tall', 'Bram the Quiet', 'Vessa', 'Hald', 'Yorra', 'Dunmor', 'Sefra', 'Ulf Redhand', 'Annek', 'Corwyth', 'Maelis', 'Tarn', 'Ilka', 'Gorrel', 'Nessa Longstride', 'Rook'];
export const ARMYNAMES = ['First Spears', 'River Guard', 'Hill Company', 'Old Shields', 'North Watch', 'Dawn Company', 'Red Banner', 'Long March', 'Winter Guard', 'Star Company', 'Far Watch', 'Last Light'];
// Who is there, in words: groups of the same kind count as one.
export const troops = units => { const n = {}; for (const u of units || []) if (u.n > 0) n[u.kind] = (n[u.kind] || 0) + u.n; return Object.entries(n).map(([k, n]) => `${n} ${(n === 1 ? UNITS[k]?.one : UNITS[k]?.name.replace(/^[A-Z](?![A-Z])/, c => c.toLowerCase())) || ''}`).join(', '); };
