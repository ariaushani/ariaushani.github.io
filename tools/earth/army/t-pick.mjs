// node t-pick.mjs  Clicks on and between figures, at several distances, from a stage of its own.
import { createRequire } from 'node:module'; import { readFile } from 'node:fs/promises';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), D = new URL('.', import.meta.url).pathname; let bad = 0; const ok = (c, s) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', s); };
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => { bad++; console.log('ERR', e.message, e.stack?.slice(0, 500)); }); await p.route('**/__army/**', async r => { const f = D + r.request().url().split('/__army/')[1].split('?')[0]; await r.fulfill({ body: await readFile(f), contentType: f.endsWith('.html') ? 'text/html' : 'text/javascript' }).catch(() => r.abort()); });
    await p.goto('http://127.0.0.1:8765/__army/stage.html?q=0'); await p.waitForFunction('window.done', null, { timeout: 180000 });
    const out = await p.evaluate(async () => {
        const res = [], lat = 50.2, lon = 33.4; S.game('UKR'); S.disc(lat, lon, 14); const at = (e, n) => S.at(lat, lon, e, n), kinds = ['tank', 'mech', 'infantry', 'artillery', 'rockets', 'sam', 'special'], us = kinds.map((l, i) => S.unit('UKR', l, at((i % 4 - 1.5) * 3.2, (i >> 2) * 3 - 1.4)));
        const base = S.build('UKR', 'airbase', at(2.6, 2.2)), jets = [0, 1, 2].map(() => S.unit('UKR', 'fighter', at(2.6, 2.2), { home: base.id, up: false })); const foe = S.unit('RUS', 'tank', at(-4.6, 4.2), { seen: [S.view.me] });
        const px = id => { const v = S.army.place(id).clone().project(S.view.camera); return [(v.x + 1) / 2 * 960, (1 - v.y) / 2 * 540]; };
        for (const dist of [6, 9, 12, 16, 22]) { S.look({ lat, lon, dist, hours: 2, head: 25 }); S.speed = 0; S.run(.3); for (const u of [...us, foe]) { const [x, y] = px(u.id); if (x < 10 || y < 10 || x > 950 || y > 530) continue; const got = S.army.pick(x, y), h = S.army.hull(u.id, {}); res.push([`${u.line} at ${dist}: the middle`, got === u.id, got]); const g = S.army.pick(x + 9, y + 7); res.push([`${u.line} at ${dist}: beside the middle`, g === u.id, g]); void h; }
            const [x, y] = px(base.id); if (x > 10 && y > 10 && x < 950 && y < 530) { const ids = new Set(); for (let i = -14; i <= 14; i++) for (let j = -8; j <= 8; j++) ids.add(S.army.pick(x + i * 90 / dist * .8, y + j * 90 / dist * .8)); res.push([`air base at ${dist}: can be chosen`, ids.has(base.id), [...ids].join(' ')]); res.push([`a squadron on it at ${dist}`, jets.some(j => ids.has(j.id)), '']); }
            res.push([`open ground at ${dist}`, S.army.pick(...(() => { const v = S.at(lat, lon, 0, -3.4), q = S.cam.screen(v, S.terrain.heightAt(v)); return [q.x, q.y]; })()) === 0, '']); }
        return res;
    });
    for (const [s, c, more] of out) ok(c, s + (c ? '' : ' → ' + more));
} catch (e) { bad++; console.log('FAILED', e.message.slice(0, 1200)); } finally { await b.close(); } console.log(bad ? bad + ' wrong' : 'all right', 'ENDED'); process.exitCode = bad ? 1 : 0;
