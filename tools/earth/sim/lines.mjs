// node lines.mjs file.cpuprofile name: ticks by line inside one function
import { readFileSync } from 'node:fs'; const p = JSON.parse(readFileSync(process.argv[2])), by = {}; let all = 0; for (const n of p.nodes) for (const q of n.positionTicks || []) { all += q.ticks; if (n.callFrame.functionName === process.argv[3]) by[q.line] = (by[q.line] || 0) + q.ticks; }
console.log(process.argv[3], Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([l, t]) => `${l}: ${(t / all * 100).toFixed(1)}%`).join('  '));
