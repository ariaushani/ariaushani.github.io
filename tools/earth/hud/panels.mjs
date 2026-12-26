import { launch, open } from './lib.mjs';
const size = process.argv[2] || 'desk', only = process.argv[3]?.split(','), b = await launch(); try {
    const p = await open(b, size); await p.evaluate(() => { open({ me: nation('FRA') }); step(400); ui.mode = 'play'; }); await p.waitForTimeout(1100);
    const go = async (name, f, arg) => { if (only && !only.includes(name)) return; await p.evaluate(f, arg); await p.waitForTimeout(1100); await p.shot(`${size}-${name}`); };
    await go('none', () => {});
    for (const n of ['build', 'talk', 'study', 'trade', 'world']) await go(n, x => { ui.screen = x; }, n);
    await go('ask', () => { hud.talk(nation('DEU')); setTimeout(() => { const a = [...document.querySelectorAll('.ask')].find(x => /alliance|Alliance/.test(x.textContent)) || document.querySelector('.ask'); a.click(); setTimeout(() => a.scrollIntoView(), 100); }, 200); });
    await go('ask2', () => { hud.talk(nation('RUS')); setTimeout(() => { const a = [...document.querySelectorAll('.ask')].find(x => /Trade/.test(x.textContent)) || document.querySelector('.ask'); a.click(); setTimeout(() => document.querySelector('.ask-card.open').scrollIntoView(), 100); }, 200); });
    await go('unit', () => { ui.screen = null; const u = game().units.filter(u => u.p === ui.me); act.select([u[0].id]); });
    await go('many', () => { act.select(game().units.filter(u => u.p === ui.me).slice(0, 9).map(u => u.id)); });
    await go('base', () => { const x = game().buildings.find(b => b.p === ui.me && b.type === 'works') || game().buildings.find(b => b.p === ui.me && b.type === 'base'); act.select([x.id]); });
    await go('city', () => { act.select([]); act.city(world.nations[ui.me].capital); });
    await go('pause', () => { ui.mode = 'pause'; });
    await p.evaluate(() => { ui.mode = 'play'; }); await p.waitForTimeout(200); await go('help', () => { hud.screen('help'); });
    console.log(size, p.errors.slice(0, 12), await p.evaluate(() => { const c = [...costs].sort((a, b) => a - b); return { median: c[c.length >> 1], p95: c[Math.floor(c.length * .95)], max: c.at(-1), n: c.length }; }));
} finally { await b.close(); }
