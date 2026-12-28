// fields.mjs <from> <to> <step>: for each level, which field it is and how strong the others are. Several fields are tried; for each the strength is sought at which somebody average wins as often as the level should be won.
// The best field is the one where thinking pays most, compared with sending everything at the weakest, and where a round is neither over at once nor drags on. One line of JSON for each level.
import { game, usual } from './hands.mjs'; const [from, to, step] = process.argv.slice(2).map(Number), rate = (hand, o, n) => { let w = 0; const t = []; for (let i = 0; i < n; i++) { const g = game(hand, { ...o, ...usual(o.level) }); if (g.over === 'won') { w++; t.push(g.t); } } t.sort((a, b) => a - b); return [w / n, t[t.length >> 1] || 0]; };
for (let level = from; level <= to; level += step) {
    const want = level < 4 ? .98 : level < 8 ? .92 : level % 10 === 0 ? .66 : level < 16 ? .84 : .76; let best = null; for (let k = 0; k < (level < 4 ? 1 : 5); k++) {
        const seed = level * 17 + k * 101 + 3; let lo = .45, hi = level < 8 ? 2 : level < 41 ? 3.4 : 11, power = level < 8 ? .9 : level < 41 ? 1.2 : 3, sec = 0, w = 0; for (let i = 0; i < 4; i++) { [w, sec] = rate('average', { level, seed, power }, 7); if (w >= want) lo = power; else hi = power; power = i < 3 ? Math.sqrt(lo * hi) : power; }
        power = Math.max(.45, lo); const [a, s] = rate('average', { level, seed, power }, 10), [m] = rate('spam', { level, seed, power }, 8), score = -Math.abs(a - want) * 1.6 + (a - m) * .8 - Math.max(0, 24 - s) * .05 - Math.max(0, s - 62) * .03; if (!best || score > best.score) best = { level, seed, power: +power.toFixed(2), par: Math.round(s * 1.1), average: a, spam: m, sec: Math.round(s), score: +score.toFixed(2) };
    } console.log(JSON.stringify(best));
}
