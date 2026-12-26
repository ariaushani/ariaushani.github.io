// One war watched closely: node war.mjs seed A B days
import { start, run, code, at, sim, world, T } from './play.mjs';
import { UNITS } from '/home/user/ariaushani.github.io/play/earth/data.js';
const [seed = 1, A = 'RUS', B = 'UKR', days = 150, before = 60] = process.argv.slice(2), g = start(+seed), s = g.state, a = at(A), b = at(B); run(g, +before);
console.log(JSON.stringify(sim.command(s, a, { do: 'talk', to: b, act: 'war' }))); const m = g.minds.find(m => m.p === a); const c = {};
for (let d = 0; d < +days && T.has(s, a, b, 'war'); d += 10) {
    run(g, 10, s => { for (const e of s.events) { if (e.kind === 'shot') { const u = sim.find(s, e.by); if (!u) continue; const k = code(u.p) + ' ' + (e.line || u.line || u.type || '?'); c[k] = (c[k] || 0) + 1; } else if (e.kind === 'launch') { const k = code(e.by) + ' missile ' + e.how; c[k] = (c[k] || 0) + 1; } else if (e.kind === 'die') { const k = code(e.p) + ' lost ' + (e.line || e.type); c[k] = (c[k] || 0) + 1; } else if (e.kind === 'taken') console.log('   TAKEN', world.cities[e.city].name, code(e.from), '>', code(e.to)); else if (e.kind === 'news' && (e.nations || []).some(n => n === a || n === b)) console.log('   ', Math.round(s.t / 10), e.text); } });
    for (const p of [a, b]) { const n = s.nations[p], M = g.minds.find(m => m.p === p); if (!n.alive) continue; console.log(Math.round(s.t / 10), code(p), 'units', sim.unitsOf(s, p).length, 'force', T.forceOf(s, p).toFixed(0), '$', n.stock.money.toFixed(0), 'fuel', n.stock.fuel.toFixed(0), 'weary', n.weary.toFixed(0), 'miss', JSON.stringify(n.missiles), 'alarm', M.alarm && world.cities[M.alarm.city].name, M.fronts.map(f => `${world.cities[f.city].name}<${world.cities[f.stage].name} ${f.sea ? 'sea ' : ''}${f.phase} ${f.ids.length} f${f.fails} hp ${s.cities[f.city].hp.toFixed(0)}`).join('; ')); }
}
console.log(Object.entries(c).sort().map(([k, v]) => k + ' ' + v).join(', '), 'wars', JSON.stringify(T.wars(s).map(w => w.sides.map(x => x.map(code).join()))));
