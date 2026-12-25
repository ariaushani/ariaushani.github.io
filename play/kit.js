// What the games share: a memory that may be missing, and a small synthesiser.
const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const store = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window: play on */ } }
};
// Every note also runs through a delay, so it comes back quieter a moment later.
const sound = (() => {
    let on = store.get('play-sound') === 'on', audio, wait = .36;
    const listen = () => {
        if (!on) return;
        if (!audio) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            const c = new Ctx(), out = c.createGain(), delay = c.createDelay(2), again = c.createGain();
            out.gain.value = .22; again.gain.value = .42; delay.delayTime.value = wait;
            out.connect(c.destination); out.connect(delay); delay.connect(again); again.connect(delay); again.connect(c.destination);
            audio = { c, out, delay };
        }
        if (audio.c.state === 'suspended') audio.c.resume();
    };
    // Steps are semitones above the A below middle C.
    const note = (step, { len = .3, type = 'triangle', loud = 1, slide = 0, wait = 0 } = {}) => {
        if (!on || !audio) return;
        const { c, out } = audio, at = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(), hz = 220 * 2 ** (step / 12);
        o.type = type; o.frequency.setValueAtTime(hz, at);
        if (slide) o.frequency.exponentialRampToValueAtTime(hz * 2 ** (slide / 12), at + len);
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + .008); g.gain.exponentialRampToValueAtTime(.001, at + len);
        o.connect(g).connect(out); o.start(at); o.stop(at + len + .02);
    };
    return {
        listen, note,
        scale: n => [0, 3, 5, 7, 10][n % 5] + 12 * Math.floor(n / 5),
        echo: secs => { wait = secs; if (audio) audio.delay.delayTime.value = secs; },
        rest: () => { if (audio) audio.c.suspend(); },
        button: after => {
            const label = () => { $('sound').textContent = on ? 'Sound on' : 'Sound off'; };
            $('sound').onclick = () => { on = !on; store.set('play-sound', on ? 'on' : 'off'); label(); listen(); note(12); after(); };
            label(); $('sound').hidden = false;
        }
    };
})();
