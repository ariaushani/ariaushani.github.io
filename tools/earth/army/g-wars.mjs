// The real game: how buildings sit on the levelled land, then a second war on the same page, with what the graphics card holds before and after.
export default async ({ p, g, log, wait, mode }) => {
    const D = '/tmp/claude-0/s/666865733579/scratchpad/earth/army/shots/', shot = async n => { await p.screenshot({ path: D + n + '.png', timeout: 180000 }); log(n); };
    await mode('title'); const war = code => g(code => { G.view.warm = async () => {}; return G.act.start({ me: G.world.nations.findIndex(n => n.code === code), level: 'fair', seed: 7 }); }, code), held = () => g(() => { const m = G.view.renderer.info.memory; return { geometries: m.geometries, textures: m.textures, programs: G.view.renderer.info.programs.length }; });
    const look = () => g(() => { G.ui.speed = 1; const b = G.state.buildings.filter(b => b.p === G.ui.me && ['airbase', 'refinery', 'base', 'coalplant', 'nuclear'].includes(b.type))[0]; G.view.cam.look([b.x, b.y, b.z], 6, true); return b.type; });
    await war('FRA'); await mode('play'); log(await look()); await wait(30000); await shot('g-seat'); log('first war', await held());
    for (const c of ['DEU', 'FRA']) { await g(() => G.view.setState(null)); await wait(500); log('between', await held()); await war(c); await mode('play'); log(await look()); await wait(9000); log(c, await held()); } await shot('g-third');
};
