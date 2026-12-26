import { loadWorld } from '/home/user/ariaushani.github.io/play/earth/world.js';
import { findRoads, pack, unpack, pairs } from '/home/user/ariaushani.github.io/play/earth/places-roads.js';
import { gzipSync } from 'node:zlib'; import { writeFileSync } from 'node:fs';
const t = performance.now(), world = await loadWorld(); console.log('world', (performance.now() - t).toFixed(0), world.cities.length, pairs(world).length);
let r; const t1 = performance.now(); for (r of findRoads(world)); const b = pack(r), z = gzipSync(b, { level: 9 }); writeFileSync('/home/user/ariaushani.github.io/play/earth/models/places-roads.gz', z);
console.log('roads', r.length, 'points', r.reduce((s, q) => s + q.line.length, 0), (performance.now() - t1).toFixed(0) + 'ms', z.length, 'bytes'); const u = unpack(b); console.log(Math.max(...u.flatMap((q, i) => q.line.map((p, j) => Math.hypot(...p.map((v, k) => v - r[i].line[j][k]))))) * 256);
writeFileSync('out/roads.json', JSON.stringify({ roads: r.map(q => q.line.map(p => [Math.atan2(-p[2], p[0]) * 57.29578, Math.asin(p[1]) * 57.29578])), cities: world.cities.map(c => [c.name, c.size, Math.atan2(-c.z, c.x) * 57.29578, Math.asin(c.y) * 57.29578, c.coast, c.port && [Math.atan2(-c.port[2], c.port[0]) * 57.29578, Math.asin(c.port[1]) * 57.29578]]) }));
const by = {}; world.cities.forEach(c => by[c.size] = (by[c.size] || 0) + 1); console.log(by, world.cities[1]);
