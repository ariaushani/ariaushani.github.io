import { sim, world, N, run, whole } from './help.mjs';
let t = performance.now(); const state = sim.newGame({ world, me: 'DEU', seed: 7 }); console.log('new', Math.round(performance.now() - t), 'ms', state.units.length, state.buildings.length, sim.save(state).length);
const list = ['USA', 'DEU', 'IND', 'NGA', 'CHN', 'SGP', 'JPN', 'RUS', 'SAU', 'EGY', 'POL', 'LUX'], round = (k, v) => typeof v === 'number' ? Math.round(v * 10) / 10 : v;
for (const c of list) { const n = state.nations[N(c)]; const kinds = {}; for (const b of sim.buildingsOf(state, n.i)) kinds[b.type] = (kinds[b.type] || 0) + 1; const u = {}; for (const b of sim.unitsOf(state, n.i)) u[b.line] = (u[b.line] || 0) + 1; console.log(c, n.worth.toFixed(3), JSON.stringify(kinds), JSON.stringify(u), JSON.stringify(n.trade), JSON.stringify(n.power, round), 'net', JSON.stringify(n.net, round)); }
t = performance.now(); run(state, 600); console.log('step', ((performance.now() - t) / 600).toFixed(3));
for (const c of list) { const n = state.nations[N(c)]; console.log(c, JSON.stringify(n.stock, round), JSON.stringify(n.short), state.cities.filter(c => c.owner === n.i).map(c => Math.round(c.calm)).join(' ')); }
console.log(whole(state));
