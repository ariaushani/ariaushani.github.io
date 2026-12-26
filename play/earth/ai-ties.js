// How countries stand to each other on the first day, beyond what they share through a bloc. Both ways alike, and without saying who is right.
// Codes are ISO 3166. A country the world doesn't have is passed over.
import { BLOCS, RIVAL_BLOCS } from './data.js';

// Strained: an open dispute, or a long history of one.
const COLD = `RUS UKR -62, RUS POL -26, RUS EST -26, RUS LVA -26, RUS LTU -26, RUS FIN -20, RUS SWE -16, RUS NOR -14, RUS ROU -18, RUS GBR -24, RUS USA -24, RUS DEU -18, RUS FRA -18, RUS CZE -16, RUS DNK -14, RUS NLD -16, RUS CAN -16, RUS JPN -16, RUS GEO -30, RUS MDA -24, RUS AUS -10, RUS KOR -8,
BLR UKR -32, BLR POL -20, BLR LTU -18, CHN USA -20, CHN TWN -58, CHN JPN -18, CHN IND -22, CHN PHL -22, CHN VNM -12, CHN AUS -8, CHN KOR -6, CHN GBR -8, CHN CAN -10,
PRK KOR -62, PRK USA -44, PRK JPN -34, IND PAK -52, PAK AFG -18, IRN ISR -62, IRN USA -46, IRN SAU -22, IRN ARE -14, IRN BHR -18, IRN GBR -20, IRN IRQ -6, ISR SYR -34, ISR LBN -36, ISR IRQ -26, ISR YEM -40, ISR TUR -20, ISR PSE -45, ISR DZA -20, ISR LBY -18, ISR PAK -18, ISR MYS -14, ISR IDN -10,
SAU YEM -32, ARE YEM -20, TUR GRC -20, TUR CYP -26, TUR SYR -8, TUR ARM -24, ARM AZE -48, GEO ARM 2, AZE IRN -10, DZA MAR -34, EGY ETH -20, ETH ERI -34, ETH SOM -22, SDN SSD -20, SDN TCD -14, SDN ARE -14, SDN ETH -12, COD RWA -44, COD UGA -10, UGA RWA -10, BDI RWA -24, KEN SOM -10, LBY EGY -4,
SRB KOS -36, SRB HRV -14, SRB BIH -14, SRB ALB -16, VEN GUY -34, VEN USA -34, VEN COL -14, CUB USA -34, NIC USA -20, NIC CRI -10, COL NIC -10, BOL CHL -14, PER CHL -6, ARG GBR -14, HTI DOM -16, ECU MEX -8, GTM BLZ -10,
THA KHM -26, KOR JPN -6, MMR BGD -14, IND BGD -6, TJK KGZ -14, UZB KGZ -4, AFG TJK -14, AFG IRN -10, NER FRA -14, MLI FRA -16, BFA FRA -14, MLI DZA -14, NER BEN -10, BFA CIV -12, SYR USA -10, YEM USA -18, AFG USA -16, BLR USA -14, RUS AZE -6, ETH EGY 0`;
// Close: long friends, or treaties of their own.
const WARM = `USA GBR 20, USA CAN 12, USA AUS 14, USA JPN 22, USA KOR 22, USA ISR 26, USA PHL 18, USA TWN 20, USA MEX 8, USA SAU 12, USA EGY 8, USA COL 12, USA PAN 10, USA NZL 12, USA ARE 12, USA QAT 12, USA KWT 14, USA JOR 14, USA BHR 14, USA MAR 12, USA THA 10, USA SGP 14, USA IND 8, USA ARG 10, USA KEN 8, USA LBR 12, USA UKR 8, USA VNM 4,
GBR AUS 16, GBR NZL 14, GBR CAN 14, GBR UKR 16, GBR IRL 12, AUS NZL 26, AUS PNG 16, AUS FJI 12, AUS JPN 12, AUS IDN 4, AUS IND 8, FRA DEU 14, FRA GRC 12, FRA IND 10, FRA ARE 10, DEU AUT 14, POL UKR 14, POL LTU 14, EST LVA 14, LVA LTU 14, FIN SWE 18, SWE NOR 16, DNK NOR 16, DNK ISL 14, FIN EST 14, ESP PRT 14, ITA ALB 10, GRC CYP 26, ROU MDA 26, CZE SVK 18, UKR LTU 12, UKR EST 12, UKR LVA 12,
TUR AZE 34, TUR PAK 16, TUR QAT 18, TUR LBY 10, TUR SOM 14, CHN PAK 32, CHN RUS 22, CHN PRK 20, CHN KHM 20, CHN LAO 18, CHN MMR 10, CHN IRN 12, CHN SRB 12, CHN ETH 8, CHN ZWE 10, CHN KAZ 8, RUS BLR 34, RUS PRK 22, RUS IRN 16, RUS IND 14, RUS SRB 18, RUS SYR 4, RUS KAZ 12, RUS ARM 4, RUS VNM 12, RUS CUB 14, RUS VEN 16, RUS NIC 12, RUS DZA 14, RUS MLI 14, RUS CAF 16, RUS NER 10, RUS BFA 12, RUS MNG 8,
IND BTN 26, IND NPL 8, IND LKA 8, IND FRA 0, IND ISR 14, IND ARE 12, IND MDV 6, JPN IND 14, JPN PHL 12, JPN TWN 12, JPN VNM 8, KOR PHL 8, IRN IRQ 14, IRN SYR 4, IRN LBN 8, IRN YEM 6, IRN VEN 10, SAU EGY 16, SAU BHR 18, SAU PAK 22, SAU JOR 12, ARE EGY 14, KWT SAU 14, OMN IRN 8, JOR EGY 10, ISR ARE 10, ISR AZE 16, ISR BHR 6, ISR DEU 10, MAR SEN 10, MAR ARE 12, EGY SDN 14, EGY SOM 12,
BRA ARG 8, BRA PRT 14, BRA ZAF 8, CHL COL 6, CUB VEN 24, CUB NIC 14, VEN NIC 14, ESP MEX 8, ESP ARG 6, CRI PAN 10, URY PRY 6, MLI BFA 24, MLI NER 24, NER BFA 24, GHA NGA 4, NGA BEN 6, KEN UGA 10, KEN TZA 6, TZA MOZ 8, ZAF BWA 12, ZAF NAM 12, ZAF LSO 12, ZAF MOZ 10, ZAF ZWE 8, NAM BWA 12, RWA MOZ 10, SGP IDN 6, SGP MYS 8, MYS IDN 8, THA LAO 8, VNM LAO 20, PRT AGO 10, PRT MOZ 12, KAZ UZB 10, KAZ KGZ 10`;
// Alliances outside the blocs, military access, and countries under sanctions from the first day.
const ALLIES = 'USA JPN, USA KOR, USA PHL, USA AUS, AUS NZL, CHN PRK, RUS BLR, RUS PRK, TUR AZE, SAU PAK, MLI BFA, MLI NER, NER BFA, GRC CYP';
const CALM = 'CHN RUS, CHN PAK, CHN KAZ, IND BTN, EGY ISR, JOR ISR, BRA ARG, RUS KAZ, IND RUS, CHN LAO, CHN KHM, SAU EGY, FRA ARE';
const BARRED = 'USA RUS, GBR RUS, DEU RUS, FRA RUS, POL RUS, CAN RUS, JPN RUS, UKR RUS, RUS UKR, USA IRN, GBR IRN, USA PRK, KOR PRK, JPN PRK, USA CUB, USA VEN, USA BLR, IND PAK, PAK IND, ISR IRN, IRN ISR';

const pairs = (text, at) => text.split(',').map(s => s.trim().split(/\s+/)).filter(w => w[0] in at && w[1] in at).map(w => [at[w[0]], at[w[1]], +w[2] || 0]);
// Blocs come from the world under whatever spelling; ours are short capitals.
const SAME = { AFRICANUNION: 'AU', ARABLEAGUE: 'AL', LAS: 'AL', EUROPEANUNION: 'EU', GULF: 'GCC', EAEU: 'CIS', 'OPEC+': 'OPEC' };
export const blocOf = name => { const s = String(name).toUpperCase().replace(/[^A-Z0-9+]/g, ''), t = SAME[s] || s; return t in BLOCS ? t : null; };

// For every pair: the points they start with, and why. `calm` is the start without old quarrels: leagues count half, and nobody is anybody's ally yet.
export function ties(world, start) {
    const list = world.nations, n = list.length, at = {}, calm = start === 'calm', blocs = list.map(v => [...new Set((v.blocs || []).map(blocOf).filter(Boolean))]);
    list.forEach((v, i) => { at[v.code] = i; });
    const base = new Int8Array(n * n), old = new Int8Array(n * n), pacts = [], both = (a, b, kind) => { if (a !== b) pacts.push([a, b, kind]); };
    // Old quarrels first: a league doesn't make friends of those.
    if (!calm) for (const [a, b, by] of [...pairs(COLD, at), ...pairs(WARM, at)]) if (by) old[a * n + b] = old[b * n + a] = by;
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        let by = 0;
        for (const x of blocs[a]) {
            if (blocs[b].includes(x)) { by += BLOCS[x].by; for (const k of BLOCS[x].pacts) if (calm ? k === 'trade' : k === 'ally' || old[a * n + b] > -14) both(a, b, k); }
            if (!calm) for (const y of blocs[b]) by += blocs[a].includes(y) || blocs[b].includes(x) ? 0 : RIVAL_BLOCS[x < y ? `${x}-${y}` : `${y}-${x}`] || 0;
        }
        base[a * n + b] = base[b * n + a] = Math.max(-30, Math.min(42, calm ? by / 2 : by));
    }
    const barred = [];
    if (!calm) {
        for (const [a, b] of pairs(ALLIES, at)) both(a, b, 'ally');
        for (const [a, b] of pairs(CALM, at)) both(a, b, 'calm');
        barred.push(...pairs(BARRED, at));
    }
    // Which leagues two countries share, for the words.
    const shared = (a, b) => blocs[a].filter(x => blocs[b].includes(x)), rivals = (a, b) => blocs[a].some(x => blocs[b].some(y => RIVAL_BLOCS[x < y ? `${x}-${y}` : `${y}-${x}`]));
    return { base, old, pacts, barred, blocs, shared, rivals };
}
