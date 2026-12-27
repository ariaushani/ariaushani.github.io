// The music: nine pieces, made for this game, all from one tune (D C A G A) on the instruments of the first two ages: thumb piano, bone flute, skins, ringing stones and voices; then lyre, lute, hands and small cymbals.
// The pieces are files in music/. One is fetched when its time has come, played once, and followed by a while of nothing but the place itself: what is always there is not heard any more.
//
//   const music = createMusic(c, out)      c: an AudioContext, out: where to
//   music.mood({ s, view, age, speed })    about once a second: what there is to play for. Chooses, begins and ends by itself
//   music.duck(seconds)                    makes room for a sound that matters      music.turn(name)  something great has happened: silence, then this piece
import { season } from './sim/core.js';
import { hourAt } from './view/light.js';
import { enough, readyFor } from './sim/dangers.js';

// name: [how loud, how often it is chosen, by season (spring to winter), and by night instead (if it depends on that)], for the first age and for the later ones.
const AGES = [{ berries: [1, [3, 3, 1, 0], 1], hunt: [1, [2, 2, 2.5, 1], .5], winter: [1, [0, 0, 1.5, 4], 2], first: [.95, [.6, .6, 1, .8], 3] }, { mudbrick: [1, [3, 2.5, 3, 1.5], .8], market: [1, [2.5, 3, 2, .6], .4], river: [1, [2.5, 3, 2, .4], 1.5], evening: [1, [.7, .7, 1.2, 2.4], 4], winter: [1, [0, 0, 0, 2], .8] }];
const RATE = 32000, NEAR = 42, { min, max, random } = Math; // NEAR: so many seconds before a danger is here, the drums begin

export function createMusic(c, out, chance = random) {
    const dip = c.createGain(), store = new Map(), past = []; dip.connect(out);
    let cur = null, quiet = c.currentTime + .2, over = false, next = null, held = 0;
    // Unpacked at less than the full rate: a piece takes a third less memory, and nobody hears the difference up there.
    const load = name => { if (!store.has(name)) { for (const k of store.keys()) if (store.size > 1 && k !== cur?.name && k !== 'coming') store.delete(k); store.set(name, fetch(new URL(`./music/${name}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => new OfflineAudioContext(2, 1, RATE).decodeAudioData(b)).catch(() => { store.delete(name); return null; })); } return store.get(name); };
    const played = name => { if (name === 'coming') return; past.unshift(name); past.length = min(past.length, 2); };
    const glide = (p, v, slow) => { p.cancelScheduledValues(c.currentTime); p.setTargetAtTime(v, c.currentTime, slow); };
    function stop(slow = 1) { if (!cur) return; const o = cur; cur = null; played(o.name); if (o.node) { glide(o.gain.gain, 0, slow / 3); try { o.node.stop(c.currentTime + slow * 1.6); } catch { /* it is over already */ } } }
    async function play(name, loud, slow) {
        const me = cur = { name, node: null, gain: c.createGain() }, x = await load(name); if (cur !== me) return; if (!x) { cur = null; quiet = c.currentTime + 30; return; }
        const n = me.node = c.createBufferSource(); n.buffer = x; me.gain.gain.value = 0; glide(me.gain.gain, loud, slow); n.connect(me.gain).connect(dip); n.onended = () => { me.gain.disconnect(); if (cur !== me) return; cur = null; played(name); quiet = c.currentTime + (over ? 0 : me.title ? 5 : 16 + chance() * 20); }; n.start();
    }
    function choose(s, age) {
        const pool = AGES[age > 1 ? 1 : 0], at = s.t + 30, q = season({ ...s, t: at }), hour = hourAt(at), night = hour < 5 || hour > 19.5, w = Object.entries(pool).map(([k, [, by, dark]]) => [k, past.includes(k) ? 0 : night ? (by[q] + dark * 2) / 2 : by[q]]); let r = chance() * w.reduce((a, [, x]) => a + x, 0);
        for (const [k, x] of w) if ((r -= x) < 0) return [k, pool[k][0]]; return ['first', 1];
    }
    return {
        load, stop, dip, get now() { return cur?.name || null; },
        mood({ s, view, age, speed = 1 }) {
            const t = c.currentTime, d = s?.danger, near = view !== 'title' && d && readyFor(s) < enough(s) ? (d.at - s.t) / speed : Infinity /* whoever is ready hears nothing of it */, on = view === 'battle' || near < NEAR; if (near < NEAR * 2) load('coming');
            // What is coming takes the place of whatever is played, and goes when it is over.
            if (on) { held = t; if (!over) { over = true; if (cur) stop(2); play('coming', .95, .5); } else if (!cur) play('coming', .95, .1); return; }
            if (over) { if (t - held < 2) return; over = false; stop(3.5); quiet = t + 9 + chance() * 6; return; }
            if (cur || t < quiet) return; if (next) { const n = next; next = null; play(n, 1, .2); return; }
            if (view === 'title' || !s) { play('first', 1, .3); cur.title = true; } else { const [k, loud] = choose(s, age); play(k, loud * .82, .3); }
        },
        duck(sec, to = .42) { const g = dip.gain, t = c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, to < .4 ? .5 : .05); g.setTargetAtTime(1, t + max(.3, sec), .5); },
        turn(name, wait = 5) { stop(1.4); over = false; next = name; quiet = c.currentTime + wait; load(name); }
    };
}
