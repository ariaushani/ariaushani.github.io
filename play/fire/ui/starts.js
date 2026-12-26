// The lands a people can begin in. They come from data/earth.js; until that is there, a short list of our own.
let all = []; try { const E = await import('../data/earth.js'); all = E.STARTS ? E.STARTS.map(id => E.LAND[id]).filter(l => l?.start) : E.LANDS.filter(l => l.start); } catch { /* the short list will do */ }
const site = (id, name, start, climate, land, river, coast) => ({ id, name, start, climate, land, river, coast, own: true });
export const LANDS = all.length ? all : [
    site('valley', 'River valley', 'Mild summers, short winters, a slow river. Good for a first game.', 'mild', 'hills', true, false), site('bay', 'Quiet bay', 'Fish all year, and the open sea for later.', 'mild', 'plains', true, true), site('steppe', 'Wide steppe', 'Grass to the horizon, herds, and hard winters.', 'cold', 'steppe', true, false),
    site('hot', 'Warm river', 'Hardly any winter, and little wood.', 'hot', 'plains', true, false), site('desert', 'Desert river', 'Green banks, sand behind them. Every tree counts.', 'desert', 'desert', true, false), site('forest', 'Deep forest', 'All the wood you could ever burn, and rain to go with it.', 'wet', 'forest', true, false)
];
export const SIGNS = { cold: ['winter', 'Hard winters'], mild: ['spring', 'Mild'], dry: ['dry', 'Dry'], hot: ['summer', 'Hot'], wet: ['rain', 'Rain'], desert: ['dry', 'Desert'] };
export const GROUND = { plains: 'plains', forest: 'forest', hills: 'hills', mountains: 'mountains', steppe: 'steppe', desert: 'desert', jungle: 'jungle', tundra: 'tundra' };
