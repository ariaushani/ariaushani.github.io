// Pictures of the planet alone, from the game's own terrain, water, sky and light.
import { createRequire } from 'node:module'; const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const base = 'http://127.0.0.1:8765/play/earth/', out = process.argv[2], views = JSON.parse(process.argv[3]), W = +(process.argv[4] || 1280), H = +(process.argv[5] || 720), Q = +(process.argv[6] || 2);
const html = `<!doctype html><meta charset=utf-8><style>html,body{margin:0;background:#000;height:100%}canvas{width:100vw;height:100vh;display:block}</style><canvas id=c></canvas><script type=module>
import * as THREE from './lib/three.js'; import { createBend, place } from './globe.js'; import { createCamera } from './camera.js'; import { shared } from './shared.js'; import { loadWorld, loadLook } from './world.js';
import { createTerrain } from './terrain.js'; import { createWater } from './water.js'; import { createSky } from './sky.js'; import { createLight } from './light.js';
const canvas = document.getElementById('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.setPixelRatio(devicePixelRatio); renderer.setSize(innerWidth, innerHeight, false);
const world = await loadWorld(), look = await loadLook(world, { size: 4096 }), scene = new THREE.Scene(), bend = createBend(), cam = createCamera({ shared, bend }); cam.resize(innerWidth, innerHeight);
const parts = { scene, renderer, shared, world, look, quality: ${Q}, bend, cam }, all = {};
for (const [n, f] of [['terrain', createTerrain], ['water', createWater], ['sky', createSky], ['light', createLight]]) { const m = all[n] = parts[n] = await f(parts); if (m?.group) scene.add(m.group); }
cam.ground = p => all.terrain.heightAt(p); let now = 4e5;
window.shot = async (lat, lon, dist, head = 0, sun) => { cam.look(place(lat, lon), dist, true); cam.head = 0; cam.turn(head); cam.still(); if (sun) all.sky.sun?.(...sun);
  for (let i = 0; i < 40; i++) { now += 33; cam.update(.033); shared.uTime.value = now / 1000; const seen = { state: null, k: 0, now, dt: .033, me: -1, sel: new Set(), hover: 0, eye: cam.eye.position, camera: cam.eye, cam, dist: cam.dist, near: cam.near, width: innerWidth, height: innerHeight, bend, map: 'none' };
    all.sky.update(seen); all.light.update(seen); all.terrain.update(seen); all.water.update?.(seen); if (i > 36) renderer.render(scene, cam.eye); await new Promise(r => setTimeout(r)); } return renderer.info.render.triangles; };
window.ready = true;
</script>`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
p.on('console', m => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 900))); p.on('pageerror', e => console.log('ERR', e.stack?.slice(0, 900)));
await p.route(base + 'shot.html', r => r.fulfill({ contentType: 'text/html', body: html })); await p.goto(base + 'shot.html');
await p.waitForFunction('window.ready', null, { timeout: 240000 });
for (const [name, ...v] of views) { const t = Date.now(), n = await p.evaluate(v => window.shot(...v), v); await p.screenshot({ path: `${out}/${name}.png`, timeout: 120000 }); console.log(name, n, 'triangles', Date.now() - t, 'ms'); }
await b.close();
