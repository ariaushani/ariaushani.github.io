// Checks every model file and all ways of painting. node t-models.mjs  (needs the static server on 8765)
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), at = 'http://127.0.0.1:8765/play/earth/';
const MINE = 'tank mech artillery rockets sam radarcar truck soldier soldier_walk1 soldier_walk2 soldier_fire special heli fighter strike bomber uav transport corvette destroyer submarine carrier m_cruise m_ballistic m_sam'.split(' ');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0;
try {
    const page = await browser.newPage({ viewport: { width: 320, height: 200 } }); page.on('pageerror', e => { bad++; console.log('error', String(e).slice(0, 800)); });
    await page.route('http://127.0.0.1:8765/t.html', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><canvas id=c></canvas>' })); await page.goto('http://127.0.0.1:8765/t.html');
    const out = await page.evaluate(async ([at, MINE]) => {
        const [THREE, { onPlanet }, { loadModels, KINDS }, P, data] = await Promise.all(['lib/three.js', 'shared.js', 'models.js', 'paint.js', 'data.js'].map(f => import(at + f))), wrong = [], rows = [], models = await loadModels();
        for (const n of MINE) if (!models.has(n)) wrong.push('missing ' + n);
        for (const u of Object.keys(data.UNITS || {})) if (!models.has(u)) wrong.push('no model for unit ' + u);
        for (const n of models.names) {
            const m = models.get(n); let last = Infinity; if (m.levels.length !== 3) wrong.push(n + ' levels ' + m.levels.length);
            for (const g of m.levels) { const p = g.attributes.position, i = g.index, c = p.count; for (const v of p.array) if (!Number.isFinite(v)) { wrong.push(n + ' not a number'); break; } let top = 0; for (const v of i.array) if (v > top) top = v; if (top >= c) wrong.push(n + ' index'); if (i.count > last) wrong.push(n + ' levels not falling'); last = i.count; const s = g.attributes.aStuff; for (let k = 0; k < c; k++) if (s.getX(k) >= P.STUFF.length) { wrong.push(n + ' stuff'); break; } }
            if (MINE.includes(n)) rows.push([n, m.levels.map(g => g.index.count / 3), m.size.map(v => +v.toFixed(2)), Object.entries(m.spots).map(([k, v]) => k + (Array.isArray(v[0]) ? '×' + v.length : '')).join(' ')]);
        }
        const t = models.get('tank'), a = t.at('muzzle', 0, { turret: 0, barrel: 0 }, []), b = t.at('muzzle', 0, { turret: Math.PI / 2, barrel: 0 }, []), c = t.at('muzzle', 0, { turret: 0, barrel: .3 }, []);
        if (!(a[2] > .1 && b[0] > .1 && Math.abs(b[2]) < .06 && c[1] > a[1] + .02)) wrong.push('aim ' + JSON.stringify([a, b, c]));
        for (const antialias of [true, false]) {
            const canvas = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas, antialias }); r.setSize(320, 200); r.shadowMap.enabled = true; r.debug.onShaderError = (gl, p, v, f) => wrong.push('shader ' + gl.getShaderInfoLog(v) + gl.getShaderInfoLog(f)); const paint = P.createPaint({ renderer: r }), scene = new THREE.Scene(), sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.position.set(5, 3, 1); scene.add(sun, sun.target);
            for (const n of models.names) for (const g of [0, 1]) { const q = P.copies(models.get(n).levels[2], 2); P.put(q, 0, { place: [1, 0, 0], way: [0, 1, 0], turret: 1, run: 1, rolled: .1 }); P.put(q, 1, { place: [1, 0, 0], way: [0, 0, 1], damage: 1, built: .5 }); P.done(q, 2); scene.add(onPlanet(new THREE.Mesh(q, g ? paint.ghost : paint))); }
            const cam = new THREE.PerspectiveCamera(40, 1.6, .1, 50); cam.position.set(3, 2, 2); cam.lookAt(0, 0, 0); r.render(scene, cam); const e = r.getContext().getError(); if (e) wrong.push('gl error ' + e); r.dispose();
        }
        return { wrong, rows, all: models.names.length };
    }, [at, MINE]);
    for (const [n, t, s, spots] of out.rows) console.log(n.padEnd(14), t.join(' / ').padEnd(20), s.join(' × ').padEnd(20), spots); bad += out.wrong.length; for (const w of out.wrong) console.log('WRONG', w); console.log(`${out.all} models, ${bad} faults`);
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
