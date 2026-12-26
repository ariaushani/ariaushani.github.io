// node real.mjs names [views] : my models through the game's own paint, into real/. Views: b slant, a wide, e close, n night, 1 and 2 the lower levels, h half built.
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; import { dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), here = dirname(fileURLToPath(import.meta.url)), [names, views = 'b'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
    for (const name of names.split(',')) for (const v of views) {
        const V = { b: [36, 3.4, 18], a: [30, 4.6, 26], e: [30, 1.5, -20], n: [36, 3.4, 18], 1: [36, 5, 18], 2: [40, 11, 18], h: [36, 3.4, 18], t: [80, 3.6, 0] }[v], size = [960, 600];
        const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } }); page.on('console', m => { const t = m.text(); if (!/GPU stall|deprecated/.test(t)) console.log('  ', t.slice(0, 700)); }); page.on('pageerror', e => console.log('  error', String(e).slice(0, 900)));
        await page.route('http://127.0.0.1:8765/look.html', r => r.fulfill({ contentType: 'text/html', body: readFileSync(here + '/look.html', 'utf8') })); await page.goto('http://127.0.0.1:8765/look.html'); await page.waitForFunction('window.ready', null, { timeout: 120000 });
        const R = JSON.parse(readFileSync(here + '/sizes.json'))[name] || .6, shot = { size, night: v === 'n', time: +(process.env.TIME || 3.3), sea: name === 'rig' || name === 'port', items: [{ name: name === 'scaffold' || name === 'rubble' ? name : 'b_' + name, lod: v === '1' ? 1 : v === '2' ? 2 : 0, yaw: 0, run: 1, seed: .4, turret: +(process.env.TURRET || 0), barrel: +(process.env.BARREL || 0), built: v === 'h' ? .5 : 1 }], cam: { pitch: V[0], dist: V[1] * R / .6 * .66, yaw: 180 + V[2], up: .04, z: v === 'e' ? .12 : 0, fov: 26 } };
        console.log(name, v, JSON.stringify(await page.evaluate(x => window.look(x), shot))); await page.screenshot({ path: `${here}/real/${name}_${v}${process.env.AS || ''}.jpg`, type: 'jpeg', quality: 88, timeout: 120000 }); await page.close();
    }
} finally { await browser.close(); }
