// What the rivers of the world look like as numbers.
import { gunzipSync } from 'node:zlib'; import { readFileSync } from 'node:fs';
const b = new Uint8Array(gunzipSync(readFileSync('/home/user/ariaushani.github.io/play/earth/data/rivers.gz'))); console.log(b.length);
const v = new DataView(b.buffer, b.byteOffset, b.byteLength), h = v.getUint32(0, true), l = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + h))); console.log(l.length, l.reduce((s, q) => s + q[2], 0)); const by = {}; for (const [n, w, k, lake] of l) (by[w + (lake ? 'L' : '')] ??= []).push(n + ' ' + k); for (const k in by) console.log(k, by[k].length, by[k].slice(0, 14).join(', '));
for (const k of ['Thames', 'Seine', 'Tevere', 'Rhein', 'Moskva', 'Hudson', 'Han', 'Loire', 'Potomac', 'Neva', 'Elbe', 'Spree', 'Tejo', 'Tajo', 'Huangpu', 'Tigris', 'Dicle', 'Vistula', 'Wisla', 'Paris']) console.log(k, l.filter(q => q[0].includes(k)).map(q => q.join(' ')).join(' | '));
