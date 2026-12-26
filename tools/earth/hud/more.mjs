import { launch, open } from './lib.mjs';
const size = process.argv[2] || 'tall', only = process.argv[3]?.split(','), b = await launch(); try {
    const p = await open(b, size, { guide: true, saved: { me: 6, t: 4000 } }); const touch = size !== 'desk' && size !== 'wide';
    const go = async (name, f, wait = 900) => { if (f) await p.evaluate(f); await p.waitForTimeout(wait); if (!only || only.includes(name)) await p.shot(`${size}-${name}`); };
    await go('title'); await go('setup0', () => { ui.pick = -1; ui.mode = 'setup'; }); await go('setup1', () => { ui.pick = nation('IND'); });
    await go('goal', () => { open({ me: nation('IND') }); step(30); }, 3400);
    await p.evaluate(() => { document.querySelector('#goal .shut').click(); step(900); }); await go('alerts', () => { hud.alert('France has declared war on you', null, 'bad', nation('FRA')); hud.alert('Refinery finished', [0, 0, 1], 'good'); hud.alert('Your forces near Delhi are under fire', [0, 0, 1], 'bad'); });
    await go('place', () => { act.place('steelworks'); ui.placing.place = [0, 0, 1]; ui.placing.ok = false; ui.placing.why = 'Too close to another building.'; });
    await p.evaluate(() => { ui.placing = null; document.querySelector('[data-res="food"]').click(); }); await go('note');
    await p.evaluate(() => { document.querySelector('[data-res="food"]').click(); document.querySelector('#raws').click(); }); await go('raws'); await p.evaluate(() => document.querySelector('#raws').click());
    if (touch) { await p.evaluate(() => document.querySelector('.mapdoor').click()); await go('map'); }
    await go('fly', () => { hud.back(); const all = game().units.filter(u => u.p === ui.me && ['fighter', 'bomber'].includes(u.line)); act.select(all.slice(0, 6).map(u => u.id)); });
    await go('over', () => { step(1800, false); game().over = { winner: nation('USA'), why: 'alone', won: false }; ui.mode = 'over'; });
    console.log(size, p.errors.slice(0, 12));
} finally { await b.close(); }
