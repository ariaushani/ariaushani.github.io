import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
export const S = '/tmp/claude-0/s/666865733579/scratchpad/earth', { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
export const SIZES = { desk: [1280, 720, 'near.jpg'], wide: [2560, 1080, 'wide.jpg'], tall: [390, 844, 'tall.jpg'], tiny: [360, 640, 'sand.jpg'], side: [844, 390, 'near.jpg'], low: [640, 360, 'near.jpg'], least: [568, 320, 'near.jpg'], mid: [960, 540, 'near.jpg'], slate: [768, 1024, 'tall.jpg'] };
export async function open(browser, size, harness = {}, back) {
    const [width, height, pic] = SIZES[size], touch = ['tall', 'tiny', 'side', 'low', 'least', 'slate'].includes(size), ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch }), page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(`${e.message} ${String(e.stack).split('\n')[1]}`)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route('**/play/earth/main.js', r => r.fulfill({ contentType: 'text/javascript', body: readFileSync(`${S}/hud/stage.js`, 'utf8') }));
    await page.route('**/hudtest/*', r => r.fulfill({ path: `${S}/hud/stub/${r.request().url().split('/').pop()}` }));
    await page.addInitScript(h => { window.HARNESS = h; if (!h.guide) try { localStorage.setItem('earth-guide', 'done'); } catch {} }, { touch, ...harness });
    await page.goto('http://127.0.0.1:8765/play/earth/'); await page.addStyleTag({ content: `#stage{background:url(/hudtest/${back || pic}) center/cover}` });
    try { await page.waitForFunction(() => window.ready, null, { timeout: 40000 }); } catch (e) { console.log('NOT READY', errors); throw e; }
    page.errors = errors; page.shot = name => page.screenshot({ path: `${S}/hud/shots/${name}.png` }); return page;
}
export const launch = () => chromium.launch({ args: ['--disable-gpu'] });
