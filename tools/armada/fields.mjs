// fields.mjs <level,level,…>: for each level, which field it is and how strong the others are. Several fields are tried; for each the strength is sought at which somebody average wins as often as the level should be won.
// The best field is the one where thinking pays most, compared with sending everything at the weakest, and where a round is neither over at once nor drags on. One line of JSON for each level.
import { game, usual } from './hands.mjs'; const list = process.argv[2].split(',').map(Number), rate = (hand, o, n) => { let w = 0; const t = []; for (let i = 0; i < n; i++) { const g = game(hand, { ...o, ...usual(o.level) }, 200); if (g.over === 'won') { w++; t.push(g.t); } } t.sort((a, b) => a - b); return [w / n, t[t.length >> 1] || 0]; };
for (const level of list) {
    const want = level < 4 ? .97 : level < 8 ? .9 : level % 10 === 0 ? .68 : level < 16 ? .82 : .76; let best = null; for (let k = 0; k < (level < 3 ? 1 : 4); k++) {
        const seed = level * 17 + k * 101 + 3; let lo = .3, hi = level < 8 ? 2.4 : level < 30 ? 4 : 9, power = 1.1, sec = 0, w = 0; for (let i = 0; i < 4; i++) { [w, sec] = rate("average", { level, seed, power }, 8); if (w >= want) lo = power; else hi = power; power = i < 3 ? Math.sqrt(lo * hi) : power; }
        power = lo; const [a, s] = rate('average', { level, seed, power }, 12), [m] = rate("spam", { level, seed, power }, 8), [r] = rate("random", { level, seed, power }, 4), score = -Math.abs(a - want) * 1.6 + (a - m) * .8 + (a - r) * .3 - Math.max(0, 36 - s) * .03 - Math.max(0, s - 95) * .02; if (!best || score > best.score) best = { level, seed, power: +power.toFixed(2), average: +a.toFixed(2), spam: m, random: +r.toFixed(2), sec: Math.round(s), score: +score.toFixed(2) };
    } console.log(JSON.stringify(best));
}
