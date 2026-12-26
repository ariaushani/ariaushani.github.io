// Looks at places: env AT='name,lat,lon,dist,head,tilt;...'
export default async ({ p, g, shot, log, wait, mode }) => {
    await mode('title'); log('title');
    await g(() => { G.ui.still = true; return G.act.start({ me: G.world.nations.findIndex(n => n.code === 'FRA'), level: 'fair', seed: 7 }); }); await mode('play'); log('playing');
    for (const v of process.env.AT.split(';')) { const [name, lat, lon, dist, head = 0, tilt = 0, map = 'auto'] = v.split(',');
        log(name, await g(async ([lat, lon, dist, head, tilt, map]) => { const c = G.view.cam, r = Math.PI / 180, { place } = await import('./globe.js'); G.ui.speed = 0; G.ui.map = map; c.northUp(); c.look(place(lat, lon), dist, true); c.turn(head, tilt); c.still(); const t = performance.now(); await G.view.warm(() => {}, 25000); const w = performance.now() - t; await new Promise(go => { let n = 0; const f = () => ++n > 6 ? go() : requestAnimationFrame(f); f(); }); return { warm: w | 0, ...G.view.stats, near: c.near }; }, [+lat, +lon, +dist, +head, +tilt, map])); await shot(name); }
    log(await g(() => ({ t: G.state.t, places: G.view.parts.places.stats?.() })));
};
