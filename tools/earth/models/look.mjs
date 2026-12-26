// Pictures of models through the game's own paint. node look.mjs shots.json — shots: { name: { size, items, cam, … } } (see look.html). Pictures go to out/.
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; import { dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), here = dirname(fileURLToPath(import.meta.url)), shots = JSON.parse(process.argv[2].startsWith('{') ? process.argv[2] : readFileSync(process.argv[2]));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
    for (const [name, o] of Object.entries(shots)) {
        const page = await browser.newPage({ viewport: { width: o.size[0], height: o.size[1] } }); page.on('console', m => { const t = m.text(); if (!/GPU stall|deprecated/.test(t)) console.log('  ', t.slice(0, 1500)); }); page.on('pageerror', e => console.log('  error', String(e).slice(0, 3000)));
        await page.route('http://127.0.0.1:8765/look.html', r => r.fulfill({ contentType: 'text/html', body: readFileSync(here + '/look.html', 'utf8') })); await page.goto('http://127.0.0.1:8765/look.html'); await page.waitForFunction('window.ready', null, { timeout: 90000 });
        console.log(name, JSON.stringify(await page.evaluate(x => window.look(x), o))); await page.screenshot({ path: `${here}/out/${name}.png`, timeout: 120000 }); await page.close();
    }
} finally { await browser.close(); }
