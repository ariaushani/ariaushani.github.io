import { N, W, game, run, sim, world } from './help.mjs';
const M = await import('/home/user/ariaushani.github.io/play/earth/sim-money.js'); const s = game('DEU'); run(s, 100);
const time = (name, f, n = 40) => { for (let i = 0; i < 20; i++) f(); const t = process.cpuUsage(); for (let i = 0; i < n; i++) f(); console.log(name, (process.cpuUsage(t).user / 1000 / n / 10).toFixed(3), 'ms a step'); };
time('reckon', () => { for (const n of s.nations) M.reckon(s, n.i); }); time('mood', () => { for (const c of s.cities) M.moodOf(s, c); }); time('worth', () => { for (const n of s.nations) M.worthOf(s, n.i); }); const L = W.live(s); L.busy = true; time('day', () => { for (const n of s.nations) M.day(s, n); s.events = []; });
time('reckon majors', () => { for (const n of s.nations) if (world.nations[n.i].major) M.reckon(s, n.i); });
