// The real game in Switzerland: sites on levelled ground in the hills, and what telling the terrain costs at the start of a war.
export default async ({ p, g, log, wait, mode }) => {
    await mode('title'); await g(() => { G.view.warm = async () => {}; const T = G.view.terrain, own = T.level; globalThis.LV = []; T.level = l => { const t = performance.now(), r = own.call(T, l); LV.push([l.length, +(performance.now() - t).toFixed(1)]); return r; }; return G.act.start({ me: G.world.nations.findIndex(n => n.code === 'CHE'), level: 'fair', seed: 7 }); }); await mode('play');
    log(await g(() => { G.ui.speed = 1; const T = G.view.terrain, mine = G.state.buildings.filter(b => b.p === G.ui.me && b.type !== 'port'), b = mine.sort((a, b) => T.slopeAt([b.x * 1.004, b.y, b.z]) - T.slopeAt([a.x * 1.004, a.y, a.z]))[0]; G.view.cam.look([b.x, b.y, b.z], 6, true); return b.type; }));
    await wait(32000); await p.screenshot({ path: '/tmp/claude-0/s/666865733579/scratchpad/earth/army/shots/g-hills.png', timeout: 180000 }); log(await g(() => ({ told: LV.length, first: LV[0], last: LV.at(-1) })));
};
