// The levels. Each new thought the other side has is the one the last levels asked of you.
import { ALL } from './mind.js';
const T = (c, r, cols) => r * cols + c, plain = (stars, rocks = []) => (cols, rows) => { const land = new Uint8Array(cols * rows); for (const [c, r] of stars) { land[T(c, r < 0 ? rows + r : r, cols)] = 1; } for (const [c, r] of rocks) land[T(c, r < 0 ? rows + r : r, cols)] = 2; return { cols, rows, land }; }, seenOf = (g, k) => g.groups.some(o => o.own === 1 && o.k === k), harvests = g => g.stars.some(s => g.near[s].some(j => g.lit[j] === 1));
export const HINTS = {
    1: [['Tap a dot next to your core', (g, s) => s.put], ['Tap the star', g => harvests(g)], ['Three in a row shoot along their line', (g, s) => s.gun || seenOf(g, 'gun')], ['Aim a line at the other core', (g, s) => s.shot]],
    2: [['Four in a block launch fighters', g => seenOf(g, 'hangar')], ['Tap what they should attack', (g, s) => s.mark && g.goal[1] >= 0]],
    3: [['What is cut off from its core falls apart', g => g.t > 9]]
};
export function level(n) {
    if (n === 1) return { seed: 1, map: plain([[9, -5], [3, 4]]), game: { rate: [1, 0], bank: [3, -5], rule: { corehp: 220 } } };
    if (n === 2) return { seed: 2, map: plain([[3, -5], [9, 4], [6, 10]]), game: { rate: [1, .35], rule: { corehp: 320 } }, mind: { know: ['star', 'gun'], pace: 1.6, love: { gun: .6 } } };
    const k = Math.min(ALL.length, 2 + Math.floor((n - 1) / 2)); return { seed: n * 31 + 7, board: { stars: 2 + (n % 3 > 0), rocks: Math.min(8, n - 2) }, game: { rate: [1, Math.min(1.25, .55 + n * .04)] }, mind: { know: ALL.slice(0, k), pace: Math.max(.35, 1.5 - n * .07), slip: Math.max(0, .3 - n * .03) } };
}
