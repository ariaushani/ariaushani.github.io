export default async ({ p, g, shot, log, wait, mode }) => {
    await mode('title'); log('title', await g(() => G.view.stats)); await wait(3000); await shot('title');
    log(await g(() => { const w = G.world; return { nations: w.nations.length, cities: w.cities.length, first: w.nations.slice(0, 40).map(n => n.code + ':' + n.name).join(' ') }; }));
    await g(() => G.act.start({ me: G.world.nations.findIndex(n => n.code === 'FRA'), level: 'fair', seed: 7 })); await mode('play'); log('playing'); await wait(9000); await shot('play');
    log(await g(() => ({ t: G.state.t, units: G.state.units.length, buildings: G.state.buildings.length, stats: G.view.stats, dist: G.view.cam.dist })));
};
