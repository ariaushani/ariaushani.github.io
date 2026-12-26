// node ground.mjs name '{"types":["farm"],"lat":49,"lon":2,"dist":5}' [army.js patch: from=>to] : a picture on the true ground, into real/g_<name>.jpg
import { createRequire } from 'node:module'; import { readFile } from 'node:fs/promises'; import { dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), here = dirname(fileURLToPath(import.meta.url)), army = here + '/../army/', shots = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
    const p = await b.newPage({ viewport: { width: 960, height: 600 } }); p.on('console', m => { const t = m.text(); if (!/ReadPixels|GPU stall/.test(t)) console.log(t.slice(0, 900)); }); p.on('pageerror', e => console.log('ERR', e.message));
    await p.route('**/__army/**', async r => { const n = r.request().url().split('/__army/')[1].split('?')[0]; await r.fulfill({ body: await readFile(n === 'scenes.js' ? here + '/scenes.js' : army + n), contentType: n.endsWith('.html') ? 'text/html' : 'text/javascript' }); });
    for (const f of ['army.js', 'paint.js']) if (process.env[f.slice(0, -3).toUpperCase()]) await p.route('**/play/earth/' + f, async r => { let t = await readFile('/home/user/ariaushani.github.io/play/earth/' + f, 'utf8'); for (const s of process.env[f.slice(0, -3).toUpperCase()].split('@@')) { const [a, c] = s.split('=>>'); if (!t.includes(a)) console.log('NOT FOUND', a); t = t.replace(a, c); } await r.fulfill({ body: t, contentType: 'text/javascript' }); });
    await p.goto('http://127.0.0.1:8765/__army/stage.html?q=2&w=960&h=600&sub=0'); await p.waitForFunction('window.done', null, { timeout: 240000 });
    for (let i = 0; i < shots.length; i += 2) {
        await p.evaluate(o => S.scenes.sites(o), JSON.parse(shots[i + 1])); console.log(shots[i], JSON.stringify(await p.evaluate(async () => { S.run(.3); S.render(); await S.paint(); S.run(.1); S.render(); await S.paint(); S.render(); return S.heights; }))); await p.screenshot({ path: `${here}/real/g_${shots[i]}.jpg`, type: 'jpeg', quality: 88, timeout: 120000 });
    }
} finally { await b.close(); }
