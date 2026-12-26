// Where a step's time goes, by part, idle and at war. The same order of things as in sim.js.
import { D, G, N, W, game, run, sim, spawn, world } from './help.mjs';
const P = '/home/user/ariaushani.github.io/play/earth/', [{ look }, { seekWays, think }, { fly }, { flyShots, guard }, { siege, judge }, { day, daysOf, flow, market }, { SHIFT, work }, { hooks }] = await Promise.all(['sight', 'move', 'air', 'fight', 'city', 'money', 'work', 'pacts'].map(k => import(`${P}sim-${k}.js`)));
const now = () => process.cpuUsage().user / 1000, T = {}, on = (k, f) => { const a = now(); f(); T[k] = (T[k] || 0) + now() - a; };
export function step(state) {
    const L = W.live(state), t = ++state.t; state.events = state.pending; state.pending = []; L.busy = true;
    on('look', () => look(state)); on('ways', () => seekWays(state));
    on('air', () => { for (let i = 0, n = state.units.length; i < n; i++) { const u = state.units[i]; if (u.hp > 0 && D.UNITS[u.line].kind === 'air') fly(state, u); } }); on('ground', () => { for (let i = 0, n = state.units.length; i < n; i++) { const u = state.units[i]; if (u.hp > 0 && D.UNITS[u.line].kind !== 'air') think(state, L, u); } });
    on('buildings', () => { for (let i = t % SHIFT, n = state.buildings.length; i < n; i += SHIFT) { const b = state.buildings[i]; if (b.hp > 0 && (b.done < 1 || b.hp < b.max || b.queue.length)) work(state, b); } for (const b of W.armed(state)) if (b.hp > 0) guard(state, b); });
    on('shots', () => flyShots(state)); on('siege', () => siege(state)); on('day', () => { for (const n of state.nations) if (n.alive && (t + n.i) % (10 * daysOf(n)) === 0) day(state, n); }); on('flow', () => { for (const n of state.nations) if (n.alive) flow(state, n); });
    on('rest', () => { if (t % 10 === 5) market(state); if (t % 10 === 7) judge(state); }); on('hooks', () => hooks.step?.(state)); on('sweep', () => W.sweep(state)); L.busy = false; L.sortedAt = -1; return state;
}
const show = (name, n) => { console.log(name, 'sum', (Object.values(T).reduce((a, b) => a + b) / n).toFixed(2), Object.entries(T).map(([k, v]) => `${k} ${(v / n).toFixed(2)}`).join('  ')); for (const k in T) delete T[k]; };
if (process.argv[2] === 'new') {
    const talk = await import(P + 'talk.js'), ai = await import(P + 'ai.js'); sim.setTalk(talk); const s = game('DEU'), minds = s.nations.filter(n => n.brain).map(n => ai.makeMind(s, n.i));
    for (let k = 0; k < +process.argv[3]; k++) { for (let i = 0; i < 300; i++) { step(s); on('minds', () => { for (const m of minds) ai.think(s, m); }); } show(`${s.t} ${s.units.length} units, ${s.nations.filter(n => W.live(s).foes[n.i].length).length} at war`, 300); } process.exit();
}
if (process.argv[2]) {
    const { readFileSync } = await import('node:fs'), talk = await import(P + 'talk.js'), ai = await import(P + 'ai.js'); sim.setTalk(talk); const { s: raw, minds } = JSON.parse(readFileSync(process.argv[2])), s = sim.load(raw, world);
    for (let k = 0; k < 4; k++) { for (let i = 0; i < 150; i++) { step(s); on('minds', () => { for (const m of minds) ai.think(s, m); }); } show(`${s.t} ${s.units.length} units, ${s.nations.filter(n => W.live(s).foes[n.i].length).length} at war`, 150); } process.exit();
}
const s = game('DEU'); for (let i = 0; i < 300; i++) step(s); show('warm', 300); for (let i = 0; i < 500; i++) step(s); show('idle', 500);
const pairs = [['DEU', 'POL'], ['FRA', 'ESP'], ['RUS', 'UKR'], ['IND', 'PAK'], ['CHN', 'VNM'], ['USA', 'MEX'], ['TUR', 'SYR'], ['EGY', 'LBY'], ['IRN', 'IRQ'], ['BRA', 'ARG'], ['KOR', 'PRK'], ['SAU', 'YEM']].map(p => p.map(N)); for (const [a, b] of pairs) { const k = W.pairKey(a, b); delete s.pacts[k]; W.relate(s); sim.declare(s, a, b); }
let k = 0; const lines = ['infantry', 'mech', 'tank', 'artillery', 'sam', 'fighter', 'strike', 'heli']; while (s.units.length < 1000) { const p = pairs[k % 12][k / 12 & 1], line = lines[k % 8], b = sim.buildingsOf(s, p).find(b => b.type === 'airbase' && sim.roomAt(s, b) > 0), c = s.cities[world.nations[p].cities[k % world.nations[p].cities.length]]; k++; if (D.UNITS[line].kind === 'air') { if (b) spawn(s, p, line, [b.x, b.y, b.z], { home: b.id }); } else spawn(s, p, line, G.unit([c.x + Math.sin(k) * .003, c.y + Math.cos(k) * .003, c.z])); }
const orders = () => { for (const [a, b] of pairs) for (const [p, q] of [[a, b], [b, a]]) { if (!s.nations[p].alive || !s.nations[q].alive) continue; const list = sim.unitsOf(s, p), c = s.cities.filter(c => c.owner === q)[s.t / 300 % 3 | 0] || s.cities.find(c => c.owner === q); if (c) for (let i = 0; i < list.length; i += 6) sim.command(s, p, { do: 'charge', ids: list.slice(i, i + 6).map(u => u.id), x: c.x, y: c.y, z: c.z }); } };
for (let i = 0; i < 4; i++) { orders(); for (let j = 0; j < 100; j++) step(s); show(`war ${s.units.length}`, 100); }
