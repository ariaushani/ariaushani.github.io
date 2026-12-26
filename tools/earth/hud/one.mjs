import { launch, open } from './lib.mjs';
const b = await launch(); try {
    const p = await open(b, 'desk', {}, 'space.jpg'); await p.waitForTimeout(500); await p.shot('title');
    await p.evaluate(() => { ui.mode = 'setup'; }); await p.waitForTimeout(300); await p.evaluate(() => { ui.pick = nation('FRA'); }); await p.waitForTimeout(400); await p.shot('setup');
    await p.addStyleTag({ content: `#stage{background:url(/hudtest/near.jpg) center/cover}` });
    await p.evaluate(() => { open({ me: nation('FRA') }); step(60); }); await p.waitForTimeout(1200); await p.shot('play');
    console.log(p.errors.slice(0, 12), await p.evaluate(() => ({ units: game().units.filter(u => u.p === ui.me).length, t: game().t, offers: game().offers.length })));
} finally { await b.close(); }
