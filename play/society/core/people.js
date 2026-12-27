// Who somebody is: name, inherited features, hair, clothes, marks. Plain data without page or canvas, so that
// rules may use it. How it is drawn: faces.js.

// Names are invented: short, of no living culture, no real ruler and no god.
const F = `Tavith Sennit Merithe Ishelu Nubrit Halune Sabbet Teshil Wenra Beshet Itave Neshra Orsit Sheruna Tamrit Hennuta Ibbeth
Saphri Dunet Merule Tissra Yarbeth Nofrine Hesuna Betrun Selkhi Unathe Tehuva Shabrit Mirsel Keshune Isuthe Tabrith Hebnit Ruyeth
Peshen Semrith Itune Kemshe Bakrit Oriseth Tashwen Huneth Meskrit Zayule Luneth Theshra Addune Irteth Hathule Djennu Shepra Kawith
Yusrit Ebbane Tiarith Sobrine Resheth Behnit Weshule Inethe Hadrune Meklet Lebnit Kesset Abreth Hensa Itharu Lusheth Miratu Nuyeth
Rethune Sabeth Tumirit Uneshe Wadjune Yeshet Zerit Heruna Kheruth Lamrit Mesune Naketh Rimeth Sithra Tjenna Umreth Webbet Daneth
Feshet Hemmit Isketh Kiburet Menneth Nilute Renneth Tarreth Ushet Wabrit Zanneth Ateyu Nebuya Tamiyet Keruya Lesuya Hanebi Irsebi
Nofeya Shemuya Tekebi Unibet`.split(/\s+/);
const M = `Harwen Osren Neshu Karuf Dedrun Ptamo Sennuk Rensu Wekhem Mebru Unnar Yarum Padik Nakhu Ruddek Sabuk Tjeru Imhur Hekan
Bakennu Djadik Olun Setkar Henku Gerruk Irsuk Wennik Debru Huyam Sarruk Reshun Minmok Ankheb Kawren Ofrun Rahuk Penthor Isudek
Senbar Akhrem Dagru Harkoth Yannub Mesuk Kerrem Ubren Nemrek Pawen Shurrem Qebrun Rekhem Wadjen Lamrun Ebirru Nehsun Karrob Tesken
Marruk Oputh Zosren Addur Tamruk Khemur Ipuwen Ruyuk Menkor Semnur Tovrek Werhen Atherun Behrek Ettur Habbur Inkor Jedruk Luhmek
Mahren Nofruk Orrem Pekhun Qennor Rushek Tunnek Uhmar Wosrek Zennub Abbun Demhur Esnur Gammuk Nabbur Otheru Raskem Sothrun Ushken
Abinu Ipaku Kemaro Nesharo Otamu Pihuro Senaku Tebaro Unari Wekhari Yanubo Bakaro Dedaru Imaru Karubo Menakko Nuharo Hamiro`.split(/\s+/);
export const NAMES = { f: F, m: M };

// person(rand, { sex, age, role, not }) → { name, seed, sex, age, role }.  rand: a function that gives 0 to 1, in rules
// `() => roll(s)`.  not: names already taken.  Three numbers are drawn, always, so that a story stays the same story.
const AGES = { child: [5, 13], ruler: [22, 60], stranger: [18, 60], military: [20, 52], belief: [28, 74], economy: [26, 66], people: [24, 70] };
export function person(rand, { sex, age, role = 'worker', not = [] } = {}) {
  const a = rand(), b = rand(), c = rand();
  sex ??= a < .5 ? 'f' : 'm';
  const [lo, hi] = AGES[KIND[role]] || [17, 66], list = NAMES[sex];
  let i = Math.floor(b * list.length);
  for (let n = 0; n < list.length && not.includes(list[i]); n++) i = (i + 1) % list.length;
  return { name: list[i], seed: 1 + Math.floor(c * 2147483646), sex, age: age ?? Math.round(lo + (hi - lo) * ((a * 2) % 1)), role };
}

// ---------- features ----------
export const trait = (seed, key) => {                       // 0 to 1, always the same for this seed and key
  let h = 2166136261;
  for (const c of `${seed}|${key}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
};
const GENES = `long wide jaw square chin chinOut bone cheek brow ridge thick arch join eye apart tilt deep lid iris nose noseW bridge hook tip
mouth lipU lipL lipY ear earOut tone red neck curl grey bald line temple asym`.split(/\s+/);
export function genes(seed, like) {
  const kin = (like || []).filter(p => p != null).map(p => typeof p === 'object' ? genes(p.seed, p.like) : genes(p)), g = {};
  for (const k of GENES) {
    let v = trait(seed, k);
    if (kin.length) {
      const a = kin[0][k], b = (kin[1] || kin[0])[k], r = trait(seed, k + '<'), mid = (a + b) / 2;
      v = k === 'tone' || k === 'red' ? mid + (v - .5) * .22 : (r < .42 ? a : r < .84 ? b : mid) + (v - .5) * .2;
    }
    g[k] = Math.min(1, Math.max(0, v));
  }
  return g;
}

// ---------- what somebody wears ----------
const KIND = {
  guard: 'military', soldier: 'military', captain: 'military', priest: 'belief', priestess: 'belief', healer: 'people', midwife: 'people',
  scribe: 'economy', trader: 'economy', steward: 'economy', heir: 'ruler', girl: 'child', boy: 'child', guest: 'stranger',
  ruler: 'ruler', economy: 'economy', military: 'military', people: 'people', belief: 'belief', child: 'child', stranger: 'stranger',
};                                                          // everybody else works with their hands
const pick = (r, list) => list[Math.min(list.length - 1, Math.floor(r * list.length))];
// hair: shaved crop curls round bob long braids bun locks waves lock tufts   over: none gold hood leather healer cloth wrap turban band reed
export function looks({ seed, sex = 'f', age = 30, role, like }) {
  const g = genes(seed, like), r = k => trait(seed, k), f = sex === 'f', job = KIND[role] || 'worker', kind = age < 14 && job !== 'ruler' ? 'child' : job;
  const L = { kind, hair: '', over: 'none', beard: 'none', wear: '', neck: 'none', dye: Math.floor(r('dye') * 5), marks: {}, ears: r('ears') };
  const h = r('hair');
  if (age < 14) L.hair = age < 2 ? 'crop' : pick(h, f ? ['lock', 'tufts', 'curls', 'bob', 'lock', 'round'] : ['lock', 'crop', 'lock', 'curls', 'round']);
  else if (kind === 'belief') L.hair = f && h > .45 ? pick(r('hair2'), ['crop', 'long', 'bob']) : 'shaved';
  else if (kind === 'military') L.hair = f ? pick(h, ['crop', 'braids', 'bun', 'curls']) : pick(h, ['crop', 'crop', 'curls', 'shaved', 'braids']);
  else if (kind === 'ruler') L.hair = f ? pick(h, ['long', 'bob', 'braids', 'locks', 'bun', 'round']) : pick(h, ['bob', 'crop', 'locks', 'curls', 'shaved', 'braids']);
  else if (kind === 'economy') L.hair = f ? pick(h, ['bob', 'bun', 'long', 'braids', 'round']) : pick(h, ['bob', 'shaved', 'bob', 'crop', 'locks']);
  else if (kind === 'stranger') L.hair = f ? pick(h, ['waves', 'braids', 'locks', 'round']) : pick(h, ['waves', 'locks', 'curls', 'round', 'waves']);
  else L.hair = f ? pick(h, ['long', 'braids', 'bun', 'round', 'curls', 'bob', 'crop', 'locks']) : pick(h, ['crop', 'curls', 'round', 'shaved', 'crop', 'bob', 'locks', 'braids']);
  const o = r('over');
  if (kind === 'ruler') L.over = o < .62 || age < 14 ? 'gold' : 'hood';
  else if (kind === 'military') L.over = o < .8 ? 'leather' : 'cloth';
  else if (kind === 'people') L.over = 'healer';
  else if (kind === 'worker') L.over = o < (f ? .3 : .38) ? (f ? 'wrap' : 'cloth') : 'none';
  else if (kind === 'stranger') L.over = o < .36 ? 'turban' : o < .62 ? 'band' : 'none';
  else if (kind === 'economy') L.over = 'reed';
  // the beard comes with the years, and stays once it is there
  const b = r('beard');
  if (!f && age >= 19 && kind !== 'belief') {
    const want = kind === 'stranger' ? .86 : kind === 'economy' || kind === 'ruler' ? .42 : .46;
    if (b < want) L.beard = pick(b / want, ['chin', 'short', 'stubble', 'full', 'lip']);
    if (kind === 'stranger' && L.beard === 'stubble') L.beard = 'full';
  }
  L.wear = { ruler: 'collar', economy: 'sash', military: 'strap', belief: 'priest', people: 'robe', child: f ? 'dress' : 'bare', stranger: 'pattern' }[kind] || (f ? 'dress' : pick(r('wear'), ['bare', 'tunic', 'sash']));
  if (kind === 'military' && f) L.wear = 'strapF';
  L.neck = kind === 'ruler' ? 'broad' : kind === 'child' ? pick(r('neck'), ['bead', 'none', 'bead']) : kind === 'belief' ? 'amulet'
    : kind === 'military' ? pick(r('neck'), ['none', 'cord']) : pick(r('neck'), f ? ['beads', 'beads2', 'cord', 'none', 'small'] : ['none', 'cord', 'none', 'beads', 'small']);
  L.kohl = age < 4 ? 0 : kind === 'ruler' || kind === 'belief' ? 1 : f ? .45 + .55 * r('kohl') : r('kohl') < .5 ? .75 : .12;
  // what one remembers a face by; it comes at some age and never leaves
  const m = L.marks, got = (k, p, from, to) => r(k) < p && age >= from + r(k + '@') * (to - from);
  if (got('scar', kind === 'military' ? .75 : .13, 16, 30)) m.scar = pick(r('scar?'), ['brow', 'cheek', 'lip', 'long']);
  if (r('mole') < .24) m.mole = pick(r('mole?'), ['lip', 'cheek', 'eye', 'chin']);
  if (r('dots') < .1) m.dots = true;                         // small raised dots over the brow, an old custom upstream
  if (got('pale', .06, 48, 75)) m.pale = r('pale?') < .5 ? 1 : -1;       // one eye clouded by age
  if (r('gap') < .2) m.gap = true;
  L.reced = f ? 0 : Math.max(0, Math.min(1, (g.bald - .4) * 1.7 * (age - 24) / 32));
  L.grey = Math.max(0, Math.min(1, (age - 36 - g.grey * 16) / 24));
  L.earring = age > 9 && (kind === 'ruler' || kind === 'stranger' || f ? L.ears > .35 : L.ears > .82);
  return L;
}

// one short description in words: for a screen reader, and for those who play by text
const HAIR = { shaved: 'a shaved head', crop: 'cropped hair', curls: 'short curls', round: 'thick round hair', bob: 'a straight wig', long: 'long hair', braids: 'long braids', bun: 'hair tied up', locks: 'thick locks', waves: 'long wavy hair', lock: 'one side lock', tufts: 'two small tufts' };
export function describe(o) {
  const L = looks(o), f = o.sex !== 'm', a = o.age ?? 30, w = [];
  const who = a < 2 ? 'a baby' : a < 14 ? (f ? 'a girl' : 'a boy') : `${a < 25 ? 'a young' : a < 45 ? 'a' : a < 62 ? 'an ageing' : 'an old'} ${f ? 'woman' : 'man'}`;
  w.push(L.over === 'hood' ? 'a linen head cloth' : L.over === 'wrap' || L.over === 'cloth' || L.over === 'turban' ? 'a head cloth' : L.reced > .75 ? 'little hair left' : L.grey > .6 && L.hair !== 'bob' ? HAIR[L.hair].replace(/(hair|curls|braids|locks)/, 'grey $1') : HAIR[L.hair]);
  if (L.over === 'gold') w.push('a gold band'); if (L.over === 'healer') w.push("a healer's band"); if (L.over === 'reed') w.push('a reed behind the ear');
  if (L.marks.scar) w.push('a scar'); else if (L.marks.pale) w.push('one clouded eye'); else if (L.beard === 'full' || L.beard === 'short') w.push('a beard');
  return `${who} with ${w.slice(0, 3).join(w.length > 2 ? ', ' : ' and ')}`;
}
