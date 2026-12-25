// Every sound in the game, made from nothing: no files, only tones and noise shaped as they are needed. The ages have their own instruments,
// and orders are answered in the key of the music, so everything heard at once belongs together.
//
// const audio = createAudio();
//   audio.see(state, me, ear)       once after every step of the simulation. ear is cam.ear: {x, z, yaw: where we face, far: how high we are}
//   audio.ui(name)                  tick open close refuse place group cancel queue start alert
//   audio.select(state, ids)        the people or the building just chosen answer
//   audio.order(state, cmd, res)    and here to an order: what command() was given and gave back
//   audio.music(mood)               'auto' listens to the fighting, 'calm' and 'tense' don't, 'off' is silence
//   audio.pause(bool)  audio.on(bool)
// Nothing is made before the first click, tap or key, nor while the site's sound setting is off.
import { BUILDINGS, TICK, UNITS } from './data.js';
import { clamp, hypot, lerp } from './util.js';
import { find } from './sim.js';

const RATE = 32000;                            // enough for anything here, and a third less to keep in memory than the usual
const MOST = 26;                               // sounds of the world at one time
const FIRE = .45;                              // a building with less than this share of its strength is burning

/* ---------- tools: a tone, a hiss, something struck, and a channel that shapes what goes through it ---------- */

let grain = null;
const noise = () => {
    if (!grain) { grain = new AudioBuffer({ length: RATE * 2, sampleRate: RATE, numberOfChannels: 1 }); const d = grain.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return grain;
};
const curves = {};
const bend = amount => curves[amount] ||= Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * amount) / Math.tanh(amount));
// All times are seconds after `zero`. A sound swells for `attack`, stays for `hold` and has died away by `len`.
function tools(c, out, zero = 0, v = 0) {
    const swell = (at, len, loud, attack, hold, into) => {
        const g = c.createGain(), p = g.gain, t = zero + at;
        p.setValueAtTime(0, t); p.linearRampToValueAtTime(loud, t + attack);
        if (hold) p.setValueAtTime(loud, t + attack + hold);
        p.exponentialRampToValueAtTime(loud * .001, t + Math.max(len, attack + hold + .01));
        g.connect(into); return g;
    };
    const slide = (p, from, to, at, len) => { p.setValueAtTime(from, zero + at); if (to !== from) p.exponentialRampToValueAtTime(to, zero + at + len); };
    const s = {
        v, r: (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a),
        tone(hz, { at = 0, len = .2, loud = 1, type = 'sine', to = hz, over = len, attack = .002, hold = 0, wobble = 0, fast = 5.5, into = out } = {}) {
            const o = c.createOscillator(), end = zero + at + Math.max(len, attack + hold) + .03;
            o.type = type; slide(o.frequency, hz, to, at, over); o.connect(swell(at, len, loud, attack, hold, into));
            if (wobble) { const l = c.createOscillator(), d = c.createGain(); l.frequency.value = fast; d.gain.setValueAtTime(0, zero + at); d.gain.linearRampToValueAtTime(wobble, zero + at + Math.min(len, .35)); l.connect(d).connect(o.detune); l.start(zero + at); l.stop(end); }
            o.start(zero + at); o.stop(end);
        },
        hiss(hz, { at = 0, len = .2, loud = 1, type = 'bandpass', to = hz, over = len, attack = .001, hold = 0, q = .8, into = out } = {}) {
            const n = c.createBufferSource(), f = c.createBiquadFilter();
            n.buffer = noise(); n.loop = true; f.type = type; f.Q.value = q; slide(f.frequency, hz, to, at, over);
            n.connect(f).connect(swell(at, len, loud, attack, hold, into)); n.start(zero + at, Math.random() * 1.9); n.stop(zero + at + Math.max(len, attack + hold) + .03);
        },
        // Struck things ring at several pitches that have little to do with each other. parts: [times the pitch, loudness, share of the length]
        ring(hz, parts, { len = .3, loud = 1, ...more } = {}) { for (const [k, l, d] of parts) s.tone(hz * k, { ...more, len: len * d, loud: loud * l }); },
        // One tone shaking another gives bells, glass and engines.
        shaken(hz, { ratio = 2, depth = 2, dies = .5, at = 0, len = .4, loud = 1, attack = .002, hold = 0, to = hz, into = out } = {}) {
            const o = c.createOscillator(), m = c.createOscillator(), end = zero + at + Math.max(len, attack + hold) + .03;
            slide(o.frequency, hz, to, at, len); slide(m.frequency, hz * ratio, to * ratio, at, len);
            m.connect(swell(at, len * dies, hz * ratio * depth, .001, 0, o.frequency)); o.connect(swell(at, len, loud, attack, hold, into));
            for (const x of [o, m]) { x.start(zero + at); x.stop(end); }
        },
        channel({ drive = 0, type = 'lowpass', hz = 0, to = hz, at = 0, over = .3, q = .7, gain = 1, into = out } = {}) {
            const g = c.createGain(); g.gain.value = gain; let last = g;
            if (drive) { const w = c.createWaveShaper(); w.curve = bend(drive); last = last.connect(w); }
            if (hz) { const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; slide(f.frequency, hz, to, at, over); last = last.connect(f); }
            last.connect(into); return g;
        }
    };
    return s;
}

/* ---------- the instruments of each age ---------- */

const WOOD = [[1, 1, 1], [2.76, .35, .4], [5.4, .16, .22]], STEEL = [[1, 1, 1], [1.47, .7, .8], [2.09, .55, .6], [2.56, .4, .5], [3.9, .22, .3]], BELL = [[1, 1, 1], [2, .5, .7], [3.01, .28, .45], [4.2, .16, .3]], GLASS = [[1, 1, 1], [2.32, .5, .6], [4.25, .25, .35]];
const drum = (s, hz, { at = 0, loud = 1, len = .3 } = {}) => { s.tone(hz * 1.7, { to: hz, over: .05, at, len, loud }); s.hiss(hz * 9, { at, len: .05, loud: loud * .35 }); };
const kick = (s, at, loud) => { s.tone(150, { to: 44, over: .07, at, len: .26, loud }); s.hiss(2400, { at, len: .012, loud: loud * .3 }); };
const snare = (s, at, loud) => { s.hiss(1900, { at, len: .13, loud, q: .4 }); s.tone(210, { to: 160, at, len: .08, loud: loud * .5 }); };
const hat = (s, at, loud, len = .04) => s.hiss(7600, { type: 'highpass', at, len, loud });

const flute = (s, hz, { at = 0, len = .5, loud = 1, into } = {}) => {
    const a = Math.min(.07, len * .25), hold = Math.max(0, len * .55 - a), o = { at, len, attack: a, hold, wobble: 14, into };
    s.tone(hz, { ...o, loud, to: hz * 1.002 }); s.tone(hz * 2, { ...o, loud: loud * .16 }); s.tone(hz * 3, { ...o, loud: loud * .06 }); s.hiss(hz * 2, { at, len, attack: a * .5, hold, loud: loud * .22, q: 3, into });
};
const knock = (s, hz, { at = 0, len = .35, loud = 1, into } = {}) => { s.ring(hz, WOOD, { at, len, loud, into }); s.hiss(hz * 4, { at, len: .012, loud: loud * .4, into }); };
const lyre = (s, hz, { at = 0, len = .6, loud = 1, into } = {}) => {
    const f = s.channel({ hz: Math.min(hz * 9, 9000), to: hz * 2, at, over: len * .5, into });
    s.tone(hz, { type: 'sawtooth', at, len, loud: loud * .5, into: f }); s.tone(hz * 1.003, { type: 'triangle', at, len: len * .8, loud: loud * .6, into: f }); s.hiss(hz * 6, { at, len: .014, loud: loud * .25, into: f });
};
const quill = (s, hz, { at = 0, len = .5, loud = 1, into } = {}) => {
    const f = s.channel({ type: 'highpass', hz: hz * .8, into });
    s.tone(hz, { type: 'sawtooth', at, len, loud: loud * .6, into: f }); s.tone(hz * 2.001, { type: 'square', at, len: len * .6, loud: loud * .25, into: f }); s.hiss(5200, { at, len: .009, loud: loud * .4, into: f });
};
const strings = (s, hz, { at = 0, len = 1, loud = 1, into, bright = 5, attack = Math.min(.3, len * .3) } = {}) => {
    const f = s.channel({ hz: Math.min(hz * bright, 5000), into }), o = { type: 'sawtooth', at, len, attack, hold: len * .45, wobble: 9, into: f };
    s.tone(hz * .997, { ...o, loud: loud * .4 }); s.tone(hz * 1.004, { ...o, loud: loud * .4, fast: 4.9 });
};
const brass = (s, hz, { at = 0, len = .5, loud = 1, into, bright = 7 } = {}) => {
    const a = Math.min(.09, len * .3), f = s.channel({ hz: hz * 1.6, to: Math.min(hz * bright, 7000), at, over: a * 1.4, q: 1, into }), o = { type: 'sawtooth', at, len, attack: a * .6, hold: Math.max(0, len * .6 - a), into: f };
    s.tone(hz, { ...o, loud: loud * .5, wobble: 7 }); s.tone(hz * 1.005, { ...o, loud: loud * .35 }); s.tone(hz * .5, { ...o, type: 'triangle', loud: loud * .25 });
};
const wire = (s, hz, { at = 0, len = .7, loud = 1, into } = {}) => { s.shaken(hz, { ratio: 1, depth: 1.4, at, len, loud, into }); s.shaken(hz * 1.002, { ratio: 7, depth: .35, dies: .15, at, len: len * .6, loud: loud * .3, into }); };
const chip = (s, hz, { at = 0, len = .35, loud = 1, into } = {}) => { const f = s.channel({ hz: Math.min(hz * 8, 9000), to: hz * 1.5, at, over: len * .6, q: 3, into }); s.tone(hz, { type: 'square', at, len, loud: loud * .4, into: f }); s.tone(hz * 2, { at, len: len * 1.4, loud: loud * .35, into }); };
const haze = (s, hz, { at = 0, len = 2, loud = 1, into, attack = len * .35 } = {}) => {
    const f = s.channel({ hz: hz * 2.2, to: Math.min(hz * 7, 4200), at, over: len * .5, q: 1.5, into });
    for (const k of [.994, 1.006, 2.003]) s.tone(hz * k, { type: 'sawtooth', at, len, attack, hold: len * .25, loud: loud * (k > 2 ? .14 : .34), into: f });
};

// lead sings, pluck answers and accompanies, pad lies underneath. `steps` is the scale in semitones above `root`, `mix` how loud the music is in peace and in a fight.
const AGE = [
    { root: 110, mix: [.55, 1.5], steps: [0, 3, 5, 7, 10], bpm: 66, lead: flute, pluck: knock, pad: (s, hz, o) => { s.tone(hz, { type: 'triangle', attack: o.len * .3, hold: o.len * .3, ...o, loud: o.loud * .8 }); s.tone(hz * 1.5, { attack: o.len * .4, hold: o.len * .2, ...o, loud: o.loud * .4 }); }, ways: [[0, 0, 3, 0], [0, 2, 3, 0]] },
    { root: 146.8, mix: [.7, 1.35], steps: [0, 2, 3, 5, 7, 9, 10], bpm: 78, lead: flute, pluck: lyre, pad: (s, hz, o) => strings(s, hz, { ...o, bright: 3 }), ways: [[0, 6, 3, 0], [0, 3, 6, 4], [0, 2, 3, 6]] },
    { root: 98, mix: [.9, 1.45], steps: [0, 2, 3, 5, 7, 8, 10], bpm: 84, lead: strings, pluck: quill, pad: strings, ways: [[0, 5, 2, 6], [0, 3, 4, 0], [0, 6, 5, 4]] },
    { root: 130.8, mix: [1, 1.6], steps: [0, 2, 3, 5, 7, 9, 10], bpm: 92, lead: (s, hz, o) => brass(s, hz, { ...o, bright: 4 }), pluck: wire, pad: (s, hz, o) => strings(s, hz, { ...o, bright: 2.5 }), ways: [[0, 3, 0, 4], [0, 5, 3, 6]] },
    { root: 123.5, mix: [.9, 1.4], steps: [0, 2, 4, 6, 7, 9, 11], bpm: 100, lead: (s, hz, o) => { s.tone(hz, { type: 'triangle', attack: .02, hold: o.len * .4, wobble: 8, ...o }); s.tone(hz * 2.002, { attack: .04, hold: o.len * .3, ...o, loud: o.loud * .2 }); }, pluck: chip, pad: haze, ways: [[0, 1, 4, 5], [0, 4, 5, 1]] }
];
const pitch = (age, step) => { const { root, steps } = AGE[age], n = steps.length; return root * 2 ** ((steps[((step % n) + n) % n] + 12 * Math.floor(step / n)) / 12); };
// A step of the full scale, given in fifths of an octave, so that one tune fits all five scales.
const sing = (age, fifths) => pitch(age, age ? Math.floor(fifths / 5) * 7 + [0, 2, 3, 4, 6][((fifths % 5) + 5) % 5] : fifths);

/* ---------- the sounds ---------- */

// Fire and powder: a crack, a body that closes up, a kick underneath, and the land answering.
const gun = (s, { crack = 1, body = 3000, end = 300, len = .2, deep = 160, kick = .7, tail = .5, at = 0, hard = 3, loud = 1 }) => {
    const d = s.channel({ drive: hard, gain: loud });
    s.hiss(1800, { type: 'highpass', at, len: .03, loud: crack, into: d }); s.hiss(body * s.r(.9, 1.1), { type: 'lowpass', to: end, at, len, loud: 1, into: d });
    s.tone(deep, { to: deep * .28, over: len * .7, at, len: len * .9, loud: kick, into: d });
    if (tail) { s.hiss(900, { type: 'lowpass', to: 180, at: at + .02, len: tail * 1.5, attack: .03, loud: .26 * loud }); s.hiss(1300, { at: at + .09, len: tail * .7, attack: .05, loud: .05 * loud }); }
};
const bits = (s, n, from, to, loud, wood) => { for (let i = 0; i < n; i++) { const at = lerp(from, to, s.r() ** 1.4), l = loud * s.r(.3, 1); if (wood) s.ring(s.r(260, 720), WOOD, { at, len: .07, loud: l }); else s.hiss(s.r(700, 3200), { at, len: s.r(.03, .09), loud: l, q: 2 }); } };
const boom = (s, size, at = 0) => {
    const d = s.channel({ drive: 3.5 }), k = 1 + size * .45;
    s.hiss(1500, { type: 'highpass', at, len: .04, loud: .8, into: d }); s.hiss(3400 / k, { type: 'lowpass', to: 90, at, len: .42 * k, loud: 1.1, into: d }); s.tone(125 / k ** .5, { to: 27, over: .22 * k, at, len: .4 * k, loud: 1.1, into: d });
    s.hiss(560, { type: 'lowpass', to: 90, at: at + .05, len: 1.5 * k, attack: .06, loud: .6 }); bits(s, 5 + size * 4, at + .1, at + .6 * k + .2, .16);
};
const whoosh = (s, hz, to, len, loud, at = 0) => s.hiss(hz, { to, at, len, attack: len * .35, loud, q: 1.4 });
const clash = (s, hz, len, loud, at = 0) => { s.ring(hz, STEEL, { at, len, loud: loud * .5 }); s.hiss(5200, { type: 'highpass', at, len: .025, loud: loud * .8 }); };

// How each kind of unit answers. The tune, and what it carries or rides under it.
const TUNE = { worker: [[0, 2], [2, 3], [0, 3]], foot: [[0, 0, 2], [0, 0, 3], [2, 2, 3]], bow: [[5, 3], [4, 5], [5, 2]], fast: [[0, 2, 4], [0, 3, 5], [2, 4, 5]], siege: [[0, -2], [-2, 0], [0, -1]], air: [[5, 7, 9], [5, 8, 7], [4, 7, 9]], commander: [[0, 3, 5], [0, 2, 5], [3, 2, 5]] };
const PACE = { worker: .1, foot: .085, bow: .1, fast: .07, siege: .17, air: .075, commander: .13 };
const UNDER = {
    worker: (s, age, at) => s.ring(age < 3 ? 520 : 1400, age < 3 ? WOOD : STEEL, { at, len: .08, loud: .45 }),
    foot: (s, age, at) => age > 1 ? snare(s, at, .3) : drum(s, 120, { at, loud: .55, len: .16 }),
    bow: (s, age, at) => age < 2 ? s.tone(210, { type: 'triangle', to: 165, at, len: .12, loud: .5 }) : s.ring(1900, STEEL, { at, len: .05, loud: .3 }),
    fast: (s, age, at) => { if (age < 3) for (const k of [0, .055, .13]) drum(s, 190, { at: at + k, loud: .4, len: .05 }); else s.tone(70, { type: 'sawtooth', to: 130, at, len: .24, attack: .03, loud: .3, into: s.channel({ hz: 700 }) }); },
    siege: (s, age, at) => { drum(s, 62, { at, loud: .9, len: .3 }); if (age > 2) s.ring(330, STEEL, { at, len: .2, loud: .2 }); },
    air: (s, age, at) => { if (age < 4) for (let i = 0; i < 6; i++) s.hiss(500, { at: at + i * .035, len: .03, loud: .3 }); else whoosh(s, 900, 2600, .22, .3, at); },
    commander: (s, age, at) => drum(s, 84, { at, loud: .7, len: .3 })
};
const HOUSE = {
    hearth: (s, age) => { s.hiss(700, { type: 'lowpass', to: 240, len: .5, attack: .08, loud: .5 }); for (const n of [0, 3]) AGE[age].pad(s, sing(age, n), { at: 0, len: .7, loud: .5 }); },
    house: (s, age) => { for (const at of [0, .11]) knock(s, 330 - at * 400, { at, len: .12 }); s.tone(sing(age, 5), { at: .2, len: .3, loud: .3 }); },
    farm: s => { for (const at of [0, .09, .19]) whoosh(s, 3200, 2200, .1, .7, at); knock(s, 260, { at: .22, len: .12, loud: .6 }); },
    depot: s => { drum(s, 110, { len: .16 }); knock(s, 240, { at: .1, len: .14, loud: .7 }); knock(s, 300, { at: .17, len: .1, loud: .5 }); },
    barracks: (s, age) => { for (const at of [0, .07, .14, .24]) if (age > 1) snare(s, at, at > .2 ? .8 : .4); else drum(s, 130, { at, loud: at > .2 ? 1 : .5, len: .14 }); },
    library: (s, age) => { whoosh(s, 4200, 2600, .12, .35); s.ring(sing(age, 10), BELL, { at: .08, len: .7, loud: .5 }); },
    yard: (s, age) => { UNDER.fast(s, age, 0); UNDER.fast(s, age, .22); },
    tower: (s, age) => { for (const [i, n] of [0, 3].entries()) AGE[age].lead(s, sing(age, n + 5), { at: i * .16, len: .28, loud: .6 }); },
    market: s => { for (let i = 0; i < 4; i++) s.ring(s.r(2300, 3600), BELL, { at: i * .06 + s.r(.02), len: .16, loud: .5 }); },
    foundry: s => { clash(s, 1150, .4, 1); drum(s, 90, { len: .14, loud: .7 }); clash(s, 1230, .25, .5, .2); },
    airfield: (s, age) => { UNDER.air(s, age, 0); s.tone(90, { type: 'sawtooth', to: 210, len: .5, attack: .1, loud: .35, into: s.channel({ hz: 900 }) }); },
    beacon: (s, age) => { for (const n of [0, 3, 5, 7]) haze(s, sing(age, n), { at: n * .03, len: .9, loud: .4, attack: .15 }); }
};
const crowd = (s, age, hz, o) => { for (const k of [.996, 1, 1.004]) AGE[age].lead(s, hz * k, { ...o, loud: o.loud * .5 }); };
// Four fanfares and the swell under them, each on the instruments of the age just reached.
const fanfare = (s, age) => {
    const beat = [0, .42, .36, .34, .3][age], line = [[], [0, 3, 5, 5, 7, 10], [0, 2, 3, 5, 7, 8, 10], [0, 0, 3, 5, 8, 10], [0, 3, 5, 8, 10, 13]][age], when = [[], [0, 1, 2, 3.5, 4, 5], [0, .5, 1, 2, 3, 3.5, 5], [0, .75, 1, 2, 3, 5], [0, 1, 2, 3, 4, 5]][age], voice = age === 1 || age === 3 ? brass : age === 2 ? strings : AGE[4].lead;
    s.hiss(300, { to: 2600, len: beat * 5.4, attack: beat * 4.8, loud: .1 }); for (const n of [-5, 0, 3]) AGE[age].pad(s, sing(age, n), { at: 0, len: beat * 5.4, attack: beat * 3, hold: beat, loud: .3 });
    for (const [i, n] of line.entries()) { const last = i === line.length - 1, o = { at: when[i] * beat, len: last ? 2.4 : beat * 1.3, loud: last ? .7 : .55 }; voice(s, sing(age, n), o); if (last) { voice(s, sing(age, n - 2), { ...o, loud: .4 }); voice(s, sing(age, n - 5), { ...o, loud: .4 }); } if (age === 4) chip(s, sing(4, n + 5), { ...o, len: .5, loud: .3 }); }
    const end = beat * 5; for (const n of [-10, -5]) AGE[age].pad(s, sing(age, n), { at: end, len: 2.6, attack: .05, hold: .8, loud: .5 });
    if (age < 3) { drum(s, 58, { at: end, len: .9, loud: 1.1 }); for (let i = 0; i < 10; i++) if (age === 2) snare(s, end - beat + i * beat / 10, .05 + i * .025); else drum(s, 96, { at: end - beat + i * beat / 10, len: .1, loud: .06 + i * .04 }); } else { kick(s, end, 1); s.hiss(5200, { type: 'highpass', at: end, len: 1.6, loud: .22 }); }
};

// name: { make(tools, …words after the name), len: most it can take, loud: how loud to the ear, in decibels under the most there is, n: how many versions, reach: how far it carries }
const SOUNDS = {
    // Weapons as they are let go.
    sling: { len: .4, loud: -31, n: 3, make: s => { whoosh(s, 700, 1900, .12, .5); s.hiss(2600, { type: 'highpass', at: .09, len: .03, loud: .9 }); whoosh(s, 2100, 700, .2, .5, .1); } },
    string: { len: .5, loud: -28, n: 3, make: s => { const f = s.channel({ hz: 2600, to: 500, over: .2 }), hz = s.r(150, 175); s.tone(hz, { type: 'sawtooth', to: hz * .8, len: .2, loud: .9, into: f }); s.tone(hz * 2.02, { type: 'triangle', len: .1, loud: .5, into: f }); s.hiss(1500, { len: .02, loud: .8 }); whoosh(s, 3400, 1500, .24, .28, .02); } },
    throw: { len: .5, loud: -29, n: 2, make: s => { s.hiss(5200, { type: 'highpass', len: .4, attack: .02, loud: .3 }); whoosh(s, 420, 1100, .24, 1); } },
    musket: { len: 1.3, loud: -18, n: 3, reach: 1.5, make: s => { s.hiss(4200, { type: 'highpass', len: .035, loud: .14 }); gun(s, { at: .03, len: .26, body: 2600, deep: 170, tail: .9 }); } },
    rifle: { len: .8, loud: -20, n: 3, reach: 1.5, make: s => { gun(s, { len: .13, body: 4200, end: 500, deep: 210, kick: .55, tail: .55 }); s.ring(2300, STEEL, { at: .33, len: .04, loud: .035 }); s.ring(1700, STEEL, { at: .4, len: .05, loud: .045 }); } },
    burst: { len: .6, loud: -24, n: 3, reach: 1.4, make: s => { for (const at of [0, .1]) gun(s, { at: at + s.r(.008), len: .07, body: 3400, end: 700, deep: 150, tail: at ? .3 : 0, hard: 2.5 }); } },
    autogun: { len: .8, loud: -20, n: 3, reach: 1.5, make: s => { for (const at of [0, .085, .17]) gun(s, { at: at + s.r(.006), len: .1, body: 2600, end: 420, deep: 125, kick: 1, tail: at > .1 ? .45 : 0 }); } },
    pistol: { len: .6, loud: -21, n: 3, reach: 1.3, make: s => gun(s, { len: .1, body: 3600, end: 600, deep: 230, kick: .5, tail: .4 }) },
    cannon: { len: 2.2, loud: -17, n: 3, reach: 2, make: s => { gun(s, { len: .55, body: 2000, end: 90, deep: 135, kick: 1.3, tail: 1.7, hard: 4 }); s.tone(52, { to: 30, at: .02, len: .8, attack: .02, loud: .6 }); } },
    tankgun: { len: 1.6, loud: -16, n: 3, reach: 1.9, make: s => { gun(s, { len: .34, body: 2900, end: 130, deep: 165, kick: 1.2, tail: 1.1, hard: 4 }); s.ring(410, STEEL, { at: .02, len: .3, loud: .1 }); } },
    laser: { len: .4, loud: -27, n: 3, reach: 1.2, make: s => { const f = s.channel({ hz: 5200, to: 900, over: .14 }); s.tone(1750 * s.r(.95, 1.05), { type: 'sawtooth', to: 210, over: .12, len: .16, loud: .6, into: f }); s.tone(2600, { to: 420, over: .1, len: .13, loud: .5 }); s.hiss(6000, { type: 'highpass', len: .02, loud: .5 }); } },
    blaster: { len: .5, loud: -22, n: 3, reach: 1.3, make: s => { const f = s.channel({ drive: 2.5, hz: 4200, to: 500, over: .2 }); s.tone(1150, { type: 'sawtooth', to: 95, over: .17, len: .24, into: f }); s.hiss(2600, { to: 500, len: .1, loud: .7, into: f }); s.tone(120, { to: 50, len: .16, loud: .8 }); } },
    lance: { len: .6, loud: -27, n: 2, reach: 1.3, make: s => { s.shaken(620, { ratio: 1.51, depth: 2.4, dies: 1, to: 480, len: .34, attack: .015, hold: .12, loud: .7 }); s.hiss(3600, { to: 1500, len: .3, attack: .01, loud: .35, q: 3 }); } },
    rail: { len: 1.3, loud: -19, n: 3, reach: 1.7, make: s => { s.tone(420, { to: 2600, len: .07, attack: .05, loud: .2 }); const f = s.channel({ drive: 3, hz: 8000, to: 700, at: .06, over: .3 }); s.hiss(2400, { type: 'highpass', at: .06, len: .05, loud: 1, into: f }); s.tone(3100, { type: 'sawtooth', to: 72, over: .16, at: .06, len: .24, loud: .8, into: f }); s.tone(140, { to: 40, at: .06, len: .3, loud: .9 }); s.ring(1180, STEEL, { at: .07, len: .7, loud: .06 }); s.hiss(1600, { to: 380, at: .1, len: .9, attack: .04, loud: .12 }); } },
    plasma: { len: 1.5, loud: -16, n: 2, reach: 1.9, make: s => { s.tone(150, { type: 'sawtooth', to: 620, len: .1, attack: .08, loud: .25, into: s.channel({ hz: 1800 }) }); const f = s.channel({ drive: 4, hz: 3600, to: 160, at: .09, over: .5 }); s.tone(330, { type: 'sawtooth', to: 38, over: .3, at: .09, len: .5, into: f }); s.hiss(1600, { to: 200, at: .09, len: .5, loud: 1, into: f }); s.tone(80, { to: 30, at: .09, len: .7, loud: .9 }); s.hiss(500, { type: 'lowpass', to: 120, at: .14, len: 1.1, attack: .05, loud: .25 }); } },
    release: { len: .8, loud: -29, n: 2, reach: 1.2, make: s => { s.ring(620, STEEL, { len: .1, loud: .5 }); s.tone(1500, { to: 620, at: .05, len: .6, attack: .12, hold: .1, loud: .35, wobble: 20 }); } },
    missile: { len: 1, loud: -24, n: 2, reach: 1.4, make: s => { gun(s, { len: .1, body: 1500, end: 400, deep: 120, tail: 0, loud: .5 }); s.hiss(700, { to: 3000, len: .7, attack: .06, loud: .9, q: 1.1 }); s.hiss(260, { type: 'lowpass', len: .5, attack: .04, loud: .6 }); } },
    // And as they arrive.
    stone: { len: .25, loud: -35, n: 3, make: s => { s.tone(260, { to: 130, len: .06, loud: .8 }); s.hiss(1500, { len: .04, loud: .8 }); } },
    arrow: { len: .3, loud: -32, n: 3, make: s => { s.ring(s.r(270, 330), WOOD, { len: .08 }); s.hiss(2400, { len: .02, loud: .8 }); s.tone(74, { type: 'triangle', at: .02, len: .16, loud: .3, wobble: 60, fast: 34 }); } },
    bullet: { len: .25, loud: -35, n: 4, make: s => { s.hiss(s.r(1400, 2600), { to: 700, len: .05, loud: 1 }); s.tone(190, { to: 90, len: .05, loud: .7 }); if (s.v > 2) s.tone(2700, { to: 1500, at: .01, len: .16, loud: .12 }); } },
    sear: { len: .35, loud: -31, n: 3, make: s => { s.hiss(5200, { to: 1100, len: .2, loud: .9, q: 1.6 }); s.tone(640, { to: 180, len: .08, loud: .5 }); } },
    boom: { len: 2.6, loud: -14, n: 3, reach: 1.9, make: (s, size) => boom(s, +size) },
    // Hand to hand.
    club: { len: .4, loud: -28, n: 4, make: s => { s.tone(200, { to: 74, len: .13 }); s.ring(s.r(300, 380), WOOD, { len: .09, loud: .6 }); s.hiss(900, { type: 'lowpass', len: .07, loud: .8 }); } },
    spear: { len: .5, loud: -28, n: 4, make: s => { s.ring(s.r(400, 480), WOOD, { len: .08, loud: .7 }); clash(s, s.r(2100, 2500), .16, .5, .004); s.tone(170, { to: 80, len: .1, loud: .7 }); } },
    sword: { len: .7, loud: -26, n: 4, make: s => { clash(s, s.r(1650, 2050), .34, 1); s.tone(180, { to: 90, len: .08, loud: .5 }); if (s.v % 2) whoosh(s, 2600, 5200, .14, .2, .06); } },
    ram: { len: 1, loud: -21, n: 3, reach: 1.5, make: s => { const d = s.channel({ drive: 2 }); s.tone(118, { to: 42, over: .16, len: .45, loud: 1.2, into: d }); s.ring(170, WOOD, { len: .25, loud: .7, into: d }); s.hiss(600, { type: 'lowpass', to: 140, len: .35, loud: .8 }); bits(s, 4, .08, .4, .2, true); } },
    tool: { len: .3, loud: -32, n: 3, make: s => { s.ring(s.r(420, 520), WOOD, { len: .06 }); s.tone(170, { to: 90, len: .07, loud: .7 }); } },
    swing: { len: .35, loud: -31, n: 3, make: s => whoosh(s, 500, 1700, .2, 1) },
    hurt: { len: .4, loud: -25, n: 2, make: s => { s.tone(240, { to: 62, len: .2 }); s.hiss(700, { type: 'lowpass', to: 300, len: .16, loud: .9 }); } },
    // Work.
    tree: { len: .35, loud: -31, n: 4, make: s => { const k = s.r(.9, 1.12); s.hiss(1500 * k, { len: .025, loud: .9 }); s.ring(330 * k, WOOD, { len: .1, loud: .9 }); s.tone(165 * k, { to: 95, len: .07, loud: .7 }); } },
    berry: { len: .35, loud: -36, n: 4, make: s => { for (const at of [0, .07]) s.hiss(s.r(2600, 4200), { at: at + s.r(.02), len: .06, attack: .012, loud: .8 }); s.tone(540, { to: 820, at: .1, len: .035, loud: .35 }); } },
    ore: { len: .5, loud: -31, n: 4, make: s => { const k = s.r(.92, 1.1); s.ring(2350 * k, STEEL, { len: .2, loud: .5 }); s.hiss(3800, { len: .02, loud: .9 }); s.tone(210, { to: 100, len: .06, loud: .7 }); bits(s, 2, .07, .2, .15); } },
    crystal: { len: .8, loud: -31, n: 4, make: s => { s.ring([1320, 1480, 1660, 1980][s.v], GLASS, { len: .5, loud: .6 }); s.hiss(5200, { type: 'highpass', len: .015, loud: .5 }); } },
    felled: { len: 1.8, loud: -25, n: 2, reach: 1.2, make: s => { const f = s.channel({ type: 'bandpass', hz: 700, q: 1.5 }); for (let i = 0; i < 9; i++) s.tone(s.r(70, 120), { type: 'sawtooth', at: i * .045 + s.r(.02), len: .04, loud: .5 + i * .05, into: f }); s.hiss(3200, { to: 900, at: .32, len: .75, attack: .22, loud: .7, q: .5 }); drum(s, 58, { at: .56, len: .4, loud: 1.2 }); bits(s, 6, .56, 1.1, .2, true); } },
    spent: { len: 1, loud: -28, n: 2, make: s => { s.hiss(900, { type: 'lowpass', to: 200, len: .5, attack: .03, loud: .9 }); bits(s, 9, 0, .5, .4); } },
    drop: { len: .5, loud: -36, n: 2, make: (s, res) => { s.tone(130, { to: 70, len: .1, loud: .8 }); if (res === 'food') s.hiss(1100, { len: .09, attack: .01, loud: .6 }); else if (res === 'wood') { s.ring(290, WOOD, { len: .1 }); s.ring(350, WOOD, { at: .07, len: .08, loud: .7 }); } else if (res === 'metal') { s.ring(1500, STEEL, { len: .12, loud: .5 }); s.ring(1900, STEEL, { at: .05, len: .1, loud: .3 }); } else s.ring(1760, GLASS, { len: .35, loud: .5 }); } },
    stake: { len: .6, loud: -29, n: 2, make: s => { for (const [i, at] of [0, .13].entries()) { s.ring(360 + i * 50, WOOD, { at, len: .09 }); s.tone(150, { to: 80, at, len: .09, loud: .9 }); } s.hiss(500, { type: 'lowpass', at: .2, len: .2, attack: .03, loud: .5 }); } },
    hammer: { len: .45, loud: -32, n: 4, make: (s, age) => { const k = s.r(.93, 1.08); if (age < 2) { s.ring(410 * k, WOOD, { len: .08 }); s.hiss(1600, { len: .015, loud: .7 }); s.tone(150, { to: 90, len: .06, loud: .6 }); } else if (age < 3) { s.ring(1250 * k, STEEL, { len: .12, loud: .6 }); s.ring(380, WOOD, { len: .06, loud: .7 }); } else if (age < 4) { for (let i = 0; i < 4; i++) s.ring(1500 * k, STEEL, { at: i * .042, len: .035, loud: .7 }); } else { s.hiss(4600, { len: .22, attack: .01, hold: .09, loud: .5, q: 4 }); s.tone(120, { type: 'sawtooth', len: .2, attack: .01, hold: .1, loud: .2 }); bits(s, 3, .02, .2, .4); } } },
    // Things that happen.
    built: { len: 1.8, loud: -24, n: 1, make: (s, age) => { drum(s, 92, { len: .3 }); for (const [i, n] of [0, 3, 5].entries()) AGE[age].pluck(s, sing(+age, n + 5), { at: .08 + i * .09, len: .7, loud: .6 }); s.ring(sing(+age, 10), BELL, { at: .32, len: 1, loud: .25 }); } },
    studied: { len: 2, loud: -24, n: 1, make: (s, age) => { for (const [i, n] of [5, 7, 8, 10, 13].entries()) { AGE[age].pluck(s, sing(+age, n), { at: i * .075, len: .6, loud: .5 }); s.ring(sing(+age, n), BELL, { at: i * .075, len: 1.1, loud: .16 }); } } },
    aged: { len: 5.2, loud: -17, n: 1, make: (s, age) => fanfare(s, +age) },
    rumour: { len: 2.6, loud: -26, n: 1, make: (s, age) => { for (const [i, n] of [0, 2].entries()) brass(s, sing(+age, n), { at: i * .5, len: i ? 1.6 : .6, loud: .8, bright: 4 }); drum(s, 62, { at: .5, len: .7, loud: .5 }); } },
    ruin: { len: 2.6, loud: -23, n: 1, make: (s, age) => { for (let i = 0; i < 8; i++) s.ring(sing(+age, 10 + [0, 2, 3, 5, 7, 8, 10, 12][i]), GLASS, { at: i * .06 + s.r(.02), len: .8, loud: .3 }); haze(s, sing(+age, 0), { len: 1.8, loud: .5, attack: .5 }); s.hiss(700, { type: 'lowpass', to: 200, len: .5, loud: .5 }); } },
    // The commander's horn: ram's horn, war horn, bugle, siren, and something without a name.
    rally: { len: 3, loud: -18, n: 1, reach: 2, make: (s, age) => {
        const a = +age, tune = [[[0, 0, .5], [3, .5, 1.5]], [[0, 0, .35], [0, .4, .35], [5, .8, 1.5]], [[0, 0, .15], [3, .17, .15], [5, .34, .3], [3, .66, .15], [5, .83, 1.2]], [[0, 0, 1], [5, .5, 1.4]], [[0, 0, .3], [3, .15, .4], [5, .3, .5], [8, .45, 1.6]]][a];
        for (const [n, at, len] of tune) { const hz = sing(a, n + (a === 2 ? 5 : 0)); if (a === 3) { s.tone(hz, { type: 'sawtooth', to: hz * 1.5, over: .7, at, len, attack: .1, hold: len * .5, loud: .4, into: s.channel({ hz: 2400 }) }); s.tone(hz * 1.01, { type: 'square', to: hz * 1.51, over: .7, at, len, attack: .1, hold: len * .5, loud: .2, into: s.channel({ hz: 1800 }) }); } else if (a === 4) { haze(s, hz, { at, len, loud: .6, attack: .04 }); chip(s, hz * 2, { at, len: .5, loud: .4 }); } else for (const k of [.995, 1.005]) brass(s, hz * k, { at, len, loud: .6, bright: a ? 8 : 4 }); }
        drum(s, 62, { len: .6, loud: .8 }); drum(s, 62, { at: tune.at(-1)[1], len: .8, loud: 1 });
    } },
    alert: { len: 1.4, loud: -23, n: 1, make: (s, age) => { for (const [i, at] of [0, .16, .32].entries()) { drum(s, 96, { at, len: .28, loud: i > 1 ? .7 : .45 }); for (const up of [0, 5]) AGE[age].pluck(s, sing(+age, up + (i > 1 ? 3 : 5)), { at, len: i > 1 ? .7 : .22, loud: 1 }); } } },
    fall: { len: .7, loud: -31, n: 4, make: s => { s.tone(120, { to: 52, at: .1, len: .16 }); s.hiss(700, { type: 'lowpass', len: .22, attack: .06, loud: .8 }); s.ring(s.r(700, 1500), s.v % 2 ? STEEL : WOOD, { at: .2, len: .12, loud: .25 }); s.ring(s.r(500, 900), WOOD, { at: .3, len: .08, loud: .18 }); } },
    tumble: { len: .9, loud: -27, n: 2, make: s => { for (const at of [0, .11, .27]) drum(s, 74, { at, len: .22, loud: 1 - at }); s.hiss(600, { type: 'lowpass', at: .1, len: .4, attack: .08, loud: .8 }); clash(s, 1400, .2, .3, .24); } },
    wreck: { len: 2.4, loud: -16, n: 2, reach: 1.6, make: s => { boom(s, 1); for (let i = 0; i < 7; i++) s.ring(s.r(300, 1100), STEEL, { at: .12 + s.r(.8), len: s.r(.1, .35), loud: s.r(.05, .16) }); } },
    crash: { len: 3, loud: -16, n: 2, reach: 1.7, make: s => { s.tone(520, { type: 'sawtooth', to: 130, len: .62, attack: .05, hold: .4, loud: .28, into: s.channel({ hz: 1500 }) }); boom(s, 1, .6); for (let i = 0; i < 6; i++) s.ring(s.r(300, 1100), STEEL, { at: .75 + s.r(.7), len: .25, loud: .1 }); } },
    razed: { len: 3.4, loud: -17, n: 2, reach: 1.8, make: (s, size, age) => {
        const k = .8 + size * .18, wood = age < 2, d = s.channel({ drive: 2.2 });
        s.ring(wood ? 160 : 90, WOOD, { len: .3, loud: 1, into: d }); s.hiss(2300, { len: .06, loud: .9, into: d }); s.hiss(1500, { type: 'lowpass', to: 130, at: .05, len: 1.3 * k, attack: .16, hold: .2 * k, loud: 1, into: d }); s.tone(66, { to: 30, at: .12, len: 1.1 * k, attack: .1, loud: .9, into: d });
        bits(s, 16, .1, 1.4 * k, .4, wood); for (const at of [.28, .55, .9]) drum(s, s.r(44, 60), { at: at * k, len: .4, loud: s.r(.5, .9) }); if (age > 2) for (let i = 0; i < 5; i++) s.ring(s.r(300, 900), STEEL, { at: s.r(.2, 1.2), len: .3, loud: .12 });
    } },
    fallen: { len: 4, loud: -21, n: 1, reach: 9, make: s => { s.ring(196, BELL, { len: 3.6, loud: 1 }); s.ring(196 / 1.19, BELL, { at: .7, len: 3.2, loud: .8 }); drum(s, 58, { len: 1.2, loud: .8 }); s.hiss(300, { type: 'lowpass', len: 2, attack: .3, loud: .4 }); } },
    lit: { len: 5, loud: -18, n: 1, reach: 9, make: s => { s.tone(61.7, { type: 'sawtooth', to: 123.5, over: 2, len: 4.4, attack: 1.4, hold: 1.4, loud: .5, into: s.channel({ hz: 300, to: 3200, over: 2.2 }) }); for (const [i, n] of [0, 3, 5, 8, 10, 13].entries()) haze(s, sing(4, n), { at: .9 + i * .16, len: 3, loud: .34, attack: .4 }); kick(s, 2, 1); for (let i = 0; i < 10; i++) chip(s, sing(4, 10 + i % 5 * 2), { at: 2 + i * .12, len: .4, loud: .3 - i * .02 }); } },
    out: { len: 3, loud: -18, n: 1, reach: 9, make: s => { s.tone(370, { type: 'sawtooth', to: 41, len: 1.9, attack: .02, hold: .9, loud: .6, into: s.channel({ hz: 2600, to: 180, over: 1.7 }) }); boom(s, 2, 1.1); } },
    won: { len: 7, loud: -17, n: 1, make: (s, age) => { const a = +age, b = .3; for (const [n, at, len] of [[0, 0, 1], [3, 1, 1], [5, 2, 1.5], [7, 3.5, .5], [8, 4, 2], [10, 6, 9]]) { crowd(s, a, sing(a, n + 5), { at: at * b, len: len * b * 1.15, loud: .7 }); AGE[a].pluck(s, sing(a, n + 5), { at: at * b, len: .8, loud: .5 }); } for (const [n, at] of [[0, 0], [3, 2], [-2, 4], [0, 6]]) for (const k of [-5, 0, 2]) AGE[a].pad(s, sing(a, n + k), { at: at * b, len: (at < 6 ? 2.2 : 11) * b, attack: .06, hold: .4, loud: .4 }); for (const at of [0, 2, 4, 5, 5.5, 6]) drum(s, 60, { at: at * b, len: at < 6 ? .4 : 1.4, loud: at < 6 ? .7 : 1.2 }); s.hiss(5000, { type: 'highpass', at: 6 * b, len: 2, loud: .16 }); } },
    lost: { len: 7, loud: -20, n: 1, make: (s, age) => { const a = +age; for (const [n, at, len] of [[5, 0, .9], [3, .8, .9], [2, 1.6, .9], [0, 2.4, 3.6]]) AGE[a].lead(s, sing(a, n + 5), { at, len, loud: .6 }); for (const [n, at, len] of [[0, 0, 1.8], [-2, 1.6, 1.2], [-5, 2.4, 4.2]]) AGE[a].pad(s, sing(a, n), { at, len, attack: .3, hold: len * .3, loud: .7 }); drum(s, 48, { len: 1, loud: .7 }); drum(s, 44, { at: 2.4, len: 1.6, loud: 1 }); } },
    // Feet, hooves and heavier things. A step is heard by the ground it lands on.
    step: { len: .25, loud: -38, n: 4, reach: .5, make: (s, ground) => { const g = +ground; if (g === 4) { s.hiss(1100, { to: 2300, len: .15, attack: .02, loud: .9, q: 1.2 }); s.tone(360, { to: 700, at: .05, len: .04, loud: .3 }); return; } s.tone(g === 3 ? 170 : 110, { to: 62, len: .06, loud: .6 }); if (g === 3) { s.hiss(2600, { len: .022, loud: 1 }); s.ring(840, WOOD, { len: .02, loud: .3 }); } else if (g === 2) s.hiss(3600, { len: .1, attack: .02, loud: 1 }); else s.hiss(g ? 1000 : s.r(1700, 2300), { len: g ? .07 : .1, attack: .008, loud: g ? 1.4 : 1.1 }); } },
    gallop: { len: .5, loud: -32, n: 4, reach: .9, make: s => { for (const [at, l] of [[0, 1], [.09, .7], [.17, .9]]) { s.tone(s.r(130, 165), { to: 70, at, len: .06, loud: l }); s.ring(s.r(500, 620), WOOD, { at, len: .03, loud: l * .3 }); s.hiss(800, { at, len: .04, loud: l * .5 }); } } },
    stride: { len: .8, loud: -28, n: 3, reach: 1.2, make: s => { s.tone(210, { type: 'sawtooth', to: 330, len: .2, attack: .06, loud: .12, into: s.channel({ hz: 1100 }) }); drum(s, 52, { at: .16, len: .3 }); s.ring(330, STEEL, { at: .165, len: .2, loud: .3 }); s.hiss(700, { type: 'lowpass', at: .16, len: .22, loud: .6 }); } },
    // The deck.
    tick: { len: .1, loud: -36, n: 1, make: s => { s.tone(1500, { to: 1100, len: .03 }); s.hiss(4200, { len: .008, loud: .5 }); } },
    open: { len: .3, loud: -31, n: 1, make: s => { s.tone(620, { len: .07, loud: .8 }); s.tone(930, { at: .05, len: .13 }); } },
    close: { len: .3, loud: -32, n: 1, make: s => { s.tone(930, { len: .06, loud: .8 }); s.tone(620, { at: .05, len: .12 }); } },
    refuse: { len: .4, loud: -27, n: 1, make: s => { const f = s.channel({ hz: 1300 }); for (const at of [0, .1]) { s.tone(165, { type: 'square', at, len: .085, hold: .03, loud: .6, into: f }); s.tone(110, { at, len: .1, loud: .8 }); } } },
    group: { len: .3, loud: -31, n: 1, make: s => { for (const [i, at] of [0, .06, .12].entries()) s.ring(700 + i * 175, WOOD, { at, len: .1, loud: .8 }); } },
    cancel: { len: .3, loud: -32, n: 1, make: s => s.tone(700, { to: 420, len: .14 }) },
    queue: { len: .3, loud: -32, n: 1, make: s => { s.ring(480, WOOD, { len: .1 }); s.tone(720, { at: .06, len: .12, loud: .6 }); } },
    start: { len: 3.4, loud: -21, n: 1, make: s => { drum(s, 62, { len: .8 }); drum(s, 62, { at: .3, len: .8 }); for (const [n, at, len] of [[5, .3, .6], [8, .85, .5], [10, 1.3, 1.6]]) flute(s, sing(0, n), { at, len, loud: .6 }); AGE[0].pad(s, sing(0, 0), { at: .3, len: 2.6, loud: .6 }); } },
    // People answer: `how` is chosen, sent, charge or ready.
    say: { len: 1.3, loud: -26, n: 3, make: (s, line, age, how) => {
        const a = +age, tune = how === 'chosen' ? TUNE[line][s.v] : how === 'ready' ? [...TUNE[line][0], 5] : TUNE[line][(s.v + 1) % 3].map((n, i, all) => i === all.length - 1 ? n + (how === 'charge' ? -5 : 2) : n), gap = PACE[line] * (how === 'ready' ? 1.3 : 1), up = line === 'siege' || (line === 'commander' && a) ? 0 : 5, voice = line === 'commander' ? AGE[a].lead : AGE[a].pluck;
        UNDER[line](s, a, 0); if (how === 'charge') { drum(s, 80, { at: gap * (tune.length - 1), len: .3, loud: 1 }); drum(s, 110, { at: gap * (tune.length - .5), len: .16, loud: .6 }); }
        for (const [i, n] of tune.entries()) voice(s, sing(a, n + up), { at: i * gap, len: i === tune.length - 1 ? .45 : line === 'commander' ? .2 : .26, loud: .75 });
    } },
    home: { len: 1.4, loud: -27, n: 1, make: (s, type, age) => HOUSE[type](s, +age) }
};
const DECK = ['tick', 'open', 'close', 'refuse', 'group', 'cancel', 'queue', 'start'];

// Beds that go on for as long as something is there.
const LOOPS = {
    engine: { len: 2, loud: -32, reach: .9, make: s => { const f = s.channel({ drive: 2, hz: 900 }); for (let i = 0; i < 46; i++) { const at = i * 2.2 / 46; s.tone(i % 4 ? 88 : 74, { to: 42, at, len: .06, loud: .8 + (i % 4 ? 0 : .2), into: f }); s.hiss(700, { at, len: .035, loud: .3, into: f }); } } },
    tracks: { len: 2, loud: -29, reach: 1.1, make: s => { const f = s.channel({ drive: 3, hz: 620 }); for (let i = 0; i < 33; i++) { const at = i * 2.2 / 33; s.tone(70, { to: 32, at, len: .08, loud: 1, into: f }); if (i % 3 === 0) s.ring(s.r(520, 760), STEEL, { at, len: .06, loud: .16 }); } s.hiss(240, { type: 'lowpass', len: 2.4, hold: 2.3, loud: .4 }); } },
    prop: { len: 2, loud: -32, reach: 1.3, make: s => { const f = s.channel({ hz: 1500 }); for (let i = 0; i < 66; i++) { const at = i * 2.2 / 66; s.tone(170, { type: 'triangle', to: 80, at, len: .04, loud: 1, into: f }); s.hiss(1000, { at, len: .024, loud: .9, into: f }); } } },
    drone: { len: 2, loud: -34, reach: 1.1, make: s => { for (const [hz, l] of [[196, 1], [199, .9], [392, .4], [597, .25]]) s.tone(hz, { type: 'sawtooth', len: 2.4, hold: 2.3, loud: l * .3, wobble: 16, fast: 7, into: s.channel({ hz: 1700 }) }); } },
    hover: { len: 2, loud: -35, reach: .9, make: s => { for (const [hz, l] of [[92, .8], [93.5, .8], [186, .6], [373, .35]]) s.tone(hz, { len: 2.4, hold: 2.3, loud: l * .5 }); s.hiss(1300, { len: 2.4, hold: 2.3, loud: .16, q: 3 }); } },
    beacon: { len: 4, loud: -30, reach: 1.7, make: s => { for (const [hz, l] of [[61.74, 1], [92.6, .6], [123.5, .5], [247, .16], [370.5, .1]]) { s.tone(hz, { len: 4.4, hold: 4.3, loud: l * .4 }); s.tone(hz * 1.0041, { len: 4.4, hold: 4.3, loud: l * .4 }); } } },
    fire: { len: 3, loud: -33, reach: .9, make: s => { s.hiss(420, { type: 'lowpass', len: 3.4, hold: 3.3, loud: .3 }); for (let i = 0; i < 44; i++) s.hiss(s.r(900, 4200), { at: s.r(3.3), len: s.r(.006, .03), loud: s.r(.15, 1) ** 2, q: 2 }); } },
    wind: { len: 6, loud: -42, make: s => { for (let i = 0; i < 4; i++) s.hiss(s.r(260, 420), { to: s.r(300, 700), at: i * 1.6, len: 2.6, attack: .9, hold: .5, loud: s.r(.5, 1), q: .9 }); s.hiss(240, { type: 'lowpass', len: 6.4, hold: 6.3, loud: .4 }); } },
    night: { len: 6, loud: -46, make: s => { for (const [hz, gap, k] of [[4150, .9, 0], [4480, 1.35, .4]]) for (let at = k; at < 6; at += gap) for (let i = 0; i < 4; i++) s.tone(hz, { at: at + i * .045, len: .035, attack: .008, loud: .6 }); } }
};
const BED = { fast: [null, null, null, 'engine', 'hover'], siege: [null, null, null, 'tracks', null], air: [null, null, null, 'prop', 'drone'] };

const SHOT = {
    foot: [null, null, 'musket', 'rifle', 'laser'], bow: ['sling', 'string', 'throw', 'burst', 'rail'], fast: [null, null, null, 'autogun', 'lance'], siege: [null, null, 'cannon', 'tankgun', 'plasma'],
    air: [null, null, null, 'release', 'missile'], commander: [null, null, 'pistol', 'pistol', 'blaster'], tower: ['string', 'string', 'musket', 'autogun', 'rail'], hearth: ['string', 'string', 'musket', 'rifle', 'laser']
};
const BLOW = { worker: ['tool', 'tool'], foot: ['club', 'spear'], fast: ['club', 'sword'], siege: ['ram', 'ram'], commander: ['club', 'sword'] };
const LAND = ['stone', 'arrow', 'bullet', 'bullet', 'sear'], WHEELS = 3;                  // from this age on, riders and siege are machines
const blast = e => `boom ${e.line === 'bow' ? 0 : e.line === 'siege' && e.age > 3 ? 2 : 1}`;

/* ---------- making and keeping ---------- */

const kept = new Map();
// Drawn once, off to the side, and kept. `round` makes a bed whose end runs into its beginning.
// Levels are set by ear, not by the highest peak: the loudest twentieth of a second counts, and deep tones count for little, as they do on small speakers.
async function draw({ make, len, loud }, words, v, round) {
    const extra = round ? .4 : 0, c = new OfflineAudioContext(1, Math.ceil((len + extra) * RATE), RATE);
    make(tools(c, c.destination, 0, v), ...words);
    const from = (await c.startRendering()).getChannelData(0), whole = Math.round(len * RATE);
    let last = whole - 1, top = 0, low = 0, e = 0, most = 1e-9;
    if (round) for (let i = 0, n = from.length - whole; i < n; i++) { const k = i / n; from[i] = from[i] * Math.sqrt(k) + from[whole + i] * Math.sqrt(1 - k); }
    for (let i = 0; i < whole; i++) { const x = from[i]; top = Math.max(top, Math.abs(x)); low += (x - low) * .09; e += ((x - low) ** 2 - e) / 1600; most = Math.max(most, e); }
    if (!round) while (last > 400 && Math.abs(from[last]) < top * .002) last--;
    const b = new AudioBuffer({ length: last + 1, sampleRate: RATE, numberOfChannels: 1 }), to = b.getChannelData(0), k = Math.min(.9 / (top || 1), 10 ** (loud / 20) / Math.sqrt(most));
    for (let i = 0; i <= last; i++) to[i] = from[i] * k * (round ? 1 : Math.min(1, (last - i) / 200));
    return b;
}
// The versions of a sound, made the first time anybody asks. Gives an array that fills up.
function take(name) {
    let got = kept.get(name);
    if (!got) {
        const [first, ...words] = name.split(' '), sound = SOUNDS[first], loop = LOOPS[first]; got = []; kept.set(name, got);
        const all = Array.from({ length: loop ? 1 : sound.n }, (_, v) => draw(loop || sound, words, v, !!loop).then(b => { got.push(b); }, () => { /* it stays silent */ }));
        got.first = Promise.race(all); got.ready = Promise.all(all);
    }
    return got;
}

/* ---------- music ---------- */

// Never the same twice and never in the way: a tune of eight bars over four chords, a rest, another tune. In a fight the drums come in and the rests go.
const RHYTHMS = [[0, 6, 8, 12], [0, 4, 6, 12], [0, 3, 6, 8, 14], [0, 8, 12], [2, 4, 8, 14], [0, 8, 10, 12]];
function band(c, out) {
    let s = null; const any = list => list[Math.random() * list.length | 0];
    let at = 0, n = 0, bars = 0, piece = null, war = false, age = 0;
    const compose = () => {
        const tune = () => { let p = any([0, 2, 4]); return any(RHYTHMS).map((when, i) => { p = clamp(p + (i ? any([-2, -1, -1, 1, 1, 2]) : 0), -3, 7); return [when, p]; }); };
        const a = tune(), b = tune(), g = c.createGain();
        g.gain.value = AGE[age].mix[+war]; g.connect(out); s = tools(c, g);
        piece = { way: any(AGE[age].ways), tunes: [a, null, a, b, null, a, b, null], rests: war ? 0 : 2 + (Math.random() * 4 | 0), arp: any([[0, 2, 4, 2], [0, 4, 2, 5], [4, 2, 0, 2]]), sparse: Math.random() < .5, sings: Math.random() < .8 }; bars = 0;
    };
    // One sixteenth of a bar.
    const play = (t, k, dt) => {
        const A = AGE[age], silent = bars >= 8, chord = piece.way[bars >> 1 & 3], oct = A.steps.length, fifth = oct < 7 ? 3 : 4;
        if (k === 0 && bars % 2 === 0) for (const [d, l] of [[0, .3], [fifth, .2], [2 + oct, .13]]) A.pad(s, pitch(age, chord + d - (A.root > 105 ? oct : 0)), { at: t, len: dt * (silent ? 40 : 34), attack: dt * 8, hold: dt * 14, loud: l * (silent ? .7 : 1) * (war ? .8 : 1) });
        if (silent) return;
        if (k % 2 === 0 && (war || (k % 4 === 0 || !piece.sparse)) && Math.random() < (war ? .9 : .72)) A.pluck(s, pitch(age, chord + (piece.arp[k >> 1 & 3] === 4 ? fifth : piece.arp[k >> 1 & 3]) + oct), { at: t + Math.random() * .012, len: dt * 5, loud: (k % 8 === 0 ? .2 : .13) * (war ? .75 : 1) });
        const tune = piece.sings && piece.tunes[bars];
        if (tune && !war) for (const [i, [when, p]] of tune.entries()) if (when === k) { const next = i + 1 < tune.length ? tune[i + 1][0] : 20; A.lead(s, pitch(age, chord + p + oct), { at: t + Math.random() * .015, len: dt * (next - when) * 1.1 + .1, loud: .2 }); }
        if (!war) { if (age === 0 && (k === 0 || k === 10) && !piece.sparse) drum(s, k ? 92 : 70, { at: t, len: .4, loud: k ? .14 : .24 }); return; }
        // To arms.
        if (k % 2 === 0) A.pad(s, pitch(age, chord + (k === 6 || k === 14 ? fifth : 0)) / (A.root > 105 ? 2 : 1), { at: t, len: dt * 2.2, attack: .008, hold: dt * .8, loud: k % 8 ? .24 : .34 });
        if (tune && bars % 4 === 3 && [0, 3, 6].includes(k)) A.lead(s, pitch(age, chord + [0, 1, 2][k / 3] + oct), { at: t, len: k === 6 ? dt * 9 : dt * 2.5, loud: .2 });
        if (age < 2) { const l = [1, 0, 0, .5, 0, 0, .8, 0, .9, 0, .4, 0, .8, 0, .5, .4][k]; if (l) drum(s, k % 6 ? 88 : 62, { at: t, len: .3, loud: l * .42 }); if (age && k % 4 === 2) hat(s, t, .05); }
        else if (age === 2) { const l = [.9, 0, .3, .3, .7, 0, .4, 0, .9, 0, .3, .3, .7, .3, .5, .5][k]; if (l) snare(s, t, l * .16); if (k % 8 === 0) drum(s, 58, { at: t, len: .4, loud: .5 }); }
        else { if (k % 4 === 0 && (age > 3 || k % 8 === 0)) kick(s, t, .42); if (k % 8 === 4) snare(s, t, .17); if (age > 3 || k % 2 === 0) hat(s, t, k % 4 === 2 ? .07 : .035, k % 4 === 2 ? .08 : .03); }
    };
    return {
        // Called often: writes down whatever is due in the next moment.
        go(now, forAge, tense) {
            if (at < now) at = now + .08;
            while (at < now + .5) {
                if (n === 0 && (!piece || age !== forAge || war !== tense || bars >= 8 + piece.rests)) { age = forAge; war = tense; compose(); }
                const dt = 15 / (AGE[age].bpm * (war ? 1.28 : 1));
                play(at, n, dt); at += dt; if (++n === 16) { n = 0; bars++; if (war && bars >= 8) compose(); }
            }
        },
        rest() { piece = null; n = 0; at = 0; }
    };
}

/* ---------- the desk ---------- */

function desk(c) {
    const node = (gain, into) => { const g = c.createGain(); g.gain.value = gain; if (into) g.connect(into); return g; };
    const press = (threshold, ratio, attack, release, knee, into) => { const p = c.createDynamicsCompressor(); p.threshold.value = threshold; p.ratio.value = ratio; p.attack.value = attack; p.release.value = release; p.knee.value = knee; p.connect(into); return p; };
    // A compressor lets the very first moment of a crash through. Whatever is still too high after it is rounded off instead of cut.
    const round = c.createWaveShaper(); round.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 512 - 2, a = Math.abs(x); return a < .7 ? x : Math.sign(x) * (.7 + .28 * Math.tanh((a - .7) / .28)); }); round.connect(c.destination);
    const limit = press(-5, 20, .001, .09, 3, node(.5, round)), master = node(.8, limit), world = node(1, press(-20, 3.5, .004, .2, 12, master)), deck = node(.9, master);
    const veil = c.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = 9000; const score = node(.5, veil); veil.connect(master);
    // The open air: a short, dull answer from the land. The two sides differ, so far things sound wide.
    const hall = c.createConvolver(), n = RATE * 1.3 | 0, b = new AudioBuffer({ length: n, sampleRate: RATE, numberOfChannels: 2 });
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let low = 0; for (let i = 0; i < n; i++) { low += (Math.random() * 2 - 1 - low) * lerp(.5, .06, i / n); d[i] = low * (1 - i / n) ** 3.2 * (i < 500 ? i / 500 : 1); } }
    if (c.sampleRate !== RATE) { const o = c.createBuffer(2, Math.ceil(n * c.sampleRate / RATE), c.sampleRate); for (let k = 0; k < 2; k++) { const f = b.getChannelData(k), t = o.getChannelData(k); for (let i = 0; i < t.length; i++) t[i] = f[Math.min(n - 1, i * RATE / c.sampleRate | 0)]; } hall.buffer = o; } else hall.buffer = b;
    hall.connect(node(.9, world));
    return { master, world, deck, veil, score, hall };
}

export function createAudio() {
    let wanted = store.get('play-sound') === 'on', touched = false, c = null, d = null, music = null, mood = 'auto', held = false;
    let mine = 0, ear = { x: 0, z: 0, yaw: 0, far: 26 }, seenAt = -1, seenState = null, heat = 0, tense = false, age = 0, answered = 0, warned = -1e9, over = false, blow = null;
    const voices = [], lately = new Map(), beds = {}, walked = new Map();

    const ease = (p, v, over = .1) => { p.cancelScheduledValues(c.currentTime); p.setTargetAtTime(v, c.currentTime, over); };
    const wake = () => {
        if (!wanted || !touched) return;
        if (!c) {
            const Context = window.AudioContext || window.webkitAudioContext;
            if (!Context || !window.OfflineAudioContext) return;
            c = new Context({ latencyHint: 'interactive' }); d = desk(c); music = band(c, d.score); settle();
            setInterval(conduct, 120);
            for (const name of DECK) take(name);
        }
        if (c.state !== 'running' && !document.hidden) c.resume().catch(() => {});
    };
    const settle = () => { if (c) { ease(d.world.gain, held ? 0 : 1, .06); ease(d.veil.frequency, held ? 650 : 9000, .2); ease(d.score.gain, held ? .3 : .5, .2); } };
    const conduct = () => {
        if (!c || c.state !== 'running') return;
        if (mood === 'off' || over) { music.rest(); return; }
        music.go(c.currentTime, age, !held && (mood === 'tense' || (mood === 'auto' && tense)));
    };
    for (const name of ['pointerdown', 'pointerup', 'keydown']) addEventListener(name, () => { touched = true; wake(); }, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!c) return; if (document.hidden) c.suspend(); else wake(); });

    // Puts one sound into the air. far: 0 beside us, 1 as far as it carries.
    const start = (name, buffers, { vol = 1, pan = 0, far = 0, wait = 0, rate = 1, into }) => {
        const now = c.currentTime;
        if (into === d.world) {
            for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end < now) { voices[i] = voices.at(-1); voices.pop(); }
            // Full up: the faintest makes room, unless this one is fainter still.
            if (voices.length >= MOST) {
                const least = voices.reduce((a, b) => b.vol < a.vol ? b : a);
                if (least.vol >= vol) return;
                least.gain.gain.setTargetAtTime(0, now, .012); least.src.stop(now + .06); voices[voices.indexOf(least)] = voices.at(-1); voices.pop();
            }
        }
        const src = c.createBufferSource(), gain = c.createGain(), at = now + wait;
        src.buffer = buffers[Math.random() * buffers.length | 0]; src.playbackRate.value = rate; gain.gain.value = vol;
        let last = src;
        if (far > .08) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + 13000 * (1 - far) ** 2.2; last = last.connect(f); }
        last = last.connect(gain);
        if (into === d.world) { const send = c.createGain(); send.gain.value = .1 + far * .5; last.connect(send).connect(d.hall); voices.push({ vol, gain, src, end: at + src.buffer.duration / rate }); }
        if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; last = last.connect(p); }
        last.connect(into); src.start(at);
    };
    const play = (name, how = {}) => {
        if (!c || c.state !== 'running' || !wanted) return;
        const got = take(name), o = { into: d.deck, ...how };
        if (got.length) { start(name, got, o); return; }
        // Heard for the first time, it has to be made first. That is quick, and if it isn't, the moment has passed.
        const asked = c.currentTime; got.first.then(() => { if (got.length && c.currentTime - asked < (SOUNDS[name.split(' ', 1)[0]].len > 2 ? 1.5 : .25)) start(name, got, o); });
    };
    // Where something is, for these ears: nothing if it is too far to hear.
    const from = (x, z, reach = 1) => {
        const dx = x - ear.x, dz = z - ear.z, away = hypot(dx, dz), far = away / ((14 + ear.far * .75) * reach);
        if (far >= 1) return null;
        return { far: clamp(far + ear.far * .004, 0, 1), vol: (1 - far) ** 1.6 / (1 + ear.far * .018), pan: clamp((dz * Math.sin(ear.yaw) - dx * Math.cos(ear.yaw)) / (away * .5 + 3 + ear.far * .4), -1, 1) * .85 };
    };
    const at = (name, x, z, { vol = 1, spread = .045, rate = 1 } = {}) => {
        const where = from(x, z, SOUNDS[name.split(' ', 1)[0]].reach);
        if (!where || where.vol * vol < .015) return;
        // Twenty muskets at once are a volley: the first few are heard, each a little later, the rest are in them.
        const now = c.currentTime, l = lately.get(name), n = l && now - l.at < .09 ? l.n + 1 : 0;
        if (n > 3) return;
        lately.set(name, { at: n ? l.at : now, n }); play(name, { ...where, vol: where.vol * vol * (1 - n * .17), wait: Math.random() * spread, rate: rate * (.95 + Math.random() * .1), into: d.world });
    };
    // News of our own reaches us wherever we are, only fainter.
    const news = (name, x, z, vol = 1) => { const w = from(x, z); play(name, { vol: vol * (w ? .6 + .4 * w.vol : .5), pan: w ? w.pan * .7 : 0 }); };
    const hush = seconds => { if (mood === 'off') return; ease(d.score.gain, .08, .1); d.score.gain.setTargetAtTime(held ? .3 : .5, c.currentTime + seconds, 1); };

    const HEAR = {
        shot: (e, s, me, self) => { const name = SHOT[e.line][e.age]; if (name) at(name, e.x, e.z, { spread: self && self.id === e.id ? 0 : .05, rate: e.line === 'tower' ? .86 : 1, vol: self && self.id === e.id ? 1.1 : .9 }); },
        blow: e => at((BLOW[e.line] || BLOW.foot)[Math.min(1, e.age)], e.x, e.z, { vol: e.line === 'commander' ? 1.2 : 1, rate: e.line === 'commander' ? .88 : 1 }),
        land: e => at(e.splash ? blast(e) : LAND[e.age], e.x, e.z, { vol: e.splash || e.target ? 1 : .6 }),
        chop: e => at(e.kind === 'ruin' ? 'ore' : e.kind, e.x, e.z), spent: e => at(e.kind === 'tree' ? 'felled' : 'spent', e.x, e.z),
        dropped: (e, s, me) => { if (e.p === me) at(`drop ${e.res}`, e.x, e.z); },
        placed: (e, s, me) => { if (e.p === me) at('stake', e.x, e.z, { spread: 0 }); },
        built: (e, s, me) => { if (e.p === me) news(`built ${s.players[me].age}`, e.x, e.z); },
        trained: (e, s, me) => { if (e.p === me) news(`say ${e.line} ${s.players[me].age} ready`, e.x, e.z, .9); },
        studied: (e, s, me) => { if (e.p === me) news(`studied ${s.players[me].age}`, e.x, e.z); },
        aged: (e, s, me) => { if (e.p === me) { hush(3.5); play(`aged ${e.age}`); } else play(`rumour ${s.players[me].age}`); },
        ruin: (e, s, me) => { if (e.p === me) news(`ruin ${s.players[me].age}`, e.x, e.z); },
        rally: (e, s) => at(`rally ${s.players[e.p].age}`, e.x, e.z, { spread: 0 }),
        death: e => at(e.line === 'air' ? 'crash' : e.age >= WHEELS && UNITS[e.line].class !== 'foot' && e.line !== 'worker' && e.line !== 'bow' || e.line === 'siege' ? 'wreck' : e.line === 'fast' ? 'tumble' : 'fall', e.x, e.z),
        razed: e => at(`razed ${e.size} ${e.age}`, e.x, e.z, { spread: 0 }),
        attacked: (e, s, me) => { if (e.p === me && c.currentTime - warned > 7) { warned = c.currentTime; news(`alert ${s.players[me].age}`, e.x, e.z); } },
        hurt: (e, s, me, self) => { if (self && self.id === e.id) play('hurt', { rate: .95 + Math.random() * .1, vol: .8 }); },
        beacon: e => { hush(3); play(e.on ? 'lit' : 'out'); }, fallen: () => { hush(3); play('fallen'); },
        over: (e, s, me) => { over = true; play(`${e.winner === me ? 'won' : 'lost'} ${s.players[me].age}`, { wait: .5 }); }
    };
    // These are heard wherever they happen, by everybody.
    const LOUD = new Set(['aged', 'beacon', 'fallen', 'over', 'hurt', 'attacked']);

    // Footsteps, hooves and walkers, by how far each has gone.
    const feet = (s, sight, self) => {
        let left = 5;
        for (const u of s.units) {
            const dx = u.x - u.px, dz = u.z - u.pz, gone = Math.abs(dx) + Math.abs(dz) > .004 ? hypot(dx, dz) : 0;
            if (!gone || u.line === 'air' || (ear.far > 20 && u.line !== 'fast' && u.line !== 'siege')) continue;
            const g = s.players[u.p].age, beast = u.line === 'fast' && g < WHEELS, giant = u.line === 'siege' && g > 3;
            if ((u.line === 'fast' || u.line === 'siege') && !beast && !giant) continue;
            const every = beast ? 1.7 : giant ? 1.15 : .8, w = (walked.get(u.id) ?? Math.random() * every) + gone;
            walked.set(u.id, w % every);
            if (w < every || left <= 0 || sight[(u.z | 0) * s.size + (u.x | 0)] !== 2) continue;
            const mine = self && self.id === u.id; if (!mine && Math.abs(u.x - ear.x) + Math.abs(u.z - ear.z) > (beast || giant ? 60 : 14)) continue;
            left--; at(beast ? 'gallop' : giant ? 'stride' : `step ${s.map.ground[(u.z | 0) * s.size + (u.x | 0)]}`, u.x, u.z, { vol: mine ? .9 : .7, spread: mine ? 0 : .05 });
        }
        if (walked.size > s.units.length * 2 + 60) walked.clear();
    };
    // Engines and fires: one bed of each kind, as loud as all of that kind together.
    const hum = (s, sight) => {
        const sums = {}, add = (kind, x, z, k) => { const w = from(x, z, LOOPS[kind].reach); if (w) { const o = sums[kind] ||= { v: 0, pan: 0, far: 0, k: 0 }; const p = w.vol * w.vol; o.v += p; o.pan += w.pan * p; o.far += w.far * p; o.k += k * p; } };
        for (const u of s.units) { const kind = BED[u.line]?.[s.players[u.p].age]; if (kind && sight[(u.z | 0) * s.size + (u.x | 0)] === 2) add(kind, u.x, u.z, u.line === 'air' ? 1.05 : .84 + Math.min(.3, hypot(u.x - u.px, u.z - u.pz) * 1.4)); }
        for (const b of s.buildings) {
            const x = b.x + b.size / 2, z = b.z + b.size / 2;
            if (sight[(z | 0) * s.size + (x | 0)] !== 2) continue;
            if (b.type === 'beacon' && b.done >= 1) add('beacon', x, z, 1); else if (b.done >= 1 && b.hp < b.max * FIRE) add('fire', x, z, 1); else if (b.type === 'hearth' && b.age === 0) add('fire', x, z, .8);
        }
        const quiet = 1 - heat * .7, high = clamp(ear.far / 46, 0, 1); sums.wind = { v: (.45 + high * .55) ** 2, pan: 0, far: 0, k: 1 }; sums.night = { v: ((1 - high) * quiet) ** 2, pan: 0, far: 0, k: 1 };
        for (const kind in LOOPS) {
            const o = sums[kind];
            if (!o && !beds[kind]) continue;
            let bed = beds[kind];
            if (!bed) {
                const got = take(kind); if (!got.length) continue;
                const src = c.createBufferSource(), f = c.createBiquadFilter(), gain = c.createGain(), pan = c.createStereoPanner ? c.createStereoPanner() : null;
                src.buffer = got[0]; src.loop = true; f.type = 'lowpass'; gain.gain.value = 0; src.connect(f).connect(gain); if (pan) gain.connect(pan).connect(d.world); else gain.connect(d.world); src.start(0, Math.random() * got[0].duration); bed = beds[kind] = { src, f, gain, pan, idle: 0 };
            }
            const now = c.currentTime, v = o ? Math.min(1, Math.sqrt(o.v)) : 0; bed.gain.gain.setTargetAtTime(v, now, .18);
            if (o) { bed.idle = 0; bed.pan?.pan.setTargetAtTime(o.pan / o.v, now, .15); bed.f.frequency.setTargetAtTime(900 + 13000 * (1 - o.far / o.v) ** 2.2, now, .2); bed.src.playbackRate.setTargetAtTime(o.k / o.v, now, .25); } else if (++bed.idle > 20) { bed.src.stop(); delete beds[kind]; }
        }
    };
    const still = () => { for (const kind in beds) { beds[kind].src.stop(); delete beds[kind]; } };

    const lead = (s, ids) => {
        const own = ids.map(id => find(s, id)).filter(o => o && (o.line || o.type)), men = own.filter(o => o.line);
        if (!men.length) return own[0] || null;
        if (men.some(u => u.line === 'commander')) return men.find(u => u.line === 'commander');
        const n = {}; for (const u of men) n[u.line] = (n[u.line] || 0) + 1;
        const most = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; return men.find(u => u.line === most);
    };
    // Quick clicks don't pile answers on top of each other.
    const answer = (name, vol = 1) => { if (!c || c.currentTime - answered < .11) return; answered = c.currentTime; play(name, { vol, rate: .985 + Math.random() * .03 }); };

    return {
        see(s, me, where) {
            ear = where || ear; mine = me;
            if (s === seenState && s.t === seenAt) return;
            if (s !== seenState || s.t < seenAt) { seenState = s; heat = 0; tense = false; over = !!s.over; walked.clear(); }
            seenAt = s.t; age = s.players[me].age;
            const sight = s.players[me].sight, self = s.units.find(u => u.p === me && u.drive), ready = c && c.state === 'running' && wanted && !held;
            heat = Math.max(0, heat - 1 / TICK / 14);
            for (const e of s.events) {
                if (e.type === 'hurt' && (e.p === me || sight[(e.z | 0) * s.size + (e.x | 0)] === 2)) heat = Math.min(1, heat + .045);
                if (!ready || !HEAR[e.type] || !(e.p === me || LOUD.has(e.type) || sight[(e.z | 0) * s.size + (e.x | 0)] === 2)) continue;
                HEAR[e.type](e, s, me, self);
            }
            if (tense ? heat < .1 : heat > .4) tense = !tense;
            if (!ready) return;
            if (self) { if (self.blow && self.blow !== blow) at('swing', self.x, self.z, { spread: 0 }); blow = self.blow; }
            for (const b of s.buildings) if (b.done < 1 && b.crew > 0 && (s.t + b.id * 7) % Math.max(5, Math.round(13 / Math.sqrt(b.crew))) === 0 && sight[(b.z | 0) * s.size + (b.x | 0)] === 2) at(`hammer ${s.players[b.p].age}`, b.x + b.size / 2, b.z + b.size / 2);
            feet(s, sight, self);
            if (s.t % 4 === 0) hum(s, sight);
        },
        ui(name) { play(name === 'alert' ? `alert ${age}` : name === 'place' ? 'stake' : DECK.includes(name) ? name : 'tick'); },
        select(s, ids) {
            const o = lead(s, ids); if (!o) return;
            if (o.p !== mine) answer('tick'); else if (o.line) answer(`say ${o.line} ${s.players[o.p].age} chosen`); else answer(o.done < 1 ? `hammer ${o.age}` : `home ${o.type} ${o.age}`);
        },
        order(s, cmd, res) {
            if (cmd.do === 'steer' || cmd.do === 'strike' || cmd.do === 'drive' || cmd.do === 'cheer') { if (res.ok || cmd.do === 'steer') return; }
            if (!res.ok) { if (c && c.currentTime - answered > .2) { answered = c.currentTime; play('refuse'); } return; }
            if (cmd.do === 'train' || cmd.do === 'study' || cmd.do === 'age') { answer('queue'); return; }
            if (cmd.do === 'cancel' || cmd.do === 'sell') { answer('cancel'); return; }
            if (cmd.do === 'swap') { answer('home market 1'); return; }
            if (cmd.do === 'rally') { answer('group'); return; }
            const o = cmd.ids && lead(s, cmd.ids); if (!o || !o.line || cmd.do === 'place') return;
            const foe = cmd.do === 'use' && find(s, cmd.id), hot = cmd.do === 'charge' || (foe && foe.p !== undefined && foe.p !== o.p); answer(`say ${o.line} ${s.players[o.p].age} ${hot ? 'charge' : 'sent'}`);
        },
        music(to = 'auto') { mood = to || 'off'; if (mood === 'auto' || mood === 'calm') over = false; },
        pause(on) { held = !!on; settle(); },
        on(to) { wanted = !!to; if (wanted) { touched = true; wake(); if (c) { ease(d.master.gain, .8, .05); setTimeout(() => play('open'), 60); } } else if (c) { ease(d.master.gain, 0, .03); still(); setTimeout(() => { if (!wanted) c.suspend(); }, 180); } }
    };
}
