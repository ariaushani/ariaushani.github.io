// Seven voices. Every place in the song has its own note, and what is forgotten is a voice that falls out.
const NOTES = [196, 220, 261.63, 293.66, 329.63, 392, 440, 523.25], VOWEL = { economy: [600, 1000], military: [430, 850], people: [720, 1150], belief: [350, 700] };
export function createVoice(app) {
    let ac = null, out = null; const on = () => app.settings.noises && !document.hidden;
    const wake = () => { if (!ac) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return null; try { ac = new A(); out = ac.createGain(); out.gain.value = .5; const d = ac.createDelay(1), f = ac.createGain(); d.delayTime.value = .27; f.gain.value = .24; out.connect(ac.destination); out.connect(d); d.connect(f); f.connect(d); f.connect(ac.destination); } catch { ac = null; } } if (ac?.state === 'suspended') ac.resume().catch(() => {}); return ac; };
    // One voice: two throats a little apart, two vowels, and it breathes in first.
    function sing(i, sign, { at = 0, long = .9, loud = .12, fall = 0 } = {}) {
        if (!on() || !wake()) return; const t = ac.currentTime + .02 + at, v = ac.createGain(), hz = NOTES[i] || 262; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(loud, t + .09); v.gain.setValueAtTime(loud, t + long * .55); v.gain.exponentialRampToValueAtTime(.0008, t + long);
        const a = ac.createOscillator(), b = ac.createOscillator(); a.type = 'sawtooth'; b.type = 'triangle'; for (const [o, k] of [[a, 1.003], [b, .997]]) { o.frequency.setValueAtTime(hz * k * .985, t); o.frequency.linearRampToValueAtTime(hz * k, t + .1); if (fall) o.frequency.exponentialRampToValueAtTime(hz * k * fall, t + long); }
        for (const [n, f] of (VOWEL[sign] || VOWEL.people).entries()) { const q = ac.createBiquadFilter(); q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 4; const g = ac.createGain(); g.gain.value = n ? .5 : 1; a.connect(q); b.connect(q); q.connect(g); g.connect(v); } v.connect(out); a.start(t); b.start(t); a.stop(t + long + .05); b.stop(t + long + .05); a.onended = () => v.disconnect();
    }
    return {
        sing,
        // The song from the first line to the last; `gap` is the place where somebody no longer sings.
        round(signs, { gap = -1, at = 0, step = .17 } = {}) { signs.forEach((s, i) => { if (s && i !== gap) sing(i, s, { at: at + i * step, long: .5, loud: .09 }); }); },
        lose(i, sign, signs) { sing(i, sign, { long: 1.5, loud: .15, fall: .55 }); this.round(signs, { gap: i, at: 1.25 }); }, gain(i, sign) { sing(i, sign, { at: 2.65, long: 1.4, loud: .15 }); }, all(signs, i) { signs.forEach((s, k) => { if (s) sing(k, s, { at: k === i ? 0 : .35 + k * .03, long: k === i ? 1.9 : 1.2, loud: k === i ? .17 : .05 }); }); },
        close() { ac?.close().catch(() => {}); ac = null; }
    };
}
