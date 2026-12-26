// Puts the picture together: the planet, what stands on it, what happens there, and the light it all shares.
import * as THREE from './lib/three.js';
import { chord, clamp, createBend, gap2, lonOf } from './globe.js';
import { createCamera } from './camera.js';
import { shared } from './shared.js';
import { createTerrain } from './terrain.js';
import { createWater } from './water.js';
import { createSky } from './sky.js';
import { createLight } from './light.js';
import { loadModels } from './models.js';
import { createPaint } from './paint.js';
import { createPlaces } from './props.js';
import { createArmy } from './army.js';
import { createMarks } from './marks.js';
import { createFx } from './fx.js';

const RATIO = [1, 1.25, 1.75, 2];                             // how many dots a pixel may have, by quality

export function createView({ canvas, quality }) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality > 0, powerPreference: 'high-performance', alpha: false, stencil: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = quality > 0; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
    const bend = createBend(), cam = createCamera({ shared, bend }); let scene = null, parts = {}, terrain = null, world = null, army = null, marks = null, fx = null, w = 1, h = 1, ratio = 1, slow = 0, drawn = [];
    const seen = { state: null, k: 0, now: 0, dt: 0, me: -1, sel: new Set(), hover: 0, ghost: null, map: 'none', eye: cam.eye.position, camera: cam.eye, cam, dist: cam.dist, near: 0, width: 1, height: 1, bend };

    const view = {
        cam, camera: cam.eye, bend, shared, renderer, get parts() { return parts; }, get scene() { return scene; }, get terrain() { return terrain; }, stats: { calls: 0, triangles: 0, ms: 0, ratio: 1 },
        resize() {
            w = Math.max(1, canvas.clientWidth); h = Math.max(1, canvas.clientHeight); ratio = Math.min(devicePixelRatio || 1, RATIO[quality]) * view.sharp; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); cam.resize(w, h); seen.width = w; seen.height = h;
        },
        sharp: 1,                                              // goes down when the machine can't keep up, and up again when it can
        // Another planet: everything on the old one goes, and the new one is made, a piece at a time.
        async load(planet, look, step = () => {}) {
            view.setState(null); const { models, paint } = parts; for (const name of ['places', 'light', 'sky', 'water', 'terrain']) parts[name]?.dispose?.(); world = planet; terrain = null; cam.ground = () => 0; scene = new THREE.Scene(); parts = { scene, renderer, shared, world, look, quality, bend, cam, state: null, models, paint };
            const add = async (name, share, make) => { step(share, name); await new Promise(go => setTimeout(go)); const made = parts[name] = await make(parts); if (made?.group) scene.add(made.group); return made; };
            terrain = await add('terrain', .1, createTerrain); cam.ground = p => terrain.heightAt(p); await add('water', .3, createWater); await add('sky', .35, createSky); await add('light', .5, createLight);
            if (!models) { await add('models', .55, () => loadModels()); await add('paint', .85, createPaint); } await add('places', .9, createPlaces); step(1, 'places');
        },
        // The middle of the morning there.
        morning(p) { parts.sky?.noon?.(lonOf(p), -2.6); },
        // A new war, or null for the empty planet behind the title.
        setState(state) {
            scene?.remove(...drawn); drawn = []; for (const o of [army, marks, fx]) o?.dispose?.();
            army = marks = fx = null; parts.state = seen.state = state; if (!state) return;
            const put = o => { drawn.push(o.group); scene.add(o.group); return o; };
            army = parts.army = put(createArmy(parts)); marks = parts.marks = put(createMarks(parts)); fx = parts.fx = put(createFx(parts));
        },
        see(state) { fx?.see(state); army?.see?.(state); parts.places.see?.(state); },
        frame({ state, k, now, dt, me, sel, hover, ghost, map }) {
            if (!terrain) return; const t = performance.now(); Object.assign(seen, { state, k, now, dt, me, sel, hover, ghost, map }); cam.update(dt); seen.dist = cam.dist; seen.near = cam.near;
            if (shared.uTime) shared.uTime.value = now / 1000;
            parts.sky.update?.(seen); parts.light.update?.(seen); terrain.update(seen); parts.water.update?.(seen); parts.places.update?.(seen, state);
            if (state && army) { army.update(seen); marks.update(seen); fx.update(seen); } parts.paint.update?.(seen);
            renderer.info.reset(); renderer.render(scene, cam.eye); marks?.over?.(seen);
            const { calls, triangles } = renderer.info.render, ms = performance.now() - t; Object.assign(view.stats, { calls, triangles, ms, ratio });
            // Too slow for a while: fewer dots first, since that is seen least.
            if (dt > 0 && dt < .2) { slow = slow * .97 + (dt > 1 / 28 ? 1 : dt < 1 / 50 ? -1 : 0) * .03; if (slow > .6 && view.sharp > .55) { view.sharp = Math.max(.55, view.sharp - .15); slow = 0; view.resize(); } else if (slow < -.9 && view.sharp < 1) { view.sharp = Math.min(1, view.sharp + .1); slow = 0; view.resize(); } }
        },
        // What is under a point of the screen: the place on the ground, and a unit, a building or a city if one is there.
        pick(x, y) {
            const place = terrain?.pick(cam.ray(x, y)) || null, state = seen.state, id = army?.pick(x, y) || 0; let unit = null, building = null, city = -1;
            if (state && id) { unit = state.units.find(u => u.id === id) || null; building = unit ? null : state.buildings.find(b => b.id === id) || null; }
            if (state && !unit && !building && place) {
                const o = { x: place[0], y: place[1], z: place[2] }; let best = chord(clamp(cam.dist * .035, 1.2, 9));
                for (const c of world.cities) { const d = gap2(c, o); if (d < best) { best = d; city = c.i; } }
            }
            return { place, unit, building, city };
        },
        inside: (x0, y0, x1, y1) => army ? army.inside(x0, y0, x1, y1) : [],
        screen: (p, alt) => cam.screen(p, alt),
        mark(place, kind) { marks?.mark?.(place, kind); },
        // Makes ready what can be seen from where the eye is now.
        async warm(share = () => {}, most = 7000) {
            cam.update(0); Object.assign(seen, { dist: cam.dist, near: cam.near, map: seen.map }); parts.sky.update?.(seen); parts.light.update?.(seen);
            // A slow machine shows what it has when the time is up; the rest comes as you look.
            const end = performance.now() + most, late = {}, tell = (from, part, by) => x => { if (performance.now() > by) throw late; share(from + x * part); };
            for (const work of [() => terrain.warm?.(tell(0, .6, end - most * .35), cam.eye, h), () => parts.places.warm?.(tell(.6, .4, end), { camera: cam.eye, dist: cam.dist, height: h })]) try { await work(); } catch (e) { if (e !== late) throw e; }
        },
        dispose() { view.setState(null); renderer.dispose(); }
    };
    view.resize();
    return view;
}
