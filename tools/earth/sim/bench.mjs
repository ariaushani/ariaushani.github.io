// A fixed piece of work, to know how busy the machine is just now: 1 = as fast as it was ever seen.
const best = 100; export function busy() { const a = new Float64Array(1 << 16); for (let i = 0; i < a.length; i++) a[i] = (i * 7919) % a.length; const t = process.cpuUsage(); let k = 0, s = 0; for (let i = 0; i < 3e7; i++) { k = a[k] | 0; s += Math.sqrt(k + i); k = (k + i) & 65535; } const u = process.cpuUsage(t); return [u.user / 1000, s > 0 ? 1 : 0][0]; }
console.log('work', busy().toFixed(0), busy().toFixed(0), busy().toFixed(0));
