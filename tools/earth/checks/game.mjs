// Drives the real page. node game.mjs <script.mjs> [w h] : the script exports default async ({p, g, shot, log, wait}).
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs'; const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [,, script, W = 1280, H = 720] = process.argv, root = process.env.ROOT || '/home/user/ariaushani.github.io', base = 'http://127.0.0.1:8765', dir = new URL('./shots/', import.meta.url).pathname;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: +W, height: +H }, hasTouch: !!process.env.TOUCH, isMobile: !!process.env.TOUCH, deviceScaleFactor: +(process.env.DPR || 1) }), p = await c.newPage(); const seen = new Map();
const note = s => { seen.set(s, (seen.get(s) || 0) + 1); if (seen.get(s) === 1) console.log(s); };
p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver Message/.test(m.text())) note(m.type() + ' ' + m.text().slice(0, 1200)); }); p.on('pageerror', e => note('ERR ' + (e.stack || e.message || String(e)).slice(0, 1200))); p.on('response', r => { if (r.status() >= 400) note(r.status() + ' ' + r.url()); });
const TYPES = { js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', html: 'text/html' };
if (root !== '/home/user/ariaushani.github.io') await p.route(u => u.pathname.startsWith('/play/earth/'), r => { let f = root + new URL(r.request().url()).pathname; if (f.endsWith('/')) f += 'index.html'; return fs.existsSync(f) ? r.fulfill({ contentType: TYPES[f.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }); });
await p.route('**/play/earth/main.js', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(root + '/play/earth/main.js', 'utf8') + '\nglobalThis.G = { ui, act, get state() { return state; }, get view() { return view; }, get world() { return world; }, get hud() { return hud; }, get minds() { return minds; }, sim, talk, play };' }));
if (process.env.Q) await p.addInitScript(`try { localStorage.setItem('earth-quality', '${process.env.Q}') } catch {}`);
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a), wait = ms => p.waitForTimeout(ms);
await p.goto(base + '/play/earth/');
const tools = { p, log, wait, g: (f, a) => p.evaluate(f, a), shot: async n => { await p.screenshot({ path: dir + n + '.png', timeout: 180000 }); log('shot', n); }, mode: (m, t = 300000) => p.waitForFunction(m => globalThis.G?.ui.mode === m, m, { timeout: t }) };
try { await (await import(pathToFileURL(script))).default(tools); } catch (e) { console.log('STOPPED', String(e).slice(0, 800)); try { await tools.shot('stopped'); } catch { /* no picture */ } }
for (const [s, n] of seen) if (n > 1) console.log('×' + n, s.slice(0, 160)); await b.close();
