// node t-life.mjs — buildings push trees aside, ground made level is followed, dispose() gives everything back, and another planet gets its own roads.
import { createRequire } from 'node:module'; import { readFile } from 'node:fs/promises';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), S = new URL('.', import.meta.url).pathname;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', e => console.log('ERR', e.message, e.stack?.slice(0, 500))); p.on('console', m => { const t = m.text(); if (!/ReadPixels|GPU stall/.test(t)) console.log(t.slice(0, 900)); });
for (const [k, dir] of [['__places', S], ['__planet', S + '../planet/']]) await p.route(`**/${k}/**`, async r => { const f = dir + r.request().url().split(`/${k}/`)[1].split('?')[0]; try { await r.fulfill({ body: await readFile(f), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('js') ? 'text/javascript' : 'application/octet-stream' }); } catch { await r.fulfill({ status: 404 }); } });
await p.goto('http://127.0.0.1:8765/__places/view.html?q=2&w=640&h=360'); await p.waitForFunction('window.done', null, { timeout: 180000 });
console.log(await p.evaluate(async () => {
    const out = [], { place, renderer, scene, terrain, world, view, cam } = window.parts; let places = window.parts.places; const { createPlaces } = await import('/play/earth/props.js'), { BUILDINGS } = await import('/play/earth/data.js');
    const say = (n, v) => out.push(n + ' ' + JSON.stringify(v)), count = () => ({ ...renderer.info.memory, trees: places.stats().trees });
    await window.shoot({ city: 'London', dist: 9, hours: -2, day: 160, dlat: 1.2 }); const at = place(52.7, .3), type = Object.keys(BUILDINGS)[0]; say('drawn', count());
    // buildings
    const near = () => { let n = 0; const a = places.group.children.find(m => m.name === 'trees').geometry.attributes, d = a.iPlace.data.array, s = a.iPlace.data.stride; for (let i = 0; i < places.stats().trees; i++) if (Math.hypot(d[i * s] - at[0], d[i * s + 1] - at[1], d[i * s + 2] - at[2]) * 256 < .6 && d[i * s + 7] > 0) n++; return n; };
    const state = { t: 0, buildings: [] }; for (let i = 0; i < 12; i++) places.update(view, state); say('trees within .6 before', near()); state.buildings.push({ id: 7, type, x: at[0], y: at[1], z: at[2] }); for (let i = 0; i < 40; i++) places.update(view, state); say('after a ' + type, near());
    const old = terrain.heightAt; terrain.heightAt = q => Math.hypot(q[0] - at[0], q[1] - at[1], q[2] - at[2]) * 256 < 1.5 ? .33 : old(q); places.settle(at, 1.5); for (let i = 0; i < 12; i++) places.update(view, state);
    { const a = places.group.children.find(m => m.name === 'trees').geometry.attributes.iPlace.data, d = a.array, s = a.stride; let up = 0, all = 0; for (let i = 0; i < places.stats().trees; i++) if (Math.hypot(d[i * s] - at[0], d[i * s + 1] - at[1], d[i * s + 2] - at[2]) * 256 < 1.45) { all++; if (Math.abs(d[i * s + 3] - .33) < 1e-4) up++; } say('raised with the ground', [up, all]); } terrain.heightAt = old;
    // Clicks on nothing: a pool marked dirty before anything was in it.
    say('ground use', [places.groundUse(place(51.5, -.1)), places.groundUse(at), places.groundUse(place(-4, -65))]);
    // away with it, and again, five times
    scene.remove(places.group); places.dispose(); renderer.render(scene, cam.eye); say('after dispose', { ...renderer.info.memory });
    for (let i = 0; i < 2; i++) { const parts = { ...window.parts, world: i ? { ...world, kind: 'made' } : world }; const t = performance.now(); places = window.parts.places = await createPlaces(parts); scene.add(places.group); say(i ? 'made planet, ms' : 'earth again, ms', Math.round(performance.now() - t)); await places.warm(undefined, view); renderer.render(scene, cam.eye); say('drawn', count()); scene.remove(places.group); places.dispose(); renderer.render(scene, cam.eye); say('after dispose', { ...renderer.info.memory }); }
    return out.join('\n');
}));
await b.close();
