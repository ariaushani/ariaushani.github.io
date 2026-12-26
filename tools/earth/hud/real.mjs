// The real page, with the real view: title, setup, a war, the panels over it.
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), S = '/tmp/claude-0/s/666865733579/scratchpad/earth/hud/shots', [w, h] = (process.argv[2] || '960x540').split('x').map(Number), tag = process.argv[2] ? `real${w}` : 'real', touch = w < 700;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), t0 = Date.now(), t = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`; try {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text())); p.on('requestfailed', r => errors.push(`failed ${r.url()}`)); p.on('response', r => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
    const shot = n => p.screenshot({ path: `${S}/${tag}-${n}.png`, timeout: 60000 }).then(() => console.log(t(), n)), mode = m => p.waitForSelector(`#stage[data-mode="${m}"]`, { timeout: 150000 });
    await p.goto('http://127.0.0.1:8765/play/earth/', { timeout: 60000 }); await mode('title'); await p.waitForTimeout(2500); await shot('title');
    await p.locator('.title .acts button:has-text("New game")').click(); await mode('setup'); await p.fill('.choose input', 'fra'); await p.waitForTimeout(400); await p.locator('.choose .row').first().click(); await p.waitForTimeout(3500); await shot('setup');
    await p.locator('.picked .main').click(); await p.waitForTimeout(600); await shot('loading').catch(e => console.log('no loading shot')); await mode('play'); await p.waitForTimeout(5000); await shot('play');
    if (process.argv[3] !== 'short') { await p.locator('#rail button').nth(1).click(); await p.waitForTimeout(2500); await shot('talk'); await p.locator('#rail button').nth(0).click(); await p.waitForTimeout(1500); await shot('build'); }
    console.log(errors.slice(0, 10));
} finally { await b.close(); }
