// A saved game goes on exactly as the one that was not saved.
import { start, run, sim, world } from './play.mjs';
const a = start(5); run(a, 220); const text = sim.save(a.state), minds = JSON.stringify(a.minds); const b = { state: sim.load(text, world), minds: JSON.parse(minds) }; run(a, 150); run(b, 150);
const A = JSON.parse(sim.save(a.state)), B = JSON.parse(sim.save(b.state)); const diff = (x, y, path = '') => { if (typeof x !== 'object' || !x || !y) return x === y ? [] : [`${path}: ${JSON.stringify(x)} / ${JSON.stringify(y)}`]; const out = []; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { out.push(...diff(x[k], y[k], path + '.' + k)); if (out.length > 8) break; } return out; };
console.log('state length', text.length, 'minds', minds.length, 'first differences', diff(A, B).slice(0, 8), diff(JSON.parse(JSON.stringify(a.minds)), JSON.parse(JSON.stringify(b.minds))).slice(0, 5));
