// Touch, keyboard and reduced motion: small targets, sideways overflow, the long press, focus and its ring.
import { launch, open } from './lib.mjs';
const b = await launch(); try {
    for (const size of ['tiny', 'tall', 'side']) {
        const p = await open(b, size, { saved: { me: 6, t: 4000 } }), found = new Set();
        const measure = async name => { await p.waitForTimeout(700); for (const s of await p.evaluate(() => { const out = [], W = innerWidth;
            if (document.documentElement.scrollWidth > W) out.push(`page is ${document.documentElement.scrollWidth} wide`);
            for (const e of document.querySelectorAll('button, a, select, input, [tabindex="0"]')) { const r = e.getBoundingClientRect(); if (!r.width || !e.checkVisibility({ visibilityProperty: true })) continue; const on = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (!on || !e.contains(on) && !on.contains(e)) continue;
                if (r.width < 32 || r.height < 32) out.push(`${e.tagName}.${e.className || e.id} "${(e.getAttribute('aria-label') || e.textContent).slice(0, 24)}" ${Math.round(r.width)}×${Math.round(r.height)}`); }
            for (const e of document.querySelectorAll('#hud *')) { if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'hidden' && e.clientWidth && !e.closest('.goods, #goods, svg, .vh') && e.innerText?.trim() && getComputedStyle(e).textOverflow !== 'ellipsis' && !e.classList.contains('vh')) out.push(`cut: ${e.tagName}.${e.className || e.id} ${e.scrollWidth}>${e.clientWidth}`); } return out; })) if (!found.has(s)) { found.add(s); console.log(size, name, s); } };
        await measure('title'); await p.evaluate(() => { ui.mode = 'setup'; }); await measure('setup'); await p.evaluate(() => { ui.pick = nation('IND'); }); await measure('picked'); await p.evaluate(() => { open({ me: nation('IND') }); step(900); }); await measure('play');
        for (const s of ['build', 'talk', 'study', 'trade', 'world']) { await p.evaluate(s => act.screen(s), s); await measure(s); }
        await p.evaluate(() => hud.talk(nation('PAK'))); await measure('talk one'); await p.evaluate(() => { while (hud.back()); });
        await p.evaluate(() => { const u = game().units.filter(u => u.p === ui.me && !u.up); act.select(u.slice(0, 9).map(u => u.id)); }); await measure('many');
        await p.evaluate(() => { act.select([]); act.pause(true); }); await measure('menu'); await p.evaluate(() => act.pause(false)); await p.waitForTimeout(300);
        // The long press tells what a number means, and doesn't press the button.
        const c = await p.context().newCDPSession(p), r = await p.locator('[data-res="food"]').boundingBox(), at = [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }]; await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at }); await p.waitForTimeout(800); const up = await p.evaluate(() => { const n = document.getElementById('note'); return n && !n.hidden && n.innerText.slice(0, 40); }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); console.log(size, 'long press:', JSON.stringify(up));
        console.log(size, p.errors); await p.close();
    }
    const p = await open(b, 'desk', {}); await p.emulateMedia({ reducedMotion: 'reduce' }); const rings = [];
    await p.keyboard.press('Tab'); for (let i = 0; i < 9; i++) { rings.push(await p.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e); return `${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 18)} ${s.outlineStyle === 'none' ? 'NO RING' : 'ring'}`; })); await p.keyboard.press('Tab'); } console.log('tab:', rings.join(' | '));
    await p.locator('.title .acts button:has-text("New game")').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(400); console.log('focus in setup:', await p.evaluate(() => document.activeElement.tagName + ' ' + (document.activeElement.placeholder || document.activeElement.textContent)));
    await p.keyboard.type('ger'); await p.waitForTimeout(300); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); await p.waitForTimeout(500); console.log('picked by keys:', await p.evaluate(() => world.nations[ui.pick]?.name)); await p.locator('.picked .main').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(700); console.log('mode:', await p.evaluate(() => ui.mode));
    for (const [k, s] of [['b', 'build'], ['d', 'talk'], ['r', 'study'], ['e', 'trade'], ['w', 'world']]) { await p.keyboard.press(k); await p.waitForTimeout(350); console.log(k, await p.evaluate(() => `${ui.screen}, focus in the panel: ${!!document.activeElement.closest('#panel')}`), s); }
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); console.log('after Escape:', await p.evaluate(() => `${ui.screen} ${ui.mode} focus ${document.activeElement.id || document.activeElement.textContent.slice(0, 20) || document.activeElement.tagName}`));
    console.log('moving with reduced motion:', await p.evaluate(() => { const out = []; for (const e of document.querySelectorAll('#hud *')) { const s = getComputedStyle(e); if (parseFloat(s.animationDuration) > .05 && s.animationName !== 'none' || parseFloat(s.transitionDuration) > .05) out.push(e.className || e.id || e.tagName); } return [...new Set(out)].slice(0, 12); }));
} finally { await b.close(); }
