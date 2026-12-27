// Hour, season and weather, and the light they give. All of it follows from the game's time and seed, so a saved game looks the same when it is opened again.
//
//   hour(s) → 0 to 24           weather(s, T) → { rain, snowing, wind, cloud }, each 0 to 1
//   createLight(px) → { now, step(dt, s, T, clock), lamps(list, n, x, z), force, mood }     `now` has what the rest of the picture asks for: hour, day, night, snow, rain, season …
//
// A day takes three and a half minutes, so that a year (four minutes) never has the same hours in the same season twice running; the night takes a fifth of it.
import { SEASON, season } from '../sim/core.js';
import { noise } from '../sim/rng.js';
import { mix, smooth } from './maths.js';

export const DAY = 210;
const RISE = 5.6, SET = 20.2, LIGHT = .79, START = .13 * DAY;
export const hourAt = t => { const p = ((t + START) % DAY + DAY) % DAY / DAY; return p < LIGHT ? RISE + p / LIGHT * (SET - RISE) : (SET + (p - LIGHT) / (1 - LIGHT) * (24 - SET + RISE)) % 24; };
export const hour = s => hourAt(s.t);

// How much it rains, how much snow lies, how green the grass is.
const CLIMATE = {
    cold: { rain: .64, snow: 1, grass: [.13, .26, .11, .25, .35, .12] }, mild: { rain: .62, snow: .96, grass: [.15, .27, .09, .30, .38, .11] }, wet: { rain: .50, snow: 0, grass: [.09, .27, .07, .21, .38, .09] },
    dry: { rain: .74, snow: .34, grass: [.21, .27, .09, .36, .38, .13] }, hot: { rain: .74, snow: 0, grass: [.19, .27, .08, .36, .38, .11] }, desert: { rain: .86, snow: 0, grass: [.20, .27, .09, .36, .37, .13] }
};
export const climate = T => CLIMATE[T.site?.climate] || CLIMATE.mild;
const wx = { rain: 0, snowing: 0, wind: 0, cloud: 0 };
export function weather(s, T, t = s.t) {
    const C = climate(T), n = noise(t / 44, 3, T.seed || 1), white = season(s) === 3 && C.snow > .3; wx.wind = .25 + noise(t / 31, 8, T.seed || 1) * .75; wx.cloud = noise(t / 60, 5, T.seed || 1);
    const wet = T.body !== 'earth' || t < 110 ? 0 : smooth(C.rain - (white ? .14 : 0), C.rain + .1, n); wx.rain = white ? 0 : wet; wx.snowing = white ? wet : 0; return wx;
}

export function createLight(px) {
    const U = px.uniforms, now = { hour: 9, day: 1, night: 0, snow: 0, rain: 0, snowing: 0, wind: .4, season: 0, part: 0, year: 0, grass: [.15, .27, .09, .3, .38, .11], flare: 0, time: 0, still: false, low: 0, ice: 0 }, force = {}, mood = {}; let fresh = true, sunAt = -1;
    const pickAt = new Float32Array(33), pickIs = new Int32Array(33), C1 = [[1.5, 1.0, .5], [1.8, .9, .3], [1.0, 1.15, 1.4], [1.3, .4, 1.1]], tint = [0, 0, 0, 0, 0, 0];
    function step(dt, s, T, clock) {
        const C = climate(T), W = weather(s, T, clock), ease = fresh ? 1 : Math.min(1, dt * .35), q = force.season ?? season(s), part = force.part ?? (s.hold ? .5 : clock % SEASON / SEASON); now.season = q; now.part = part; now.year = q + (clock < SEASON && force.part === undefined ? Math.max(part, .45) : part);
        // The people arrive in a spring that is already green.
        const first = clock < SEASON && force.season === undefined, lies = first ? 0 : q === 3 ? smooth(0, .22, part) : q === 0 ? 1 - smooth(.02, .22, part) : q === 2 && T.site?.climate === 'cold' ? smooth(.7, 1, part) * .4 : 0; now.snow = mix(now.snow, force.snow ?? (T.body === 'earth' ? C.snow * lies : 0), ease); now.rain = mix(now.rain, force.rain ?? W.rain, ease); now.snowing = mix(now.snowing, force.snowing ?? (force.rain === undefined ? W.snowing : 0), ease); now.wind = mix(now.wind, W.wind + now.rain * .5, ease); now.low = mix(now.low, force.low ?? (s.hold && !C.snow ? 1 : 0), fresh ? 1 : Math.min(1, dt * .15)); now.ice = mix(now.ice, force.ice ?? (s.hold && C.snow ? 1 : 0), fresh ? 1 : Math.min(1, dt * .15)); /* in the great trial the river sinks, or freezes from bank to bank */
        // The grass is youngest in spring, tired in autumn.
        const old = q === 2 ? smooth(0, .8, part) : q === 3 ? 1 : q === 0 && !first ? 1 - smooth(0, .4, part) : 0, young = q === 0 ? first ? .8 : smooth(.1, .5, part) : q === 1 ? 1 - smooth(0, .6, part) : 0; for (let i = 0; i < 6; i++) tint[i] = C.grass[i] * (1 + young * (i % 3 === 1 ? .12 : i % 3 === 0 ? -.08 : 0)) * (1 + old * (i % 3 === 0 ? .38 : i % 3 === 1 ? -.10 : -.1)); for (let i = 0; i < 6; i++) now.grass[i] = mix(now.grass[i], tint[i], ease);
        now.flare = Math.max(0, now.flare - dt * .8); fresh = false;
        // The sun moves in small steps: shadows that crept a little in every picture would never lie still.
        const h = now.hour = force.hour ?? mood.hour ?? hourAt(clock), a = (Math.round(h * 24) / 24 - 6) / 12 * Math.PI, up = Math.sin(a), red = T.body === 'mars', bare = T.body !== 'earth' && !red;
        const deep = 1 - (mood.dark || 0) * .66, day = Math.min(1, Math.max(0, up * 3 + .35)), low = 1 - Math.min(1, Math.max(0, up * 1.8)), sun = smooth(-.05, .14, up), moon = smooth(-.05, -.22, up) * deep, wet = 1 - now.rain * .74 - now.snowing * .45; now.day = day; now.night = Math.max(1 - day, now.rain * .62);
        if (sunAt !== a) { sunAt = a; if (up > -.05) U.uSun.value.set(Math.cos(a) * .8, Math.max(up, .14) * .9, .45).normalize(); else U.uSun.value.set(-.4, .7, .4).normalize(); }
        U.uSunColor.value.set(1.75 * sun * day * wet + .13 * moon, (1.5 - low * .5 - (red ? .12 : 0)) * sun * day * wet + .18 * moon, (1.18 - low * .72 - (red ? .2 : 0)) * sun * day * wet + .32 * moon);
        const sky = bare ? .3 : .9; U.uSky.value.set((red ? .52 : .44 + now.rain * .03) * day * sky + .07 * (1 - day) * deep, (red ? .40 : .54) * day * sky + .10 * (1 - day) * deep, (red ? .34 : .74) * day * sky + .20 * (1 - day) * deep); U.uGroundLight.value.set(.30 * day * sky + .035 * (1 - day) * deep, .25 * day * sky + .045 * (1 - day) * deep, .23 * day * sky + .09 * (1 - day) * deep);
        U.uNight.value = now.night; U.uSnow.value = now.snow; U.uWet.value = now.rain; U.uWind.value = now.still ? .1 : now.wind; U.uFog.value.set(.010 + .012 * day, .015 + .017 * day, .024 + .016 * day); const drift = now.time * .013; U.uCloud.value.set(-drift, -drift * .6, T.body === 'earth' && day > .3 ? (.30 + W.cloud * .3) * (1 - now.rain) * (1 - now.snowing) * day : 0);
        const I = px.ink; I.uRain.value = now.rain < .04 ? 0 : now.rain * (now.still ? .5 : 1); I.uSnowing.value = now.snowing < .04 ? 0 : now.snowing; I.uRush.value = now.still ? .12 : 1; I.uGrade.value.set(1 + low * day * .10, 1, 1 - low * day * .12, .62 + .38 * (1 - day)); I.uInk.value = 1; mood.after?.(); /* a scene (scenes.js) */
    }
    // The lamps nearest to where we look; the last ones fade, so that none goes on or off at once. list: [x, y, z, reach, kind, seed, …] with n lamps in it. Kinds: 0 lamp, 1 fire, 2 cool, 3 pink.
    function lamps(list, n, x, z) {
        const most = px.quality > 1 ? 32 : px.quality ? 16 : 9; let m = 0;
        for (let i = 0; i < n; i++) { const q = i * 6, kind = list[q + 4]; if (kind !== 1 && now.night < .08) continue; const dx = list[q] - x, dz = list[q + 2] - z, d = Math.sqrt(dx * dx + dz * dz) - list[q + 3] * .4; if (m > most && d >= pickAt[m - 1]) continue; let k = m <= most ? m++ : m - 1; for (; k > 0 && pickAt[k - 1] > d; k--) { pickAt[k] = pickAt[k - 1]; pickIs[k] = pickIs[k - 1]; } pickAt[k] = d; pickIs[k] = q; }
        const shown = Math.min(m, most), edge = m > most ? pickAt[m - 1] : 1e9, t = now.time; U.uLampCount.value = shown;
        for (let i = 0; i < shown; i++) {
            const q = pickIs[i], kind = list[q + 4], seed = list[q + 5], c = C1[kind], fire = kind === 1; let k = Math.min(1, (edge - pickAt[i]) / 3) * (fire ? .18 + now.night * .85 : now.night * 1.03); if (fire) { k *= 1 + now.flare * .7; if (!now.still) k *= 1 + .05 * Math.sin(t * 5 + seed * 40) + .04 * Math.sin(t * 8.3 + seed * 70); }
            U.uLamps.value[i].set(list[q], list[q + 1], list[q + 2], list[q + 3]); U.uLampColor.value[i].set(c[0] * k, c[1] * k, c[2] * k);
        }
    }
    return { now, force, mood, step, lamps, reset() { fresh = true; } };
}
