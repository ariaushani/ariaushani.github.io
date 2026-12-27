// What the phone shows for a game played by text:   node tools/shot.mjs <version> <file.json|first> <out.png> [base address]
//   It opens the real page at 390 x 844 with that saved game, waits for the picture and photographs it. "first" is the page before one begins.
import fs from 'node:fs'; import { createRequire } from 'node:module'; const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [id, file, out, base = 'http://127.0.0.1:8820/play/society/'] = process.argv.slice(2), s = file === 'first' ? null : JSON.parse(fs.readFileSync(file, 'utf8')), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true })).newPage();
try {
    p.on('pageerror', e => console.error('page error:', e.message)); await p.goto(base + 'index.html'); await p.waitForFunction(() => globalThis.society?.stage, null, { timeout: 40000 });
    if (!s) { await p.evaluate(id => society.open(id), id); await p.waitForTimeout(3500); } else { await p.evaluate(([id, s]) => society.open(id, { s }), [id, s]); await p.waitForFunction(() => society.page || society.s?.over, null, { timeout: 30000 }); await p.waitForTimeout(s.over ? 9000 : 4500); }
    await p.screenshot({ path: out }); console.log('picture:', out);
} finally { await b.close(); }
