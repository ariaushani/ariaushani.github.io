// With the lead's game.mjs: the interface over the real game, with real presses on the globe.
export default async ({ p, g, log, wait, mode }) => {
    const size = p.viewportSize().width, shot = async n => { await g(() => { globalThis.DRAW = true; return new Promise(go => { let n = 0; const f = () => ++n > 3 ? go() : requestAnimationFrame(f); f(); }); }); await p.screenshot({ path: `/tmp/claude-0/s/666865733579/scratchpad/earth/hud/shots/game${size}-${n}.png`, timeout: 180000 }); await g(() => { globalThis.DRAW = false; }); log(n); };
    await mode('title'); await g(() => { const r = G.view.renderer, real = r.render.bind(r); globalThis.DRAW = false; r.render = (...a) => globalThis.DRAW || a[0] !== G.view.scene ? real(...a) : undefined; }); await wait(500); await shot('title');
    await g(() => { const i = G.world.nations.findIndex(n => n.code === 'FRA'); return G.act.start({ me: i, level: 'fair', seed: 7 }); }); await mode('play'); log('playing'); await wait(1500); await shot('play');
    log('minimap view', await g(() => ({ cam: !!G.view.camera, bend: !!G.view.bend, riding: G.view.cam.riding, dist: G.view.cam.dist })));
    // A unit pressed on the globe, then sent somewhere.
    const at = await g(() => { const u = G.state.units.find(u => u.p === G.ui.me && u.line === 'tank' && !u.up) || G.state.units.find(u => u.p === G.ui.me && !u.up), q = G.view.cam.screen?.([u.x, u.y, u.z]) || G.view.project?.([u.x, u.y, u.z]); return { u: u.id, line: u.line, q, cam: Object.keys(G.view.cam).join(), view: Object.keys(G.view).join() }; }); log(at);
    await g(id => G.act.select([id]), at.u); await wait(900); await shot('unit');
    if (process.env.MORE) {
        await g(() => { G.act.select([]); G.act.place('steelworks'); }); await p.mouse.move(size * .5, p.viewportSize().height * .5); await wait(900); log('placing', await g(() => JSON.stringify(G.ui.placing))); await shot('placing'); await g(() => G.act.cancel());
        await g(() => G.hud.talk(G.world.nations.findIndex(n => n.code === 'DEU'))); await wait(900); await shot('talk'); await g(() => G.act.screen('study')); await wait(900); await shot('study'); await g(() => { G.act.screen(null); G.ui.map = 'opinion'; }); await wait(900); await shot('relations');
    }
    log(await p.evaluate(() => { const t = []; return new Promise(go => { const real = G.hud.update, f = []; G.hud.update = (...a) => { const s = performance.now(); real(...a); f.push(performance.now() - s); if (f.length > 60) { G.hud.update = real; f.sort((a, b) => a - b); go({ median: f[30], most: f[60] }); } }; setTimeout(() => go(`only ${f.length} frames`), 15000); }); }));
};
