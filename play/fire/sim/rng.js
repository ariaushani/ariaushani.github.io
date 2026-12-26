// Chance that can be saved and played again: the number it has got to lives in the game's state.
export function roll(s) { let t = (s.rng = (s.rng + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const between = (s, a, b) => a + (b - a) * roll(s);
export const pick = (s, list) => list[Math.floor(roll(s) * list.length)];
export function weighted(s, list, weight) { let sum = 0; for (const x of list) sum += weight(x); let r = roll(s) * sum; for (const x of list) if ((r -= weight(x)) < 0) return x; return list.at(-1); }
// Chance that belongs to a place and not to the game: the same numbers always give the same answer.
export const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647 - 61) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (Math.imul(h, 2246822519) >>> 0) / 4294967296; };
export function noise(x, y, seed = 0) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j, seed) * (1 - u) + hash(i + 1, j, seed) * u) * (1 - v) + (hash(i, j + 1, seed) * (1 - u) + hash(i + 1, j + 1, seed) * u) * v; }
export const cloud = (x, y, seed = 0, octaves = 3) => { let sum = 0, k = .5, all = 0; for (let i = 0; i < octaves; i++) { sum += noise(x, y, seed + i * 101) * k; all += k; k /= 2; x *= 2; y *= 2; } return sum / all; };
