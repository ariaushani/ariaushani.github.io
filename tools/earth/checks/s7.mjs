// Who takes the player's forces in the page itself?
export default async ({ p, g, log, wait, mode }) => {
    await mode('title'); await g(() => { const r = G.view.renderer; r.render = () => {}; G.view.warm = async () => {}; return G.act.start({ me: G.world.nations.findIndex(n => n.code === 'POL'), level: 'fair', seed: 7 }); }); await mode('play'); await wait(500);
    log('war', await g(async () => { const s = G.state, me = G.ui.me, C = i => i < 0 ? 'none' : G.world.nations[i]?.code, by = {}, out = []; G.ui.speed = 0; G.sim.command(s, me, { do: 'talk', to: G.world.nations.findIndex(n => n.code === 'BLR'), act: 'war' });
        for (let i = 0; i < 500; i++) { G.play(); for (const e of s.events) if (e.kind === 'die' && e.p === me) { const k = e.what + ' ' + (e.line || e.type) + ' by ' + C(e.by) + ' ' + (e.why || ''); by[k] = (by[k] || 0) + 1; } if (i % 100 === 0) { out.push([s.t, s.units.filter(u => u.p === me).length, s.cities.filter(c => c.owner === me).length, G.ui.me, G.ui.mode]); await new Promise(go => setTimeout(go)); } }
        return { by, out, foes: s.nations.filter(x => G.sim.atWar(s, me, x.i)).map(x => C(x.i)), news: s.log?.slice(-6).map(x => x.text) }; }));
};
