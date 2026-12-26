import { N, game, sim, world } from './help.mjs';
let t = performance.now(); const s = game(); console.log(Math.round(performance.now() - t), 'ms', s.units.length, s.buildings.length); for (const n of s.nations) if (n.power.share < 1) console.log(world.nations[n.i].code, n.power, sim.buildingsOf(s, n.i).map(b => b.type).join());
