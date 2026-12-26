// What the war sounds like, made from noise and tones: no files. Each sound is worked out once, in a few versions, and then played louder, softer, duller or later
// as the place it comes from lies nearer or further from where we look. There is no music.
//
// const audio = createAudio({ world, cam });
//   audio.wake()  at the first click or key: browsers allow no sound before     audio.on(bool)  the player's switch
//   audio.see(state)  after each step       audio.frame(dt, state, playing)  each frame, for wind, sea, towns and engines     audio.ui(name)  tick open order refuse place done alert good
import { UNITS } from './data.js';
import { R, chord, clamp, cross, gap2, heading, lerp } from './globe.js';

const RATE = 32000, MOST = 22;                               // sounds at one time
const SOUND = 1.1;                                           // tiles sound travels in a second, so that a far shell is seen before it is heard
let hissing = null;
const noise = () => { if (!hissing) { hissing = new AudioBuffer({ length: RATE * 3, sampleRate: RATE, numberOfChannels: 1 }); const d = hissing.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return hissing; };
const crush = amount => Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * amount) / Math.tanh(amount));

// The bench: a tone, a hiss, and a channel that bends what goes through. Times are seconds from the start.
function bench(c, out) {
    const swell = (at, len, loud, attack, into) => { const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + attack); g.gain.exponentialRampToValueAtTime(loud * .001, at + Math.max(len, attack + .01)); g.connect(into); return g; };
    const slide = (p, from, to, at, len) => { p.setValueAtTime(from, at); if (to !== from) p.exponentialRampToValueAtTime(to, at + len); };
    return {
        r: (a, b) => a + Math.random() * (b - a),
        tone(hz, { at = 0, len = .2, loud = 1, type = 'sine', to = hz, over = len, attack = .002, into = out } = {}) { const o = c.createOscillator(); o.type = type; slide(o.frequency, hz, to, at, over); o.connect(swell(at, len, loud, attack, into)); o.start(at); o.stop(at + len + .05); },
        hiss(hz, { at = 0, len = .2, loud = 1, type = 'lowpass', to = hz, over = len, attack = .001, q = .7, into = out } = {}) { const n = c.createBufferSource(), f = c.createBiquadFilter(); n.buffer = noise(); n.loop = true; f.type = type; f.Q.value = q; slide(f.frequency, hz, to, at, over); n.connect(f).connect(swell(at, len, loud, attack, into)); n.start(at, Math.random() * 2.8); n.stop(at + len + .05); },
        press(amount, gain = 1) { const g = c.createGain(), w = c.createWaveShaper(); g.gain.value = gain; w.curve = crush(amount); g.connect(w).connect(out); return g; }
    };
}
// A blast: the crack, the body, the rumble that rolls away, and what falls back down.
const blast = (s, size, wet = 0) => {
    const p = s.press(2.2, 1.1), low = 110 / size ** .5;
    s.hiss(6500, { len: .05 * size, loud: .9, to: 900, into: p }); s.hiss(1500 / size ** .4, { len: .5 * size, loud: 1, to: 120, into: p }); s.tone(low, { len: .55 * size, loud: 1, to: low * .32, into: p });
    s.hiss(260, { at: .06, len: 1.5 * size, loud: .55, to: 60, attack: .05 }); for (let i = 0; i < 5; i++) s.hiss(s.r(120, 240), { at: s.r(.25, .8) * size, len: s.r(.4, .9) * size, loud: s.r(.08, .2), attack: .09 });
    if (wet) for (let i = 0; i < 9; i++) s.hiss(s.r(1200, 3200), { at: s.r(.2, .9), len: s.r(.2, .5), loud: .12 * wet, type: 'bandpass', attack: .06 }); else for (let i = 0; i < 8 * size; i++) s.hiss(s.r(900, 3600), { at: s.r(.3, 1.3) * size ** .5, len: s.r(.02, .07), loud: s.r(.02, .07), type: 'bandpass', q: 3 });
};
const roar = (s, len, hz, loud, attack = .05) => { s.hiss(hz, { len, loud, to: hz * .28, attack }); s.hiss(hz * 4, { len: len * .7, loud: loud * .4, type: 'bandpass', to: hz, attack }); };
// name: [seconds, versions, loudness, what makes it]
const MAKE = {
    rifles: [1.1, 4, .30, s => { for (let b = 0, at = 0; b < 3; b++, at += s.r(.18, .4)) for (let i = 0, n = 2 + Math.random() * 4; i < n; i++, at += s.r(.07, .1)) { s.hiss(5200, { at, len: .035, loud: s.r(.4, .8), to: 1200 }); s.hiss(700, { at, len: .09, loud: .4 }); s.hiss(1800, { at: at + .03, len: .22, loud: .05, type: 'bandpass' }); } }],
    cannon: [1.1, 3, .42, s => { const p = s.press(1.8); for (let i = 0, at = 0; i < 5; i++, at += s.r(.13, .16)) { s.hiss(3400, { at, len: .05, loud: .7, to: 700, into: p }); s.tone(170, { at, len: .11, loud: .8, to: 70, into: p }); s.hiss(500, { at: at + .02, len: .28, loud: .14 }); } }],
    shell: [2.2, 4, .8, s => { const p = s.press(2.6, 1.2); s.hiss(8000, { len: .035, loud: 1, to: 1400, into: p }); s.hiss(1300, { len: .22, loud: .9, to: 200, into: p }); s.tone(92, { len: .34, loud: 1, to: 34, into: p }); s.hiss(340, { at: .05, len: 1.9, loud: .32, to: 80, attack: .04 }); s.hiss(900, { at: .22, len: .9, loud: .06, type: 'bandpass', attack: .1 }); }],
    rocket: [2, 3, .55, s => { s.hiss(5200, { len: .12, loud: .8, to: 1600 }); roar(s, 1.6, 1500, .7, .03); s.tone(70, { len: .5, loud: .5, to: 45 }); }],
    sam: [2.4, 2, .6, s => { s.hiss(900, { len: .2, loud: .9, to: 300 }); roar(s, 2, 2200, .7, .12); s.hiss(6000, { at: .1, len: 1.5, loud: .18, type: 'highpass', attack: .15 }); }],
    lift: [6, 1, .9, s => { roar(s, 5.6, 620, 1, .5); s.tone(38, { len: 5, loud: .7, to: 27, attack: .4 }); s.hiss(130, { len: 5.6, loud: .9, attack: .4 }); for (let i = 0; i < 40; i++) s.hiss(s.r(500, 1600), { at: s.r(.2, 4), len: s.r(.03, .09), loud: s.r(.05, .16), type: 'bandpass' }); }],
    whistle: [1.2, 2, .3, s => { s.tone(1500, { len: 1.1, loud: .3, to: 620, attack: .5 }); s.hiss(1900, { len: 1.1, loud: .4, type: 'bandpass', q: 6, to: 800, attack: .5 }); }],
    small: [1.8, 4, .6, s => blast(s, .8)], blast: [3.4, 4, .95, s => blast(s, 1.5)], huge: [6, 2, 1.1, s => { blast(s, 2.7); s.hiss(90, { at: .2, len: 5, loud: .8, to: 45, attack: .3 }); }], splash: [2.4, 3, .65, s => blast(s, .9, 1)],
    nuke: [14, 1, 1.4, s => { const p = s.press(3, 1.3); s.hiss(4000, { len: .3, loud: 1, to: 300, into: p }); s.tone(48, { len: 6, loud: 1, to: 20, into: p }); s.hiss(220, { len: 13, loud: 1, to: 48, attack: .6, into: p }); for (let i = 0; i < 16; i++) s.hiss(s.r(60, 160), { at: s.r(.6, 9), len: s.r(1.5, 4), loud: s.r(.2, .55), attack: s.r(.3, .9), into: p }); }],
    // The desk: dry, short and quiet.
    tick: [.08, 1, .16, s => { s.hiss(3200, { len: .018, loud: .7, type: 'bandpass' }); s.tone(1150, { len: .03, loud: .25 }); }], open: [.3, 1, .16, s => { s.hiss(1400, { len: .16, loud: .5, type: 'bandpass', to: 3400, attack: .05 }); s.tone(620, { at: .06, len: .12, loud: .3 }); }],
    order: [.3, 3, .2, s => { const hz = s.r(660, 760); s.hiss(2400, { len: .03, loud: .5, type: 'bandpass' }); s.tone(hz, { len: .06, loud: .5, type: 'triangle' }); s.tone(hz * 1.335, { at: .07, len: .1, loud: .45, type: 'triangle' }); s.hiss(2800, { at: .16, len: .05, loud: .25, type: 'bandpass' }); }],
    refuse: [.35, 1, .22, s => { s.tone(210, { len: .11, loud: .6, type: 'triangle' }); s.tone(165, { at: .12, len: .17, loud: .6, type: 'triangle' }); }],
    place: [.7, 1, .4, s => { s.tone(85, { len: .2, loud: .8, to: 48 }); s.hiss(1100, { len: .12, loud: .5, to: 300 }); s.hiss(2300, { at: .13, len: .25, loud: .14, type: 'bandpass', attack: .06 }); }],
    done: [1, 1, .22, s => { s.tone(523, { len: .5, loud: .4, type: 'triangle' }); s.tone(784, { at: .11, len: .75, loud: .4, type: 'triangle' }); }], good: [1.4, 1, .24, s => { for (const [i, hz] of [392, 523, 659, 784].entries()) s.tone(hz, { at: i * .1, len: .9, loud: .32, type: 'triangle' }); }],
    alert: [.9, 1, .3, s => { for (const at of [0, .24]) { s.tone(466, { at, len: .17, loud: .5, type: 'triangle' }); s.tone(349, { at: at + .1, len: .17, loud: .5, type: 'triangle' }); } }],
    siren: [5, 1, .34, s => { for (const [at, a, b] of [[0, 210, 520], [1.7, 520, 230], [3.1, 230, 540]]) s.tone(a, { at, len: 1.9, over: 1.6, loud: .5, type: 'sawtooth', to: b, attack: .12, into: s.press(1.2, .5) }); }]
};
// What is always there: [the voice, how it is made]. Each is a loop whose loudness follows what is in sight.
const LOOPS = {
    wind: s => { s.hiss(420, 1); s.hiss(900, .35, 'bandpass', .23); }, sea: s => { s.hiss(620, .8, 'lowpass', .11); s.hiss(2100, .35, 'bandpass', .16); }, town: s => { s.hiss(240, 1); s.hiss(760, .22, 'bandpass', .31); s.tone(98, .05); }, space: s => { s.tone(55, .5, .07); s.tone(82.6, .3, .05); s.hiss(150, .35, 'lowpass', .06); },
    tracks: s => { s.hiss(170, 1, 'lowpass', 11); s.tone(47, .7, 9, 'sawtooth'); s.hiss(1500, .12, 'bandpass', 17); }, jets: s => { s.hiss(1700, .8, 'bandpass', .7); s.hiss(260, 1); s.tone(2300, .02, .4); }, rotor: s => { s.hiss(210, 1.4, 'lowpass', 13); s.tone(82, .5, 13); }, ships: s => { s.tone(39, .8, 2.1, 'triangle'); s.hiss(180, .7); }
};

export function createAudio({ world, cam }) {
    let c = null, out = null, on = true, ready = null, playing = 0, look = 0, last = {}; const book = {}, loops = {}, want = {};
    async function record(name) {
        const [len, n, , make] = MAKE[name], done = []; for (let i = 0; i < n; i++) { const o = new OfflineAudioContext(1, Math.ceil(len * RATE), RATE); make(bench(o, o.destination)); done.push(await o.startRendering()); } book[name] = done;
    }
    function begin() {
        c = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ sampleRate: RATE, latencyHint: 'interactive' }); out = c.createGain(); out.gain.value = on ? .9 : 0; const keep = c.createDynamicsCompressor(); keep.threshold.value = -16; keep.ratio.value = 5; keep.release.value = .3; out.connect(keep).connect(c.destination);
        for (const name in LOOPS) {
            const g = c.createGain(); g.gain.value = 0; g.connect(out); loops[name] = g; want[name] = 0;
            const shake = (gain, loud, speed) => { if (!speed) return; const l = c.createOscillator(), d = c.createGain(); l.frequency.value = speed * lerp(.92, 1.08, Math.random()); d.gain.value = loud * .45; l.connect(d).connect(gain.gain); l.start(); };
            LOOPS[name]({
                hiss(hz, loud, type = 'lowpass', speed = 0) { const n = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); n.buffer = noise(); n.loop = true; f.type = type; f.frequency.value = hz; a.gain.value = loud; shake(a, loud, speed); n.connect(f).connect(a).connect(g); n.start(0, Math.random() * 2.8); },
                tone(hz, loud, speed = 0, type = 'sine') { const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = hz; a.gain.value = loud; shake(a, loud, speed); o.connect(a).connect(g); o.start(); }
            });
        }
        ready = (async () => { for (const name of ['tick', 'open', 'order', 'refuse', 'place', 'done', 'alert', 'good', 'shell', 'rifles', 'cannon', 'blast', 'small', 'rocket', 'sam', 'splash', 'whistle', 'huge', 'lift', 'siren', 'nuke']) await record(name); })().catch(() => {});
    }
    function play(name, { loud = 1, dull = 0, side = 0, wait = 0, rate = 1 } = {}) {
        const all = book[name]; if (!c || !on || !all || loud < .012 || playing >= MOST) return; const t = c.currentTime + wait, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner?.();
        n.buffer = all[Math.random() * all.length | 0]; n.playbackRate.value = rate * lerp(.93, 1.07, Math.random()); f.type = 'lowpass'; f.frequency.value = lerp(15000, 420, dull ** .5); g.gain.value = loud * MAKE[name][2]; if (p) { p.pan.value = clamp(side, -.9, .9); n.connect(f).connect(g).connect(p).connect(out); } else n.connect(f).connect(g).connect(out);
        playing++; n.onended = () => { playing--; g.disconnect(); }; n.start(t);
    }
    // How a place sounds from here: big things carry from further up.
    const f3 = { x: 0, y: 0, z: 0 }; let right = [1, 0, 0];
    function at(name, e, size = 1, more = 0) {
        const dx = e.x - f3.x, dy = e.y - f3.y, dz = e.z - f3.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) * R, far = Math.hypot(d, cam.dist * .8), reach = 9 * size; if (far > reach * 7) return;
        const now = performance.now(), key = name; if (now - (last[key] || 0) < 45 / size) return; last[key] = now;
        play(name, { loud: Math.min(1, size) / (1 + (far / reach) ** 1.7), dull: clamp(far / (reach * 5), 0, 1), side: (dx * right[0] + dy * right[1] + dz * right[2]) * R / Math.max(cam.dist * .7, 1), wait: Math.min(1.6, far / (SOUND * 34)) + more });
    }
    const FIRED = { gun: e => e.line === 'mech' || e.line === 'heli' || e.line === 'fighter' || UNITS[e.line]?.kind === 'sea' ? ['cannon', 1] : ['rifles', .7], shell: e => ['shell', e.line === 'artillery' || e.line === 'destroyer' ? 1.7 : 1.15], rocket: () => ['rocket', 1.1], sam: () => ['sam', 1.2], torpedo: () => ['splash', .5], bomb: () => ['whistle', .8], cruise: () => ['sam', 1.6], ballistic: () => ['lift', 2.6], nuke: () => ['lift', 3] };
    const HIT = { gun: 0, shell: ['small', 1.1], rocket: ['small', 1.3], sam: ['small', 1], torpedo: ['splash', 1.7], bomb: ['blast', 1.7], cruise: ['blast', 2], ballistic: ['huge', 2.8] };
    const api = {
        set world(w) { world = w; },
        wake() { if (!on) return; try { if (!c) begin(); else if (c.state !== 'running') c.resume(); } catch { c = null; on = false; } },
        on(yes) { on = yes; if (yes) api.wake(); if (c) out.gain.setTargetAtTime(yes ? .9 : 0, c.currentTime, .05); },
        ui(name, loud = 1) { play(name, { loud }); },
        see(state) {
            if (!c || !on) return; const me = state.me;
            for (const e of state.events) switch (e.kind) {
                case 'shot': case 'launch': { const s = FIRED[e.how]?.(e); if (s) at(s[0], e, s[1]); break; }
                case 'land': { const h = HIT[e.how]; if (h && e.x !== undefined) at(h[0] === 'small' && world.shore && !world.dry([e.x, e.y, e.z]) && !(e.alt > .2) ? 'splash' : h[0], e, h[1]); break; }
                case 'stopped': at('small', e, 1.8); break;
                case 'die': at(e.what === 'building' ? 'huge' : e.line === 'infantry' || e.line === 'special' ? 'small' : 'blast', e, e.what === 'building' ? 2.2 : 1.3, .12); break;
                case 'nuke': at('nuke', e, 14); if (e.city >= 0 && state.cities[e.city]?.owner === me) play('siren'); break;
                case 'built': if (e.p === me) play('done'); break;
                case 'study': if (e.p === me) play('good'); break;
                case 'trained': case 'done': if (e.p === me) play('done', { loud: .6, rate: 1.12 }); break;
                case 'taken': if (e.to === me) play('good'); else if (e.from === me) play('alert', { rate: .84 }); break;
                case 'war': if (e.b === me) play('siren'); else if (e.a === me) play('alert'); break;
                case 'offer': if (e.b === me) play('open', { loud: 1.4 }); break;
                case 'short': if (e.p === me) play('refuse', { loud: .8 }); break;
            }
        },
        frame(dt, state, live) {
            if (!c) return; [f3.x, f3.y, f3.z] = cam.f; look -= dt; if (look > 0) return; look = .22; const f = cam.f, d = cam.dist; right = cross(heading(f, cam.head), f);
            const near = 1 - clamp(Math.log(d / 3) / Math.log(60 / 3), 0, 1); for (const k in want) want[k] = 0; want.space = clamp((d - 150) / 250, 0, 1) * .05; want.wind = (.25 + .75 * (1 - Math.abs(near - .45))) * clamp(1.4 - d / 170, 0, 1) * .055;
            if (d < 70) { const shore = world.shore ? world.shore(f) : 3; want.sea = clamp(1 - (shore + .5) / 4, 0, 1) * near * .10; let town = 0; if (state) for (const c of state.cities) { const g = gap2(c, f3); if (g < chord(5)) town = Math.max(town, 1 - Math.sqrt(g) * R / 5); } want.town = town * near * .10; }
            if (state && live && d < 45) { const lim = chord(d * 1.3); for (const u of state.units) { if (gap2(u, f3) > lim) continue; const kind = UNITS[u.line].kind, v = near / (1 + Math.sqrt(gap2(u, f3)) * R / 5); if (u.up) want[u.line === 'heli' ? 'rotor' : 'jets'] += v * .05; else if (u.task && u.line !== 'infantry' && u.line !== 'special') want[kind === 'sea' || u.afloat ? 'ships' : kind === 'air' ? 'wind' : 'tracks'] += v * .035; } }
            for (const k in loops) loops[k].gain.setTargetAtTime(Math.min(want[k], .13), c.currentTime, .35);
        },
        rest() { c?.suspend?.(); }, back() { if (on) c?.resume?.(); },
        get stats() { return { ready: Object.keys(book).length, playing, want, state: c?.state }; }, get done() { return ready; }
    };
    return api;
}
