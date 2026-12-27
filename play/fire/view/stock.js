// Where the pictures get their models from, and how many of one kind are drawn at once.
//
//   model(name, { v, … }) → { geometry, spots, size, triangles, name, reach }, made once and kept; a tidy stand-in if nobody has drawn it yet
//   has(name)
//   new Lot(model, material)   many of one model in one drawing call:
//       .clear()   .add(x, y, z, turn, size, built, seed, stride, r, g, b, lit) → its number   .cull(view) or .all()   .mesh
//
// Twelve numbers to a thing: iAt x y z turn · iLook size built seed stride · iTint red green blue lit (see pixel.js).
import * as THREE from '../lib/three.js';
import { BUILDS } from '../data/index.js';
import { firsts, standin } from './firsts.js';
import { models as age1 } from './models/age1.js'; import { models as age2 } from './models/age2.js'; import { models as age3 } from './models/age3.js'; import { models as age4 } from './models/age4.js'; import { models as age5 } from './models/age5.js'; import { models as age6 } from './models/age6.js'; import { models as age7 } from './models/age7.js'; import { models as age8 } from './models/age8.js';
import { models as paths } from './models/paths.js'; import { models as space } from './models/space.js'; import { models as rockets } from './models/rocket.js'; import { models as nature } from './models/nature.js';
import { models as folk } from './models/folk.js'; import { models as vehicles } from './models/vehicles.js'; import { models as extra } from './models/extra.js'; import { models as keeps } from './models/keeps.js';
import { CLAD, models as lands } from './models/lands.js';
import { kit } from './kit.js';

// The one table: whoever comes first has the word. A new file of models needs one import above and its name here.
const SETS = [nature, folk, vehicles, extra, age1, age2, age3, age4, age5, age6, age7, age8, paths, space, rockets, keeps, lands, firsts];

export const has = name => SETS.some(m => m[name]);
const made = new Map();
export function model(name, args = {}) {
    const key = `${name}|${JSON.stringify(args)}`; let m = made.get(key); if (m) return m; let g = kit(); // what looks different in every age may have a model of its own for one of them: cottage5
    const own = args.age && has(name + args.age) ? name + args.age : name, set = SETS.find(q => q[own]);
    g.clad = CLAD[args.land]; try { if (set) set[own](g, { v: 0, ...args }); } catch (e) { console.warn(`The model of ${name} does not work: ${e.message}`); g = kit(); }
    if (!g.triangles) standin(g, name, BUILDS[name], args.v || 0);
    m = g.done(); m.name = name; const q = m.geometry.boundingBox; m.reach = Math.hypot(Math.max(-q.min.x, q.max.x), Math.max(-q.min.z, q.max.z)); made.set(key, m); return m;
}

const WIDE = 12, keep = () => {}; // the one range of what is sent is changed in place, never thrown away
// One Lot for each model and what is passed to it, made when it is first asked for.
export const lotsOf = (group, material, lots, room) => (name, args, all = lots, many = room) => { const key = name + JSON.stringify(args); let l = all.get(key); if (!l) { l = new Lot(model(name, args), material, many); all.set(key, l); group.add(l.mesh); } return l; };
export class Lot {
    constructor(m, material, room = 16) { this.model = m; this.n = 0; this.data = new Float32Array(room * WIDE); this.shown = 0; this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false; this.fit(room); }
    fit(room) {
        const q = new THREE.InstancedBufferGeometry(), base = this.model.geometry; for (const a in base.attributes) q.setAttribute(a, base.attributes[a]); q.setIndex(base.index); const b = this.buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(room * WIDE), WIDE); b.setUsage(THREE.DynamicDrawUsage); b.updateRanges.push(this.part = { start: 0, count: 0 }); b.clearUpdateRanges = keep;
        q.setAttribute('iAt', new THREE.InterleavedBufferAttribute(b, 4, 0)); q.setAttribute('iLook', new THREE.InterleavedBufferAttribute(b, 4, 4)); q.setAttribute('iTint', new THREE.InterleavedBufferAttribute(b, 4, 8)); q.instanceCount = 0; this.free(); this.mesh.geometry = q; this.room = room;
    }
    free() { const g = this.mesh.geometry; if (!g.isInstancedBufferGeometry) return; for (const a of ['position', 'normal', 'uv', 'paint', 'how', 'pivot']) g.deleteAttribute(a); g.setIndex(null); g.dispose(); } // the shape itself belongs to the model and stays
    clear() { this.n = 0; }
    // The next free place: where to write the twelve numbers in `data`. For what moves in every picture: nothing is made on the way.
    slot() { const i = this.n++ * WIDE; if (i + WIDE > this.data.length) { const more = new Float32Array(this.data.length * 2); more.set(this.data); this.data = more; } return i; }
    add(x, y, z, turn, size, built, seed, stride, r, g, b, lit) {
        const i = this.slot(), d = this.data; d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = turn; d[i + 4] = size; d[i + 5] = built; d[i + 6] = seed; d[i + 7] = stride; d[i + 8] = r; d[i + 9] = g; d[i + 10] = b; d[i + 11] = lit; return this.n - 1;
    }
    set(i, what, value) { this.data[i * WIDE + what] = value; }
    // Puts those that can be seen into the buffer. `view`: { x, y, z, rx, rz, ux, uy, uz, w, up, down } from the camera, in units.
    cull(view) {
        if (this.data.length > this.room * WIDE) this.fit(this.data.length / WIDE); const d = this.data, to = this.buffer.array, r = this.model.reach, tall = this.model.size[1]; let n = 0;
        for (let i = 0, end = this.n * WIDE; i < end; i += WIDE) { const x = d[i] - view.x, z = d[i + 2] - view.z, k = d[i + 4], a = x * view.rx + z * view.rz; if (a > view.w + r * k || a < -view.w - r * k) continue; const b = x * view.ux + (d[i + 1] - view.y) * view.uy + z * view.uz; if (b > view.up + r * k || b < -view.down - (r + tall) * k) continue; for (let q = 0; q < WIDE; q++) to[n + q] = d[i + q]; n += WIDE; }
        this.shown = n / WIDE; this.send();
    }
    all() { if (this.data.length > this.room * WIDE) this.fit(this.data.length / WIDE); const d = this.data, to = this.buffer.array; for (let i = 0, end = this.n * WIDE; i < end; i++) to[i] = d[i]; this.shown = this.n; this.send(); }
    send() { const b = this.buffer; this.mesh.visible = this.shown > 0; this.mesh.geometry.instanceCount = this.shown; if (!this.shown) return; this.part.count = this.shown * WIDE; b.needsUpdate = true; }
    dispose() { this.free(); this.mesh.removeFromParent(); }
}
