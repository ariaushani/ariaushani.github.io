// A nuclear power with its back to the wall: everybody attacks it, and we see whether the last weapon is used, by whom, and what the world does then.
import { start, run, code, at, sim, world, T } from './play.mjs';
const [seed = 1, who = 'RUS', mood = 2] = process.argv.slice(2), g = start(+seed), s = g.state, p = at(who); run(g, 60); const m = g.minds.find(m => m.p === p); m.nuclear = +mood;
for (const c of ['POL', 'JPN', 'KAZ', 'UKR', 'FIN']) if (at(c) !== p) sim.command(s, at(c), { do: 'talk', to: p, act: 'war' });
let nukes = 0; run(g, 400, s => { for (const e of s.events) { if (e.kind === 'nuke') { nukes++; console.log(Math.round(s.t / 10), 'NUKE by', code(e.by), world.cities[e.city]?.name, 'dead', e.dead?.toFixed?.(1)); } if (e.kind === 'news' && /taken|uclear|sanction|peace|fallen/.test(e.text)) console.log(Math.round(s.t / 10), e.text); } });
console.log('nukes', nukes, 'left', JSON.stringify(s.nations[p].missiles), 'tension', s.tension, 'score', s.nations[p].alive);
