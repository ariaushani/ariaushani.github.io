// Walks through the first hints by doing what each one asks.
import { launch, open } from './lib.mjs';
const b = await launch(); try {
    const p = await open(b, process.argv[2] || 'desk', { guide: true }); await p.evaluate(() => { open({ me: nation('ITA') }); });
    const see = t => p.waitForFunction(t => document.querySelector('#goal b')?.textContent === t && !document.querySelector('#goal .well') && !document.querySelector('#goal').hidden, t, { timeout: 12000 }).then(() => console.log('shown:', t));
    await see('This is your country'); await p.evaluate(() => { view.cam.dist = 12; });
    await see('What it lives on'); await p.click('#goal .text'); await p.hover('[data-res="money"]'); if (process.argv[2] === 'tall') await p.click('[data-res="money"]');
    await see('Build something'); await p.click('#goal .text'); await p.waitForTimeout(500); await p.shot('guide-build'); await p.evaluate(() => { act.screen(null); const s = game(), me = ui.me; game().nations[me].stock.money += 40; for (const c of s.cities.filter(c => c.owner === me)) for (let k = 0; k < 40; k++) { const q = world.cities[c.i], v = [q.x + Math.cos(k) * .012, q.y + Math.sin(k) * .012, q.z], l = Math.hypot(...v), at = { x: v[0] / l, y: v[1] / l, z: v[2] / l }; if (sim.canPlace(s, me, 'solar', at).ok || sim.canPlace(s, me, 'solar', at.x, at.y, at.z)?.ok) { const r = act.order({ do: 'build', type: 'solar', ...at }); if (r.ok) return; } } });
    await see('Raise a force'); await p.click('#goal .text'); await p.waitForTimeout(400); await p.shot('guide-force'); await p.click('.make:not(.off)');
    await see('Give an order'); await p.evaluate(() => { const u = game().units.find(u => u.p === ui.me && !u.up); act.order({ do: 'move', ids: [u.id], x: u.x, y: u.y + .02, z: u.z }); });
    await see('Make a friend'); await p.click('#goal .text'); await p.waitForTimeout(400); await p.shot('guide-friend'); await p.locator('.ask:has-text("Trade agreement")').click(); await p.waitForTimeout(300); await p.locator('.work .send').click();
    await see('Look ahead'); await p.evaluate(() => act.screen(null)); await p.waitForTimeout(300); await p.click('#goal .text'); await p.waitForTimeout(400); await p.locator('.tech.ready').first().click();
    await see('The rest is yours'); await p.evaluate(() => act.screen(null)); await p.waitForTimeout(400); await p.shot('guide-last'); console.log(p.errors);
} catch (e) { console.log(String(e).slice(0, 300)); } finally { await b.close(); }
