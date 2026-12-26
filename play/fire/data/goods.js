// What the people keep in store. `ages`: the first and last age it is counted in; `into`: what a store of it becomes when it goes out of use, and how much of it.
export const GOODS = {
    food: { name: 'Food', ages: [1, 8], color: '#e6b655', says: 'Everyone eats 1 a season.' },
    wood: { name: 'Wood', ages: [1, 4], into: ['materials', 1], color: '#b0824f', says: 'For building, and for fires in winter.' },
    stone: { name: 'Stone', ages: [1, 4], into: ['materials', 1], color: '#a3a7ad', says: 'For tools and for buildings that last.' },
    hides: { name: 'Hides', ages: [1, 1], into: ['cloth', 1], color: '#b98558', says: 'From hunting. For tents and warm clothes.' },
    bricks: { name: 'Bricks', ages: [2, 2], into: ['stone', 1], color: '#c26a4d', says: 'Clay baked in a kiln. For city buildings.' },
    bronze: { name: 'Bronze', ages: [2, 2], into: ['iron', 1], color: '#c98f4a', says: 'Copper and a little tin. For good tools and weapons.' },
    cloth: { name: 'Cloth', ages: [2, 4], into: ['wares', 1], color: '#d9cbb0', says: 'Wool and flax, woven. People like it, and so do traders.' },
    coin: { name: 'Coin', ages: [2, 8], color: '#f0c04a', says: 'From trade and taxes. Pays for most things in time.' },
    iron: { name: 'Iron', ages: [3, 4], into: ['steel', 1], color: '#8c96a5', says: 'Harder than bronze, and there is more of it.' },
    tools: { name: 'Tools', ages: [3, 3], into: ['iron', 1], color: '#b7a07a', says: 'Made by smiths. Workers with tools get more done.' },
    horses: { name: 'Horses', ages: [3, 3], into: ['food', 4], color: '#9a6b45', says: 'For ploughs, messengers and knights.' },
    books: { name: 'Books', ages: [4, 4], into: ['coin', 3], color: '#8f6fc2', says: 'Printed. Every great idea of this age needs some.' },
    powder: { name: 'Gunpowder', ages: [4, 4], into: ['steel', 1], color: '#6f7480', says: 'For cannon, and for blasting rock.' },
    luxury: { name: 'Luxuries', ages: [3, 5], into: ['wares', 2], color: '#d87b9c', says: 'Spice, silk, sugar, tea. Only from far lands.' },
    materials: { name: 'Materials', ages: [5, 8], color: '#b4b5b0', says: 'Timber, brick, cement and glass in one.' },
    coal: { name: 'Coal', ages: [5, 6], into: ['materials', 1], color: '#59616f', says: 'Feeds steelworks, trains and power stations.' },
    steel: { name: 'Steel', ages: [5, 6], into: ['alloys', 1], color: '#a3adba', says: 'Iron and coal. For rails, ships and towers.' },
    machines: { name: 'Machines', ages: [5, 6], into: ['electronics', 1], color: '#7fb0c9', says: 'Built from steel. They do the work of many hands.' },
    wares: { name: 'Wares', ages: [5, 8], color: '#e08d5b', says: 'Everything people want in their homes.' },
    oil: { name: 'Oil', ages: [6, 6], into: ['fuel', 1], color: '#4b4a63', says: 'For cars, planes and plastics.' },
    electronics: { name: 'Electronics', ages: [6, 8], color: '#59c9b4', says: 'Chips and circuits. Nothing modern runs without them.' },
    uranium: { name: 'Uranium', ages: [6, 8], color: '#9bd45a', says: 'A little gives a great deal of power, or a bomb.' },
    alloys: { name: 'Alloys', ages: [7, 8], color: '#cdd7e4', says: 'Light and strong. Rockets are made of them.' },
    fuel: { name: 'Rocket fuel', ages: [7, 8], color: '#ff9b6a', says: 'Every tonne you launch needs many tonnes of it.' },
    ice: { name: 'Ice', ages: [8, 8], color: '#a9dcf5', says: 'Water, air and fuel, once it is melted and split.' },
    helium: { name: 'Helium-3', ages: [8, 8], color: '#d6b8ff', says: 'Rare on Earth. Fuel for fusion.' }
};
export const inAge = (g, age) => GOODS[g].ages[0] <= age && age <= GOODS[g].ages[1];
export const goodsOf = age => Object.keys(GOODS).filter(g => inAge(g, age));
// What a good of an older age is counted as now: wood is 'materials' from the fifth age on. → [good, how much of it]
export function nowGood(g, age) { let k = 1; while (GOODS[g].ages[1] < age && GOODS[g].into) { const [to, n] = GOODS[g].into; k *= n; g = to; } return [g, k]; }
export function nowGoods(list, age) { const out = {}; for (const g in list || {}) { const [to, k] = nowGood(g, age); out[to] = (out[to] || 0) + list[g] * k; } return out; }
