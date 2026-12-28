// Everything one hears, made here from a few strings, drums and hisses. Nothing runs before the first touch.
//   const s = createSound()   s.wake()   s.on = true   s.land(k)  the k-th square that comes home: a string, higher each time   s.play(name, k)   s.beat({ hot, share })
const SCALE = [0, 3, 5, 7, 10], hz = k => 110 * 2 ** ((SCALE[(k % 5 + 5) % 5] + 12 * Math.floor(k / 5)) / 12), rnd = (a, b) => a + (b - a) * Math.random();
export function createSound(given = null) {
    let c = null, out = null, wet = null, hiss = null, on = true, next = 0, step = 0; const last = {};
    const wake = () => {
        if (!c) {
            const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!given && !A) return; c = given || new A(); out = c.createGain(); wet = c.createGain(); out.gain.value = on ? 1.5 : 0;
            const press = c.createDynamicsCompressor(), soft = c.createWaveShaper(), delay = c.createDelay(1), again = c.createGain(), dark = c.createBiquadFilter(); press.threshold.value = -16; press.ratio.value = 4; soft.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.15) * .88);
            delay.delayTime.value = .27; again.gain.value = .36; dark.type = 'lowpass'; dark.frequency.value = 2200; wet.gain.value = .5; wet.connect(delay); delay.connect(dark).connect(again).connect(delay); again.connect(out); out.connect(press).connect(soft).connect(c.destination);
            hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        if (!given && c.state !== 'running') c.resume();
    };
    const ready = () => c && on && (given || c.state === 'running');
    function tone(at, from, to, long, loud, type = 'triangle', echo = 0) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(from, at); if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + long); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + .005); g.gain.exponentialRampToValueAtTime(.0007, at + long); o.connect(g); g.connect(out); if (echo) g.connect(wet); o.start(at); o.stop(at + long + .02); }
    function breath(at, from, to, long, loud, q = 1, type = 'bandpass') { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = hiss; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + long); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud * 2.4, at + Math.min(.04, long * .3)); g.gain.exponentialRampToValueAtTime(.0007, at + long); s.connect(f).connect(g).connect(out); s.start(at, Math.random() * .4, long + .05); }
    const pluck = (at, f, loud, long = .4) => { tone(at, f, f, long, loud, 'triangle', 1); tone(at, f * 2, f * 2, long * .35, loud * .4, 'square'); }, drum = (at, f, loud) => { tone(at, f * 2.2, f, .16, loud, 'sine'); tone(at, f * 5, f * 3, .05, loud * .35); };
    const S = {
        send: (t, k) => { breath(t, 500, 2600, .26, .16 + Math.min(.16, k * .004), .8); tone(t, 220, 440, .14, .14, 'square'); }, pick: t => tone(t, 660, 660, .07, .16, 'square'), bite: t => { tone(t, rnd(260, 340), 150, .06, .20, 'square'); }, clash: t => { breath(t, rnd(2400, 4200), 1500, .07, .24, 1.5); }, shot: t => { tone(t, 1900, 500, .09, .13, 'square'); }, spill: t => { breath(t, 2600, 700, .16, .10, .7); tone(t, 392, 262, .10, .07, 'square'); }, burn: t => { breath(t, 5200, 1800, .12, .14, .8); }, twice: t => { tone(t, rnd(1300, 1700), 2400, .07, .17, 'triangle'); }, boom: t => { drum(t, 38, .9); breath(t, 1800, 70, .9, .55, .4, 'lowpass'); breath(t, 5000, 700, .3, .2, .6); tone(t, 120, 34, .7, .4, 'sawtooth'); },
        ready: t => { [0, 4, 7, 10].forEach((n, i) => pluck(t + i * .05, hz(8 + n), .16, .6)); }, rush: t => { drum(t, 42, .9); breath(t, 300, 7000, .5, .35, .5); [0, 2, 4, 7, 9].forEach((n, i) => { tone(t + .03 + i * .03, hz(5 + n), hz(5 + n), .9, .11, 'sawtooth', 1); }); tone(t, 55, 110, .8, .3, 'sawtooth'); }, bounce: t => { tone(t, 900, 1300, .06, .12, 'square'); },
        take: (t, k) => { drum(t, 58, .5); breath(t, 900, 200, .3, .10, .6); [0, 2, 4].forEach((n, i) => pluck(t + .02 + i * .055, hz(5 + k + n), .19, .6)); }, lose: t => { drum(t, 46, .5); tone(t, 220, 82, .5, .16, 'sawtooth'); tone(t + .06, 207, 78, .5, .10, 'sawtooth'); }, other: t => { drum(t, 66, .2); tone(t, 180, 120, .2, .06, 'sawtooth'); },
        won: t => { [0, 2, 4, 5, 7, 9, 10].forEach((n, i) => pluck(t + i * .07, hz(5 + n), .2, 1)); drum(t, 52, .5); drum(t + .28, 52, .5); breath(t, 400, 5000, .7, .10, .5); }, lost: t => { [7, 5, 3, 2, 0].forEach((n, i) => pluck(t + i * .17, hz(n), .2, 1)); drum(t, 40, .5); }, card: t => { [0, 4, 7].forEach((n, i) => pluck(t + i * .045, hz(10 + n), .15, .5)); }, square: t => { pluck(t, hz(14), .2, .7); drum(t, 70, .3); }, go: t => { pluck(t, hz(5), .14); pluck(t + .09, hz(9), .14); }
    }, GAP = { bite: .045, clash: .035, shot: .04, bounce: .06, spill: .05, burn: .05, twice: .04, boom: .1, take: .05, other: .1 };
    return {
        wake, names: Object.keys(S), get on() { return on; }, set on(v) { on = v; if (out) out.gain.setTargetAtTime(v ? 1.5 : 0, c.currentTime, .02); }, get awake() { return !!ready(); }, rest() { if (c && !given) c.suspend(); },
        play(name, k = 0) { if (!ready()) return; const t = c.currentTime; if (t - (last[name] ?? -9) < (GAP[name] ?? .02)) return; last[name] = t; S[name](t + .004, k); },
        land(k) { if (!ready()) return; const t = c.currentTime; if (t - (last.land ?? -9) < .04) return; last.land = t; pluck(t + .004, hz(8 + Math.min(14, k)), .17, .24); },
        // Music that follows the fight: the more flies about, the more there is of it; a tone lower when you are losing, and at the top of its voice while your power lasts. Every ten levels it moves to another key.
        beat({ hot = 0, share = .5, rush = false, row = 0 }) {
            if (!ready()) { next = 0; return; } const t = c.currentTime, key = [0, 3, -2, 5, 1, -4, 2, 4, -1, 6][row % 10], up = 2 ** (key / 12), gap = rush ? .105 : .128; if (next < t) next = t + .04;
            while (next < t + .12) {
                const i = step++ % 32, low = share < .3 ? -1 : share > .65 ? 1 : 0, root = hz([0, 0, 2, 1][Math.floor(i / 8)] + low) * up; if (i % 4 === 0) drum(next, 50, .22 + hot * .16 + (rush ? .15 : 0)); if (i % 8 === 4) breath(next, 1900, 1200, .09, .05 + hot * .08, .8); if (hot > .15 && i % 4 === 2) breath(next, 7600, 6400, .03, .04 + hot * .03); if (hot > .5 && i % 2 === 1) breath(next, 8200, 7200, .018, .03);
                if (i % 8 === 0 || i % 8 === 3 || i % 8 === 6) tone(next, root / 2, root / 2, .2, .15, 'sawtooth'); if (share > .5 && i % 4 === (i < 16 ? 2 : 1)) tone(next, hz(10 + (i * 3 % 5)) * up, hz(10 + (i * 3 % 5)) * up, .16, .028 + share * .03, 'triangle', 1); if (rush && i % 2 === 0) tone(next, hz(12 + [0, 2, 4, 7, 5, 4, 2, 3][i / 2 % 8]) * up, hz(12 + [0, 2, 4, 7, 5, 4, 2, 3][i / 2 % 8]) * up, .13, .075, 'square', 1); next += gap;
            }
        }
    };
}
