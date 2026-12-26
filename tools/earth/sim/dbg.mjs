import { D, G, N, W, away, game, run, sim, spawn, spec, world } from './help.mjs';
import { route } from '/home/user/ariaushani.github.io/play/earth/nav.js';
const { command, find, step } = sim, DEU = N('DEU'), FRA = N('FRA'), xyz = o => [o.x, o.y, o.z], cap = p => world.nations[p].capital, ll = p => `${G.latOf(p).toFixed(2)},${G.lonOf(p).toFixed(2)}`;
const s = game(); s.pacts = {}; W.relate(s); const paris = s.cities[cap(FRA)], berlin = s.cities[cap(DEU)]; sim.sign(s, DEU, FRA, 'transit'); const rest = world.nations[DEU].cities.filter(c => c !== cap(DEU)).map(c => s.cities[c]);
console.log(rest.map(c => world.cities[c.i].name + ' ' + ll(xyz(c))));
const L = W.live(s), may = r => W.mayEnter(s, DEU, r);
for (const [a, b] of [[berlin, rest[1]], [rest[1], berlin], [rest[0], paris], [berlin, paris]]) {
  const w = route(world, 'land', a, b, may); console.log(w?.short, w?.map(ll).join(' > ')); const u = spawn(s, DEU, 'mech', xyz(a)); command(s, DEU, { do: 'move', ids: [u.id], ...spec(xyz(b)) }); let was = '';
  for (let i = 0; i < 900 && u.task; i++) { step(s); const t = u.task, now = t ? `leg ${t.leg} of ${t.path?.map(ll).join(' ')} ask ${t.ask} lost ${t.lost} stuck ${t.stuck}` : '-'; if (now !== was) { console.log(s.t, ll(xyz(u)), world.cities[world.regionNear(xyz(u))].name, now); was = now; } } }
