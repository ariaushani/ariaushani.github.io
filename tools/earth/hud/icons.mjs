import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1300, height: 1050 } });
await p.goto('http://127.0.0.1:8765/site.css'); 
await p.setContent('<style>body{margin:12px;background:#0d1218;color:#F2F5F7;font:10px sans-serif;display:flex;flex-wrap:wrap;gap:10px}div{width:84px;text-align:center}.icon{width:28px;height:28px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round}.icon.large{width:56px;height:56px;stroke-width:1.25}.icon .full{fill:currentColor;stroke:none}.icon .faint{opacity:.55}</style>');
await p.evaluate(async () => { const { NAMES, icon } = await import('http://127.0.0.1:8765/play/earth/icons.js'); for (const n of NAMES) { const d = document.createElement('div'); d.append(icon(n), document.createElement('br'), n); document.body.append(d); } });
await p.screenshot({ path: '/tmp/claude-0/s/666865733579/scratchpad/earth/hud/shots/icons.png' }); await b.close();
