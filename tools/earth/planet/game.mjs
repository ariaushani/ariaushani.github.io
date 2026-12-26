// The real page, as a player gets it: any error, and a picture of the title.
import { createRequire } from 'node:module'; const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), S = new URL('.', import.meta.url).pathname;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }); let n = 0; p.setDefaultTimeout(200000);
p.on('console', m => { const t = m.text(); if (/error|warn/i.test(m.type()) && !/ReadPixels|GPU stall/.test(t) && n++ < 8) console.log(m.type(), t.slice(0, 700)); }); p.on('pageerror', e => console.log('ERR', e.message, e.stack?.slice(0, 300)));
await p.goto('http://127.0.0.1:8765/play/earth/'); await p.waitForTimeout(+process.argv[2] || 60000); await p.screenshot({ path: S + 'shots/game.png' }); console.log(await p.evaluate(() => document.body.innerText.slice(0, 200))); await b.close();
