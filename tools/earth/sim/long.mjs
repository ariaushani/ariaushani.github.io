// A long game with the rivals' minds: node long.mjs [steps] [seed] [me]. Shows time per step, how many of everything, wars, and how some countries do.
import { D, N, W, sim, whole, world } from './help.mjs';
const P = '/home/user/ariaushani.github.io/play/earth/', talk = await import(P + 'talk.js'), ai = await import(P + 'ai.js'); sim.setTalk(talk);
const steps = +process.argv[2] || 4000, seed = +process.argv[3] || 7, me = process.argv[4] || 'DEU', s = sim.newGame({ world, me: N(me), seed }), now = () => process.cpuUsage().user / 1000, every = +process.env.EVERY || 500, minds = process.env.MINDS === '0' ? [] : s.nations.filter(n => n.brain).map(n => ai.makeMind(s, n.i));
let simT = 0, aiT = 0, worst = 0, asks = 0, waits = 0; const deaths = {}, taken = [], list = (process.env.SHOW || 'USA,DEU,IND,NGA').split(',').map(N);
for (let i = 1; i <= steps; i++) {
    let a = now(); sim.step(s); let b = now(); simT += b - a; worst = Math.max(worst, b - a); a = now(); for (const m of minds) ai.think(s, m); aiT += now() - a; for (const u of s.units) if (u.task?.ask) waits++;
    for (const e of s.events) { if (e.kind === 'die' && e.what === 'unit') deaths[e.why || 'fight'] = (deaths[e.why || 'fight'] || 0) + 1; if (e.kind === 'taken' || e.kind === 'fell') taken.push(e); }
    if (i % every === 0) {
        const wars = Object.values(s.pacts).filter(q => q.war !== undefined).length, bad = whole(s); console.log(`day ${i / 10}: ${(simT / every).toFixed(2)} ms sim (worst ${worst.toFixed(1)}), ${(aiT / every).toFixed(2)} ms minds; ${s.units.length} units ${s.buildings.length} buildings, ${wars} pairs at war, ${s.nations.filter(n => n.alive).length} countries, ${(waits / every).toFixed(1)} waiting, tension ${Math.round(s.tension)}; lost ${JSON.stringify(deaths)} taken ${taken.length}`); if (bad.length) console.log('BROKEN', bad); simT = aiT = worst = waits = 0;
        if (i % (every * 2) === 0) for (const p of list) { const n = s.nations[p]; console.log('   ', world.nations[p].code, 'worth', n.worth.toFixed(2), 'net', n.net.money.toFixed(2), 'units', sim.unitsOf(s, p).length, 'buildings', sim.buildingsOf(s, p).length, 'cities', sim.citiesOf(s, p).length, 'calm', Math.round(sim.citiesOf(s, p).reduce((a, c) => a + c.calm, 0) / (sim.citiesOf(s, p).length || 1)), Object.entries(n.stock).map(([k, v]) => k + ' ' + Math.round(v)).join(' '), 'techs', Object.keys(n.techs).length, JSON.stringify(n.short)); }
    }
}
console.log('market', JSON.stringify(s.market, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v)); console.log(s.news.slice(-12).map(l => `${(l.t / 10) | 0} ${l.text}`).join('\n')); console.log(sim.standing(s).slice(0, 10).map(r => `${world.nations[r.i].code} ${r.score}`).join(' '));
