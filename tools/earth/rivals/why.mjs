import { start, run, code, at, sim, world, T } from './play.mjs';
const [seed, day, ...pairs] = process.argv.slice(2); const g = start(+seed), s = g.state; run(g, +day);
for (const k of pairs) { const [a, b] = k.split('>').map(at); console.log(k, T.kindOf(s, a).name, T.opinionOf(s, a, b).toFixed(0), JSON.stringify(T.view(s, a, b).reasons)); }
