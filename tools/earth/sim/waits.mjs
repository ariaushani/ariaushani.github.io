// Who asks for ways, how often, and what comes of it.
import { D, G, N, sim, world } from './help.mjs'; const P = '/home/user/ariaushani.github.io/play/earth/', talk = await import(P + 'talk.js'), ai = await import(P + 'ai.js'); sim.setTalk(talk);
const s = sim.newGame({ world, me: N('DEU'), seed: 7 }), minds = s.nations.filter(n => n.brain).map(n => ai.makeMind(s, n.i)), who = {}, kinds = {}, prev = new Map(); let done = 0, lost = 0, re = 0;
for (let i = 1; i <= 900; i++) {
    const asking = s.units.filter(u => u.task?.ask); sim.step(s); for (const u of asking) if (!u.task?.ask) { done++; if (u.task?.lost) lost++; }
    for (const m of minds) ai.think(s, m); for (const u of s.units) { const t = u.task, was = prev.get(u.id); if (t?.ask && !(was?.ask && was.t === t)) { const k = `${world.nations[u.p].code} ${D.UNITS[u.line].kind} ${t.kind}${was?.t === t ? ' again' : ''}`; who[k] = (who[k] || 0) + 1; if (was?.t === t) re++; } prev.set(u.id, { ask: t?.ask, t }); }
    if (i % 300 === 0) console.log(i, 'done', done, 'lost', lost, 'again', re, 'waiting', s.units.filter(u => u.task?.ask).length, Object.entries(who).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => `${k} ${n}`).join(', '));
}
