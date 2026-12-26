// Words for planets nobody has been to: names of countries, cities, rivers and fields, and flags. Six tongues, each with its own sounds, one for each part of a planet.
import { dice } from './planets-land.js';

const set = (first, vowel, mid, end, land, style) => ({ first: first.split(' '), vowel: vowel.split(' '), mid: mid.split(' '), end: end.split(' '), land: land.split(' '), style });
// The sounds words begin with, the vowels, what stands between them, how towns end and how countries end; `style` is how its houses look (places-plan.js).
export const TONGUES = [
    set('b br d dr f fr g gr h hal k l m n r s sk st sv t tr v', 'a a e e i o u', 'l ld lm n nd r rd rn rv s st v d g', 'berg by dal fjord gard havn holm mark mund stad sund vik ness feld', 'mark und ia land avia ora heim', 'north'),
    set('b c d f g gl l m n p pr r s t tr v val mar cor', 'a a e i o o u', 'l ll n nt r rr s st t v d c ndr', 'ada ano ara ella ena era etta ino ola ona oro ossa ura ento avo', 'ia ania ora ella era essa ona', 'south'),
    set('b d dr g gr k kr l m n r s t v vl z y', 'a a e i o o u', 'r l n v z sk sh d g m rk lt', 'gorod grad ino ov ovka insk any ava ets mir evo olsk', 'avia ova enia oria usk ava ovia', 'east'),
    set('d f gh h j kh k l m n q r s sh t z y', 'a a a i i u', 'b d f h l m n r s sh z hr rj dr', 'abad ah an ar at ayn een im ir is un ara iya ran', 'ar an ara ira esh iya am', 'arab'),
    set('h k l m n p r t v w f tal nam kal mar', 'a a e i i o u u', 'l m n k t v r h lu nga mb', 'ani aru ika ili oa ola ono ua uku ura eva alo ima', 'a oa ila ua ura ele ana', 'tropic'),
    set('ch d h j k l m n p q r s sh t ts w y z', 'a a e i i o u', 'n ng l sh m r k j ns nk', 'an ang ei en in ong u un ai ao ei uo ima ora ara', 'an en ai in ei ora ei ian', 'asia')
];
// Never a real country or land, and nothing that sounds rude: whole words, then sounds that no name may hold.
const REAL = 'albania algeria america andorra angola arabia argentina armenia aruba asia australia austria bahrain barbados belarus belgium belize benin bermuda bhutan bolivia bosnia botswana brazil britain brunei bulgaria burma burundi cambodia cameroon canada chad chile china colombia comoros congo croatia cuba cyprus czechia dahomey denmark djibouti dominica ecuador egypt england eritrea estonia eswatini ethiopia europa europe fiji finland france gabon gambia georgia germany ghana greece grenada guam guatemala guinea guyana haiti hawaii holland honduras hungary iceland india indonesia iran iraq ireland israel italy jamaica japan jordan kashmir kazakhstan kenya kiribati korea kosovo kuwait laos latvia lebanon lesotho liberia libya lithuania luxembourg macedonia madagascar malawi malaya malaysia maldives mali malta manchuria mauritania mauritius mexico moldova moldavia monaco mongolia montenegro morocco moravia mozambique myanmar namibia nauru nepal netherlands nicaragua niger nigeria norway oman pakistan palau palestine panama papua paraguay persia peru philippines poland portugal prussia qatar romania russia rwanda samoa saxony scotland senegal serbia siam sicily silesia singapore slovakia slovenia somalia spain sudan suriname swaziland sweden switzerland syria taiwan tanzania thailand tibet timor togo tonga transylvania tunisia turkey tuvalu uganda ukraine uruguay uzbekistan vanuatu venezuela vietnam wales yemen yugoslavia zaire zambia zimbabwe moldova bavaria galicia bohemia tasmania victoria sahara siberia crimea dalmatia lapland jutland berlin bergen moscow volgograd leningrad novgorod belgrade madrid barcelona lisbon milano milan roma verona ravenna cordoba granada havana manila tehran isfahan baghdad basra damascus aleppo mumbai delhi islamabad karachi lahore kabul hanoi saigon tokyo osaka kyoto shanghai beijing nanjing wuhan seoul busan jakarta bandung honolulu stockholm oslo malmo petrograd minsk pinsk omsk tomsk tula kazan samara henan hunan hainan yunnan sichuan gansu assam punjab sindh bengal malabar java borneo sumatra timor luzon mindanao kerala natal katanga darfur hejaz nejd anatolia thrace epirus corsica sardinia lombardia toscana umbria liguria calabria navarra aragon asturia catalonia valencia normandy savoy alsace moldava galatia judea samaria media parthia bactria scythia sarmatia'.split(' ');
const RUDE = 'nig fag kik spi coo goo dyk ret fuk fuc cun dik dic coc kok pis tit ass ars cum kum pus naz rap kil die hel slu who hom jap gay poo pee wan bum anu neg fart crap dag twa hit gas aid hiv sex sec kaf cli vag pim jew gyp slav sod suk suc jih isi god dead damn nud war'.split(' ');
const ok = w => { const s = w.toLowerCase(); return s.length > 3 && !REAL.includes(s) && !REAL.some(r => r.length > 4 && s.startsWith(r)) && !/(.)\1\1|[^aeiouy]{4}|[aeiou]{3}|(..)\2|^(.)\3/.test(s) && !RUDE.some(r => s.includes(r)); };
const upper = s => s[0].toUpperCase() + s.slice(1), vowelEnd = s => /[aeiou]$/.test(s), join = (a, b) => { if (vowelEnd(a) && /^[aeiou]/.test(b)) a = a.slice(0, -1); if (a.at(-1) === b[0]) b = b.slice(1); return a + b; };

export function namer(seed) {
    const rnd = dice(seed), used = new Set(), codes = new Set(), near = w => w.toLowerCase().slice(0, 5);
    const word = (T, ends, parts) => { let w = ''; for (let k = 0; k < parts; k++) w = k ? join(w, rnd.of(T.mid)) + rnd.of(T.vowel) : rnd.of(T.first) + rnd.of(T.vowel); w = /^[aeiou]/.test(rnd.last = rnd.of(ends)) ? join(join(w, rnd.of(T.mid)), rnd.last) : join(w, rnd.last); return w; };
    const pick = (T, ends, short, most) => { for (let k = 0; ; k++) { const w = word(T, ends, rnd() < short ? 1 : 2); if (w.length > most + (k > 200 ? 3 : 0) || !ok(w) || used.has(near(w)) && k < 400 || used.has(w)) continue; used.add(near(w)); used.add(w); return upper(w); } };
    const names = {
        country(t) { return pick(TONGUES[t], TONGUES[t].land, .45, 9); }, city(t) { return pick(TONGUES[t], TONGUES[t].end, .72, 10); },
        // What its people and things are called.
        people(name) { const s = name; if (/ia$/.test(s) || /a$/.test(s)) return s + 'n'; if (/land$/.test(s)) return s + 'ic'; if (/(mark|heim|und)$/.test(s)) return s + 'er'; if (/[eo]$/.test(s)) return s.slice(0, -1) + 'an'; if (/(an|en|in)$/.test(s)) return s + 'ese'; if (/[iu]$/.test(s)) return s + 'an'; return s + 'i'; },
        // Codes from XAA to XXZ are set aside in ISO 3166 for private use, so no real country will ever have one.
        code(name) { const s = name.toUpperCase().replace(/[^A-Z]/g, ''); for (let a = 0; a < s.length; a++) for (let b = a + 1; b < s.length; b++) if (s[a] < 'Y') { const c = 'X' + s[a] + s[b]; if (!codes.has(c) && !/XX|XXX/.test(c)) { codes.add(c); return c; } } for (let i = 0; ; i++) { const c = 'X' + String.fromCharCode(65 + i % 23, 65 + floor26(i)); if (!codes.has(c)) { codes.add(c); return c; } } }
    };
    return names;
}
const floor26 = i => Math.floor(i / 23) % 26;

// ---- Flags: a field of two or three colours that differ clearly, and a sign on it, so that none is a plain tricolour that a real country may have.
const DYES = { red: '#c8102e', wine: '#7b1e3a', orange: '#e8762c', gold: '#f2b807', green: '#1f7a45', leaf: '#5fa845', teal: '#0f8a8a', sky: '#4aa3df', blue: '#1f4fa3', navy: '#16264d', violet: '#5b3a8c', white: '#ffffff', black: '#1b1b1f', sand: '#e6d3a3' }, LIGHT = new Set(['white', 'gold', 'sand', 'sky', 'leaf', 'orange']);
const TASTE = ['navy sky white gold red blue', 'red gold green white blue wine', 'red white navy gold teal black', 'green white black sand gold wine', 'teal orange sky gold leaf white violet', 'red gold violet white teal black'];
export function flagOf(rnd, tongue) {
    const taste = TASTE[tongue].split(' '), any = Object.keys(DYES), dye = not => { for (;;) { const c = rnd() < .8 ? rnd.of(taste) : rnd.of(any); if (not.every(o => o !== c && LIGHT.has(o) !== LIGHT.has(c))) return c; } }, A = dye([]), B = dye([A]); let C; do C = rnd.of(taste.concat(any)); while (C === A || C === B);
    const c = { a: DYES[A], b: DYES[B], c: DYES[C] }, box = (x, y, w, h, f) => `<path fill="${f}" d="M${x} ${y}h${w}v${h}h-${w}z"/>`, shape = (p, f) => `<path fill="${f}" d="M${p}z"/>`; let s = box(0, 0, 640, 480, c.a), at = [320, 240], on = A, r = 88;
    const star = (x, y, R, n, f, inner = .42) => { let d = ''; for (let k = 0; k < n * 2; k++) { const q = Math.PI * k / n, l = k & 1 ? R * inner : R; d += `${k ? 'L' : 'M'}${Math.round((x + l * Math.sin(q)) * 10) / 10} ${Math.round((y - l * Math.cos(q)) * 10) / 10}`; } return `<path fill="${f}" d="${d}z"/>`; };
    switch (rnd.int(0, 11)) {
        case 0: { const h = rnd.of([100, 120, 200, 240]); s += box(0, 480 - h, 640, h, c.b); at = [rnd.of([170, 320]), (480 - h) / 2]; r = 76; break; }
        case 1: s += box(0, 0, 213, 480, c.b) + box(213, 0, 24, 480, c.c); at = [438, 240]; break;
        case 2: s += box(0, 0, 640, 96, c.b) + box(0, 384, 640, 96, c.b); break;
        case 3: s += box(0, 190, 640, 100, c.b) + box(170, 0, 100, 480, c.b) + box(0, 217, 640, 46, c.c) + box(197, 0, 46, 480, c.c); at = [462, 95]; r = 58; break;
        case 4: s += shape('0 0L300 240L0 480', c.b); at = [112, 240]; on = B; r = 66; break;
        case 5: s += shape('0 480L640 0V130L173 480', c.b); at = [165, 140]; r = 80; break;
        case 6: s += shape('0 0H640L0 480', c.b); at = [190, 150]; on = B; r = 82; break;
        case 7: for (let k = 0; k < 4; k++) s += box(0, 60 + k * 120, 640, 60, c.b); s += box(0, 0, 300, 240, c.c); at = [150, 120]; on = C; r = 74; break;
        case 8: s += box(0, 0, 640, 480, c.b) + box(44, 44, 552, 392, c.a); break;
        case 9: s += box(150, 0, 340, 480, c.b); on = B; r = 100; break;
        case 10: s += '<path fill="none" stroke="' + c.b + '" stroke-width="54" d="M-20 360Q140 280 320 360T660 360"/><path fill="none" stroke="' + c.b + '" stroke-width="26" d="M-20 440Q140 360 320 440T660 440"/>'; at = [320, 160]; r = 86; break;
        default: s += box(0, 0, 320, 240, c.b) + box(320, 240, 320, 240, c.b); at = [320, 240]; s += `<circle cx="320" cy="240" r="128" fill="${c.c}"/>`; on = C; r = 82;
    }
    const [x, y] = at, f = c.b !== DYES[on] && LIGHT.has(B) !== LIGHT.has(on) ? c.b : c.a !== DYES[on] && LIGHT.has(A) !== LIGHT.has(on) ? c.a : LIGHT.has(on) ? DYES.navy : DYES.white, back = DYES[on];
    switch (rnd.int(0, 8)) {
        case 0: s += star(x, y, r, 5, f); break; case 1: s += star(x, y, r, rnd.int(8, 12), f, .62) + `<circle cx="${x}" cy="${y}" r="${r * .42}" fill="${back}"/>`; break;
        case 2: s += `<circle cx="${x}" cy="${y}" r="${r * .85}" fill="none" stroke="${f}" stroke-width="${r * .28}"/>`; break; case 3: s += shape(`${x} ${y - r}L${x + r * .72} ${y}L${x} ${y + r}L${x - r * .72} ${y}`, f); break;
        case 4: for (const [i, j] of [[-.6, .45], [.6, .45], [0, -.55]]) s += star(x + i * r, y + j * r, r * .48, 5, f); break; case 5: s += `<circle cx="${x}" cy="${y}" r="${r * .85}" fill="${f}"/>` + star(x, y, r * .62, 4, back, .34); break;
        case 6: s += shape(`${x - r} ${y + r * .7}L${x - r * .3} ${y - r * .75}L${x + r * .1} ${y}L${x + r * .35} ${y - r * .4}L${x + r} ${y + r * .7}`, f); break; case 7: s += star(x, y, r, 6, f, .3); break;
        default: s += `<path fill="${f}" d="M${x - r * .75} ${y + r * .1}A${r * .75} ${r * .75} 0 0 1 ${x + r * .75} ${y + r * .1}zM${x - r} ${y + r * .25}h${r * 2}v${r * .2}h-${r * 2}zM${x - r * .7} ${y + r * .6}h${r * 1.4}v${r * .2}h-${r * 1.4}z"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">${s}</svg>`;
}
