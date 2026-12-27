// Small pictures of buildings, people and goods for menus, made with the same models and the same light as the town.
//
//   useThumbs(px)            once, with the px of the town
//   thumb(name, size = 48) → a canvas about `size` css pixels wide, every dot of it a whole number of the screen's; kept, so draw it or copy it. name: a kind of building or any model (man, deer, tradeship …)
// The canvas is there at once and is filled a moment later, a few in each picture, so that opening a menu never makes the game wait.
import * as THREE from '../lib/three.js';
import { BUILDS } from '../data/index.js';
import { lookOf, wallOf } from '../data/homelands.js';
import { Lot, model } from './stock.js';

let px = null, stage = null, solid = null, busy = false; const made = new Map(), queue = [];
let land = null; export function thumbsOf(id) { if (id === land) return; land = id; made.clear(); } // houses look different from land to land
export function useThumbs(own) { if (px === own) return; px = own; stage = null; }
export function thumb(name, size = 48) {
    const key = `${name}|${size}`; let c = made.get(key); if (c) return c; c = document.createElement('canvas'); made.set(key, c); const ratio = globalThis.devicePixelRatio || 1, each = Math.max(1, Math.round(ratio * 1.4)), dots = Math.max(16, Math.round(size * ratio / each)); c.width = c.height = dots; c.style.width = c.style.height = `${dots * each / ratio}px`; c.style.imageRendering = 'pixelated';
    queue.push({ c, name, dots }); if (!busy) { busy = true; soon(work); } return c;
}
const soon = f => globalThis.requestAnimationFrame ? requestAnimationFrame(f) : setTimeout(f, 16);
function work() { const t = performance.now(); while (queue.length && performance.now() - t < 6) draw(queue.shift()); if (queue.length) soon(work); else busy = false; }

// Afternoon light from the left, whatever the hour is in the town.
const LIGHT = { uSun: [.62, .70, .36], uSunColor: [1.72, 1.52, 1.18], uSky: [.42, .50, .68], uGroundLight: [.30, .26, .24], uFog: [.02, .03, .04] }, PLAIN = { uNight: 0, uSnow: 0, uWet: 0, uLampCount: 0, uTime: 3.3, uWind: .4 };
const RING = { fence: ['fence_wall', 'fence_tower'], citywall: ['wall_mud', 'gate_mud'], stonewall: ['stone_wall', 'stone_gate'], starfort: ['star_wall', 'star_tower'] };
function draw({ c, name, dots }) {
    if (!stage) { stage = new THREE.Scene(); stage.userData.sort = false; solid = px.solid(); }
    const team = [.3, .62, .95], B = BUILDS[name], wall = B?.ring && wallOf(land, name), ring = wall ? [wall[0], wall[2]] : B?.ring && RING[name], [as, more] = lookOf(land, name) || [name], list = ring ? [[ring[1], 0, 0], [ring[0], -1.7, 0], [ring[0], 1.7, 0]] : [[as, 0, 0]], lots = []; let low = 1e9, high = -1e9, left = 1e9, right = -1e9, cx = 0, cy = 0;
    for (const [n, x, z] of list) { const m = model(n, { v: 0, ...more }), l = new Lot(m, solid, 1); l.add(x, 0, z, 0, 1, 1, .4, 0, team[0], team[1], team[2], 0); l.all(); stage.add(l.mesh); lots.push(l); const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i) + x, Z = p.getZ(i) + z, Y = p.getY(i), u = (X - Z) * .7071, v = Y * .866 - (X + Z) * .3536; left = Math.min(left, u); right = Math.max(right, u); low = Math.min(low, v); high = Math.max(high, v); } }
    cx = (left + right) / 2; cy = (low + high) / 2; const zoom = (dots - 2) / Math.max(right - left, high - low, .5), U = px.uniforms, kept = {}, ink = px.ink; for (const k in LIGHT) { kept[k] = U[k].value.clone(); U[k].value.set(...LIGHT[k]); } U.uSun.value.normalize(); for (const k in PLAIN) { kept[k] = U[k].value; U[k].value = PLAIN[k]; } const cloud = U.uCloud.value.z, reach = U.uReach.value.w, rain = ink.uRain.value, snow = ink.uSnowing.value, grade = ink.uGrade.value.clone(); U.uCloud.value.z = U.uReach.value.w = ink.uRain.value = ink.uSnowing.value = 0; ink.uGrade.value.set(1, 1, 1, .62);
    // The middle of the model's outline goes to the middle of the picture: along the screen to the right, and up.
    try { c.getContext('2d').putImageData(px.picture(stage, { w: dots, h: dots, x: cx * .7071 - cy * .3536, y: cy * .866, z: -cx * .7071 - cy * .3536, turn: .5, pitch: .5236, zoom }), 0, 0); }
    finally { for (const k in LIGHT) U[k].value.copy(kept[k]); for (const k in PLAIN) U[k].value = kept[k]; U.uCloud.value.z = cloud; U.uReach.value.w = reach; ink.uRain.value = rain; ink.uSnowing.value = snow; ink.uGrade.value.copy(grade); for (const l of lots) l.dispose(); }
}
