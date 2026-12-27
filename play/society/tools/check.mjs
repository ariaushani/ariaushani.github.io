// node tools/check.mjs <version|all> [games]   four simple players: nothing, random, one domain only, careful. Prints how each does, the pace, and how different the endings are.
import { IDS, act, fresh, load, moves, reading, step, still } from './lib.mjs';
const [which = 'all', n = '30'] = process.argv.slice(2), D = ['economy', 'military', 'people', 'belief'];
let r0 = 1; const rnd = () => (r0 = (r0 * 16807) % 2147483647) / 2147483647;
export function play(V, seed, who, every = 3) {
    const s = fresh(V, seed), at = []; let real = 0, big = 0, acts = 0, guard = 0, last = null, idle = 0; r0 = seed * 97 + 13;
    while (!s.over && guard++ < 9000) {
        const list = moves(V, s), stop = still(V, s), ask = V.asks(s); let id = null;
        if (s.ruin) id = list[who === 'random' ? Math.floor(rnd() * list.length) : 0].id;
        else if (who === 'random') { if (list.length && (stop || rnd() < 1 / every / 2)) id = list[Math.floor(rnd() * list.length)].id; }
        else if (who === 'careful') { if (stop || s.t % every === 0) id = V.careful(s); }
        else if (who !== 'nothing') { if (stop || s.t % every === 0) id = V.favour(s, who); }
        if (id && list.some(m => m.id === id)) { if (ask && ask.id !== last) { real += reading(ask); last = ask.id; } act(V, s, id); acts++; at.push(real); s.news.length = 0; idle = 0; if (still(V, s) || acts > 4000) continue; }
        else if (stop) { if (++idle > 1) { if (V.skip) V.skip(s); else act(V, s, list[list.length - 1].id); idle = 0; real += 20; continue; } continue; } // nobody answers: the last answer is what happens then
        step(V, s); real++; s.news.length = 0;
    }
    return { s, real, acts, at, stuck: !s.over };
}
const pct = (a, f) => Math.round(100 * a.filter(f).length / Math.max(1, a.length)), avg = a => a.reduce((n, v) => n + v, 0) / Math.max(1, a.length), mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1] ?? 0;
export async function check(id, games = 30) {
    const V = await load(id), out = { id }, ends = {}, who = ['nothing', 'random', ...D, 'careful'];
    for (const w of who) {
        const R = []; for (let i = 1; i <= games; i++) R.push(play(V, i * 101 + 7, w)); const gaps = R.flatMap(r => r.at.slice(1).map((t, i) => t - r.at[i]));
        for (const r of R) { const k = r.s.over ? r.s.over.id : 'stuck'; (ends[k] ||= new Set()).add(w); }
        out[w] = { fallen: pct(R, r => r.s.over?.how === 'fallen'), once: pct(R, r => r.s.falls === 1), clean: pct(R, r => r.s.over?.how === 'stands' && !r.s.falls), stuck: pct(R, r => r.stuck), minutes: +(avg(R.map(r => r.real)) / 60).toFixed(1), acts: Math.round(avg(R.map(r => r.acts))), gap: +mid(gaps).toFixed(1), long: +(gaps.slice().sort((a, b) => a - b)[Math.floor(gaps.length * .95)] || 0).toFixed(0), met: +avg(R.map(r => r.s.met || 0)).toFixed(1), score: Math.round(avg(R.map(r => D.reduce((n, k) => n + r.s.d[k], 0) / 4))), endings: new Set(R.map(r => r.s.over?.id)).size, full: new Set(R.map(r => [r.s.over?.title, ...r.s.marks.map(m => m.id).sort()].join('|'))).size };
    }
    out.endings = Object.keys(ends).length; const one = D.map(d => out[d]); out.ok = { nothingFails: out.nothing.fallen >= 80, noOneWins: D.every(d => out[d].clean <= 40), carefulCan: out.careful.clean >= 50, carefulNotSure: out.careful.clean <= 97, randomHurts: out.random.clean <= 45, neverStuck: who.every(w => !out[w].stuck), length: out.careful.minutes >= 13 && out.careful.minutes <= 21, endings: out.endings >= 6 };
    return out;
}
if (process.argv[1]?.endsWith('check.mjs')) for (const id of which === 'all' ? IDS : [which]) try {
    const o = await check(id, +n); console.log(`\n${id}   endings ${o.endings}   ${Object.entries(o.ok).map(([k, v]) => `${v ? 'ok' : 'NO'} ${k}`).join('   ')}`); console.log('player     fallen  once  clean  minutes  acts  gap  long  met/8  state  endings  different');
    for (const w of ['nothing', 'random', ...D, 'careful']) { const r = o[w]; console.log(w.padEnd(10), `${r.fallen}%`.padStart(6), `${r.once}%`.padStart(5), `${r.clean}%`.padStart(6), String(r.minutes).padStart(8), String(r.acts).padStart(5), String(r.gap).padStart(4), String(r.long).padStart(5), String(r.met).padStart(6), String(r.score).padStart(6), String(r.endings).padStart(8), String(r.full).padStart(10), r.stuck ? `STUCK ${r.stuck}%` : ''); }
    if (process.argv.includes('--json')) console.log(JSON.stringify(o));
} catch (e) { console.log(id, 'not there or broken:', e.message); }
