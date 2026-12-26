// node cpu.mjs file.cpuprofile: self time by function
import { readFileSync } from 'node:fs'; const p = JSON.parse(readFileSync(process.argv[2])), self = {}, dt = p.timeDeltas, by = new Map(p.nodes.map(n => [n.id, n])); let all = 0;
p.samples.forEach((s, i) => { const n = by.get(s), k = n.callFrame.functionName + ' ' + n.callFrame.url.split('/').pop() + ':' + n.callFrame.lineNumber; self[k] = (self[k] || 0) + dt[i]; all += dt[i]; });
for (const [k, v] of Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, +process.argv[3] || 25)) console.log((v / all * 100).toFixed(1).padStart(5) + '%', (v / 1000).toFixed(0).padStart(6) + 'ms', k);
