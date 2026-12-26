// Whole games with nobody human. node play.mjs seeds days level [log]
import { readFileSync } from 'node:fs';
const E = '/home/user/ariaushani.github.io/play/earth/', sim = await import(E + 'sim.js'), T = await import(E + 'talk.js'), { makeMind, think } = await import(E + 'ai.js');
export { sim, T, makeMind, think };
let real = null; if (!process.env.FAKE) for (let k = 0; !real; k++) try { real = await (await import(E + "world.js")).loadWorld(); } catch (e) { if (k > 20) throw e; await new Promise(r => setTimeout(r, 3000)); }
export const world = real || await (async () => { const { fakeWorld } = await import('../sim/fake-world.mjs'), w = fakeWorld(), blocs = JSON.parse(readFileSync(new URL('blocs.json', import.meta.url))); for (const n of w.nations) n.blocs = Object.keys(blocs).filter(b => blocs[b].includes(n.code)); return w; })();
export const at = c => world.nations.findIndex(n => n.code === c), code = i => world.nations[i]?.code ?? '-';
export function start(seed, level = 'fair', me = null, from = 'today') {
    const state = sim.newGame({ world, me: me ?? 'USA', level, seed, start: from }); if (me === null) { state.nations[state.me].brain = 'major'; state.me = -1; }
    return { state, minds: state.nations.filter(n => n.brain).map(n => makeMind(state, n.i)) };
}
export function run(g, days, on = null) { const { state, minds } = g; g.sim ||= 0; g.ai ||= 0; g.worst ||= 0; g.n ||= 0; for (let i = 0; i < days * 10 && !state.over; i++) { const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; }; let a = cpu(); sim.step(state); let b = cpu(); for (const m of minds) think(state, m); const c = cpu(); g.sim += b - a; g.ai += c - b; g.worst = Math.max(g.worst, c - b); g.n++; on?.(state); } return g; }
if (process.argv[1]?.endsWith('play.mjs')) {
    const [seeds = '1', days = '1200', level = 'fair', log = ''] = process.argv.slice(2);
    for (const seed of seeds.includes('-') ? Array.from({ length: +seeds.split('-')[1] - +seeds.split('-')[0] + 1 }, (_, i) => +seeds.split('-')[0] + i) : seeds.split(',').map(Number)) {
        const t0 = performance.now(), g = start(seed, level), { state } = g, k = { war: 0, join: 0, peace: 0, taken: 0, fell: 0, revolt: 0, pact: {}, ended: 0, broke: 0, nuke: 0, demand: 0, gift: 0, die: 0 }, lines = [], spans = [], begun = {}, starts = []; let most = 0, busyMost = 0, warDays = 0;
        const alliances0 = Object.values(state.pacts).filter(p => p.ally).length;
        run(g, +days, s => {
            for (const e of s.events) { if (e.kind === 'war') { if (e.quiet) k.join++; else k.war++; } else if (e.kind === 'peace') { if (!e.quiet) k.peace++; } else if (e.kind === 'pact') k.pact[e.pact] = (k.pact[e.pact] || 0) + 1; else if (e.kind === 'die') { if (e.what === 'unit') k.die++; } else if (e.kind in k) k[e.kind]++;
                if (e.kind === 'news') { if (e.about === 'demand') k.demand++; lines.push(`${String(Math.round(s.t / 10)).padStart(5)} ${e.text}`); } }
            for (const W of s.talk.wars) if (!begun[W.id]) { begun[W.id] = s.t; starts.push(`${Math.round(s.t / 10)}:${code(W.sides[0][0])}>${code(W.sides[1][0])}`); } for (const id in begun) if (!s.talk.wars.some(W => W.id === +id)) { spans.push((s.t - begun[id]) / 10); delete begun[id]; }
            most = Math.max(most, s.talk.wars.length); if (s.t % 10 === 0) { const b = s.nations.filter(n => n.alive && n.brain === 'major' && T.foesOf(s, n.i).length).length; busyMost = Math.max(busyMost, b); warDays += s.talk.wars.length; }
        });
        const alive = state.nations.filter(n => n.alive), broke = alive.filter(n => n.stock.money < .1 && n.short.money), changed = state.cities.filter((c, i) => c.owner !== world.cities[i].nation).length;
        console.log(`seed ${seed} ${level}: day ${state.t / 10}${state.over ? ' OVER ' + state.over.why : ''} | sim ${(g.sim / g.n).toFixed(2)} ai ${(g.ai / g.n).toFixed(2)} worst ${g.worst.toFixed(0)} ms | wars ${k.war} joins ${k.join} peace ${k.peace} open ${state.talk.wars.length} most ${most} avg ${(warDays / g.n * 10).toFixed(1)} majors at war at most ${busyMost} | lengths ${spans.map(x => Math.round(x)).join(',')} | taken ${k.taken} now foreign ${changed} fell ${k.fell} revolt ${k.revolt} dead units ${k.die} nukes ${k.nuke} demands ${k.demand} | pacts ${JSON.stringify(k.pact)} ended ${k.ended} broke ${k.broke} alliances ${alliances0}→${Object.values(state.pacts).filter(p => p.ally).length} | bankrupt ${broke.length} [${broke.slice(0, 8).map(n => code(n.i))}] units ${state.units.length} buildings ${state.buildings.length} tension ${Math.round(state.tension)} | ${starts.join(' ')} | ${Math.round((performance.now() - t0) / 1000)} s`);
        if (log) console.log(lines.filter(l => log === 'all' || new RegExp(log).test(l)).join('\n'));
        if (process.env.TOP) for (const n of [...alive].sort((a, b) => b.score - a.score).slice(0, +process.env.TOP)) { const u = {}, b = {}; for (const x of sim.unitsOf(state, n.i)) u[x.line] = (u[x.line] || 0) + 1; for (const x of sim.buildingsOf(state, n.i)) b[x.type] = (b[x.type] || 0) + 1; console.log(code(n.i), n.score, state.talk.kind[n.i], 'cities', sim.citiesOf(state, n.i).length, 'worth', n.worth.toFixed(2), 'tax', n.tax, 'net$', (n.net.money || 0).toFixed(2), 'stock', JSON.stringify(n.stock, (k, v) => typeof v === 'number' ? Math.round(v) : v).replace(/"/g, ''), 'power', n.power.share.toFixed(2), JSON.stringify(u).replace(/"/g, ''), JSON.stringify(b).replace(/"/g, ''), 'tech', Object.keys(n.techs).length, 'short', JSON.stringify(n.short, (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v)); }
    }
}
