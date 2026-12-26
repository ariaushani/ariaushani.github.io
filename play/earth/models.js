// Reads the models made in Blender (models/*.bin, listed in models/index.json) and hands them out as geometry for the one material in paint.js.
//
//   const models = await loadModels();
//   const m = models.get('tank');          // null if there is none
//   m.levels[0..2]                         // BufferGeometry: near (6-10 thousand triangles), middle, far
//   m.size [w, h, l], m.low, m.high        // in tiles; +z forward, +y up, standing on y = 0 (ships: the waterline)
//   m.parts, m.spots                       // what moves, and places such as muzzle, smoke, flag, lamps: { name: [[x, y, z, part?], …] }
//   m.at('muzzle', i, pose, out)           // where such a place is once turret and barrel are turned; pose = { turret, barrel }
// Attributes: position, normal, aStuff (stuff, occlusion, wear, spare: 0 to 255), aPart (row in PARTS or -1, height of the model in 1/1000 tile).
import * as THREE from './lib/three.js';
import { json, unzip } from './assets.js';

// What moves, one row each, shared by all models: pivot + kind, axis + rate, parent + phase + stride + the angle at rest.
const ROWS = 1024, table = new Float32Array(ROWS * 16);
export const PARTS = { value: new THREE.DataTexture(table, 4, ROWS, THREE.RGBAFormat, THREE.FloatType) };
PARTS.value.minFilter = PARTS.value.magFilter = THREE.NearestFilter; PARTS.value.generateMipmaps = false; PARTS.value.needsUpdate = true;
export const KINDS = { still: 0, turret: 1, barrel: 2, wheel: 3, rotor: 4, dish: 5, track: 6, leg: 7, knee: 8, swing: 9, gear: 10, disc: 11 };
const SAME = { infantry: 'soldier', landing: 'transport', missile: 'm_cruise', cruise: 'm_cruise', ballistic: 'm_ballistic', nuke: 'm_ballistic' };
let rows = 0;

function spin(v, k, a) {
    const c = Math.cos(a), s = Math.sin(a), d = (v[0] * k[0] + v[1] * k[1] + v[2] * k[2]) * (1 - c);
    return [v[0] * c + (k[1] * v[2] - k[2] * v[1]) * s + k[0] * d, v[1] * c + (k[2] * v[0] - k[0] * v[2]) * s + k[1] * d, v[2] * c + (k[0] * v[1] - k[1] * v[0]) * s + k[2] * d];
}
export function readModel(data) {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength), len = view.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + len))), base = rows, high = Math.round(head.high[1] * 1000);
    if (rows + head.parts.length > ROWS) throw new Error('Too many moving parts');
    for (const p of head.parts) {
        const o = rows++ * 16, kind = KINDS[p.kind] || 0;
        table.set([...p.pivot, kind, ...p.axis, p.pitch ?? p.r ?? p.swing ?? p.rate ?? 1, p.parent >= 0 ? base + p.parent : -1, p.phase || 0, p.stride ?? (p.kind === 'swing' ? p.rate ?? .2 : 1), p.rest || 0], o);
    }
    PARTS.value.needsUpdate = true;
    const from = data.byteOffset + 4 + len, buf = data.buffer, box = new THREE.Box3(new THREE.Vector3(...head.low), new THREE.Vector3(...head.high)), ball = box.getBoundingSphere(new THREE.Sphere());
    const levels = head.levels.map(({ verts, tris, at }) => {
        let o = from + at; const raw = new Int16Array(buf.slice(o, o += verts * 8)), place = new Float32Array(verts * 3), part = new Int16Array(verts * 2), k = head.scale / 32767;
        for (let i = 0; i < verts; i++) { place[i * 3] = raw[i * 4] * k; place[i * 3 + 1] = raw[i * 4 + 1] * k; place[i * 3 + 2] = raw[i * 4 + 2] * k; const p = raw[i * 4 + 3]; part[i * 2] = p < 0 ? -1 : base + p; part[i * 2 + 1] = high; }
        const normal = new Int8Array(buf.slice(o, o += verts * 4)), stuff = new Uint8Array(buf.slice(o, o += verts * 4)), Index = verts < 65536 ? Uint16Array : Uint32Array, index = new Index(buf.slice(o, o + tris * 3 * Index.BYTES_PER_ELEMENT));
        const g = new THREE.BufferGeometry(); g.name = head.name; g.boundingBox = box; g.boundingSphere = ball;
        g.setAttribute('position', new THREE.BufferAttribute(place, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(normal, 4), 3, 0, true));
        g.setAttribute('aStuff', new THREE.BufferAttribute(stuff, 4)); g.setAttribute('aPart', new THREE.BufferAttribute(part, 2)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g;
    });
    const { name, size, low, parts, spots } = head;
    return {
        name, size, low, high: head.high, parts, spots, levels,
        at(spot, i = 0, pose = null, out = []) {
            const list = spots[spot]; if (!list?.length) return null;
            const s = list[i % list.length]; let v = [s[0], s[1], s[2]], j = s[3] ?? -1;
            while (pose && j >= 0) {
                const p = parts[j], a = p.kind === 'turret' ? pose.turret || 0 : p.kind === 'barrel' ? -(pose.barrel || 0) : 0;
                if (a) { v = spin([v[0] - p.pivot[0], v[1] - p.pivot[1], v[2] - p.pivot[2]], p.axis, a); v = [v[0] + p.pivot[0], v[1] + p.pivot[1], v[2] + p.pivot[2]]; }
                j = p.parent;
            }
            out[0] = v[0]; out[1] = v[1]; out[2] = v[2]; return out;
        }
    };
}
export async function loadModels({ step = () => {} } = {}) {
    const names = await json('models/index.json'), all = {}; let done = 0;
    await Promise.all(names.map(async name => {
        try { all[name] = await unzip(`models/${name}.bin`); } catch (e) { console.warn('model', name, e.message); }
        step(++done / names.length);
    }));
    for (const name of names) if (all[name]) all[name] = readModel(all[name]);
    return { names: names.filter(n => all[n]), get: name => all[name] || all[SAME[name]] || null, has: name => !!(all[name] || all[SAME[name]]) };
}
