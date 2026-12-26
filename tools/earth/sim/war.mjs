// Every kind against every kind for the same money, in the open and elsewhere. node war.mjs [land|town|air|sea]. A number is what the row destroyed for what it lost (in money): 2 = twice as much.
import { D, G, N, W, away, field, game, sim, spawn, spec, world } from './help.mjs';
import { nearestDry, nearestSea } from '/home/user/ariaushani.github.io/play/earth/nav.js';
const USA = N('USA'), RUS = N('RUS'), s0 = game('USA'); s0.pacts = {}; W.relate(s0); for (const o of [...s0.units, ...s0.buildings]) o.hp = 0; W.live(s0).dead = true; W.changed(s0); W.sweep(s0); sim.declare(s0, USA, RUS, { quiet: true }); for (const k in s0.pacts) if (k !== W.pairKey(USA, RUS)) delete s0.pacts[k]; W.relate(s0);
for (const p of [USA, RUS]) for (const r in s0.nations[p].stock) s0.nations[p].stock[r] = 1e5;
const saved = sim.save(s0), cost = l => { const c = D.UNITS[l].cost; let v = 0; for (const r in c) v += r === 'money' ? c[r] : r === 'people' ? c[r] * .02 : c[r] * D.GOODS[r].price; return v; }, value = (l, n) => n * cost(l);
export function duel(a, b, spot, { budget = 9, apart = 5, steps = 1200, defend = false, seed = 0 } = {}) {
    const s = sim.load(saved, world); s.rng = (s.rng ?? 1) + seed * 77777; const place = { [USA]: away(spot, apart, 0), [RUS]: spot }, counts = {}, had = {};
    for (const [p, l] of [[USA, a], [RUS, b]]) {
        const n = Math.max(1, Math.round(budget / cost(l))); counts[p] = n; had[p] = value(l, n); let home = 0; if (D.UNITS[l].kind === 'air') { const at = away(spot, p === USA ? 10 : -6, 3), c = world.regionNear(at); home = 0; for (let k = 0; k * 8 < n; k++) { const o = W.addBuilding(s, p, 'airbase', away(at, 0, k * 1.2), { city: c, done: 1 }); o.hp = o.max = 1e6; home ||= o.id; for (let j = 0; j < 8 && k * 8 + j < n; j++) spawn(s, p, l, [o.x, o.y, o.z], { home: o.id }); } }
        else for (let k = 0; k < n; k++) spawn(s, p, l, away(place[p], .5 * Math.sin(k * 2.4) * Math.sqrt(k), .5 * Math.cos(k * 2.4) * Math.sqrt(k)));
    }
    let i = 0; for (; i < steps; i++) {
        if (i % 10 === 0) for (const u of s.units) { u.supply = 1; if (u.task || defend && u.p === RUS) continue; let best = null, d = 1e9; for (const o of s.units) if (o.p !== u.p && D.UNITS[u.line].hit[D.UNITS[o.line].class]) { const g = G.far(u, o); if (g < d) { d = g; best = o; } } if (!best) continue; const r = sim.command(s, u.p, { do: 'attack', ids: [u.id], id: best.id }); if (!r.ok) sim.command(s, u.p, { do: D.UNITS[u.line].kind === 'air' ? 'patrol' : 'charge', ids: [u.id], x: best.x, y: best.y, z: best.z }); }
        sim.step(s); if (![USA, RUS].every(p => s.units.some(u => u.p === p))) break;
    }
    const left = p => s.units.filter(u => u.p === p).reduce((v, u) => v + cost(u.line) * u.hp / u.max, 0), lostA = had[USA] - left(USA), lostB = had[RUS] - left(RUS); return { r: (lostB + .1) / (lostA + .1), lostA: lostA / had[USA], lostB: lostB / had[RUS], days: i / 10, n: [counts[USA], counts[RUS]] };
}
const mean = (a, b, spot, o) => { let l = 0, x = 0, y = 0; for (let k = 0; k < 2; k++) { const d = duel(a, b, spot, { ...o, seed: k }); l += Math.log(d.r); x += d.lostA; y += d.lostB; } return { r: Math.exp(l / 2), x: x / 2, y: y / 2 }; };
const table = (name, rows, cols, spot, o) => { console.log('\n' + name + '\n' + ''.padEnd(11) + cols.map(c => c.slice(0, 9).padStart(10)).join('')); for (const a of rows) console.log(a.padEnd(11) + cols.map(b => { const m = mean(a, b, spot, o); return m.x + m.y < .04 ? '-'.padStart(10) : (m.r > 20 ? '>20' : m.r < .05 ? '<.05' : m.r.toFixed(2)).padStart(10); }).join('')); }, land = ['infantry', 'special', 'mech', 'tank', 'artillery', 'rockets', 'sam'], air = ['heli', 'fighter', 'strike', 'bomber', 'uav'], sea = ['corvette', 'destroyer', 'submarine', 'carrier'], only = process.argv[2] || '';
if (only === 'check') {
    const at = field(s0, RUS, 'plain', 40), c = s0.cities[world.nations[RUS].cities[3]], town = [c.x, c.y, c.z], ocean = G.place(52, -30), w = nearestSea(world, G.place(55.2, 18)), coast = [w[0] ?? w.x, w[1] ?? w.y, w[2] ?? w.z], { ok, tally } = await import('./help.mjs');
    const say = (a, b, spot, least, most, o, what) => { const m = mean(a, b, spot, o); ok(m.r >= least && m.r <= most, what, m.r.toFixed(2)); }, hold = { defend: true };
    say('tank', 'infantry', at, 1.2, 9, {}, 'tanks win in the open'); say('tank', 'infantry', town, 0, 1, hold, 'and not in a city'); say('artillery', 'infantry', town, 1.8, 99, hold, 'guns open a city'); say('tank', 'mech', at, 1.1, 9, {}, 'tanks beat fighting vehicles'); say('tank', 'artillery', at, 1.05, 9, {}, 'and guns');
    say('heli', 'tank', at, 5, 1e9, {}, 'helicopters hunt tanks'); for (const l of ['heli', 'strike', 'uav', 'bomber']) say(l, 'sam', at, 0, .95, {}, 'air defence stops ' + l); say('fighter', 'strike', at, 1.5, 1e9, {}, 'fighters stop bombers');
    say('submarine', 'destroyer', ocean, 1.2, 9, { budget: 14 }, 'submarines sink destroyers'); say('corvette', 'submarine', ocean, 1.5, 9, { budget: 14 }, 'corvettes hunt submarines'); say('destroyer', 'corvette', ocean, 1.4, 9, { budget: 14 }, 'destroyers beat corvettes'); say('submarine', 'carrier', ocean, 5, 1e9, { budget: 14 }, 'a carrier alone is lost'); say('strike', 'destroyer', coast, .3, 1.1, {}, 'a destroyer holds off aircraft');
    tally(); process.exit();
}
const plain = field(s0, RUS, 'plain', 40), woods = field(s0, RUS, 'forest', 10), ocean = G.place(52, -30);
if ('land'.includes(only)) table('In the open', land, land, plain); if ('woods'.includes(only)) table('The column holds a forest', land, land.slice(0, 5), woods, { defend: true });
if ('town'.includes(only)) { const c = s0.cities[world.nations[RUS].cities[3]]; table(`The column holds a city (${world.cities[c.i].name})`, [...land, 'heli', 'strike'], ['infantry', 'mech', 'tank'], [c.x, c.y, c.z], { defend: true }); }
if ('air'.includes(only)) table('Aircraft against all', air, [...air, 'infantry', 'mech', 'tank', 'artillery', 'sam'], plain); if ('sea'.includes(only)) { table('At sea', sea, sea, ocean, { budget: 14 }); }
if ('coast'.includes(only)) { const at = nearestSea(world, G.place(55.2, 18)); table('Aircraft against ships', air, ['corvette', 'destroyer', 'submarine'], [at[0] ?? at.x, at[1] ?? at.y, at[2] ?? at.z], { budget: 9 }); }
