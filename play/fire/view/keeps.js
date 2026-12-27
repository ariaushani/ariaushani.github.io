// What good answers have left standing (sim/keeps.js), as the picture of the town wants its places: it draws them, keeps trees away and lets ways go round them, and a tap finds them.
//   standing(s, T, ground) → [{ keep: id, id: 'k:' + id, p, B, … }], print(s, T): a number that changes when one of them does
import { KEEPS } from '../data/keeps.js';
import { grown, keeps } from '../sim/keeps.js';
import { hash } from '../sim/rng.js';

const LOOK = {}; for (const id in KEEPS) LOOK[id] = { line: 'keep', wild: !KEEPS[id].visit, size: KEEPS[id].size };
const here = (s, T) => T.id ? [] : keeps(s).filter(k => k.x >= 0);
export const standing = (s, T, ground) => here(s, T).map(k => {
    const [w, d] = KEEPS[k.id].size, x = k.x + w / 2, z = k.z + d / 2, n = grown(s, k); let y = 0; for (const [a, b] of [[0, 0], [.4, .4], [-.4, .4], [.4, -.4], [-.4, -.4]]) y += ground.before(x + a * w, z + b * d) / 5;
    return { keep: k.id, id: `k:${k.id}`, kind: 'keep', p: { id: `k:${k.id}`, kind: 'keep', x: k.x, z: k.z, built: 1, work: 0 }, B: LOOK[k.id], w, d, x, z, y: Math.max(y, .02), v: 0, seed: hash(k.x, k.z, 7), turn: w !== d ? 0 : (k.turn || 0) + (hash(k.x, k.z, 9) - .5) * .3, look: [`keep_${k.id}`, { v: k.v || 0, ...(n ? { n } : {}) }], seasons: KEEPS[k.id].seasons || k.id === 'beetree' };
});
export const keptLook = (q, season) => [q.look[0], q.seasons ? { ...q.look[1], season } : q.look[1]];
export const print = (s, T) => here(s, T).reduce((h, k) => Math.imul(h ^ (k.x * 5003 + k.z * 71 + (k.v || 0) * 7 + grown(s, k) + k.id.length * 977), 16777619) >>> 0, 2166136261);
