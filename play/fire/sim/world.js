// Stand-in until the world is written: enough answers for the first two ages to run.
import { questions } from './ask.js';
export const startWorld = () => ({ climate: 'mild', land: 'hills', river: true, coast: false });
const since = s => Math.max(0, s.t - (s.first.lookout ?? 1e9)); Object.assign(questions, { seen: s => Math.floor(since(s) / 80), met: s => +(since(s) > 170), routes: s => s.open.tradestones && s.first.tradestones ? (s.first.cartyard || s.first.market ? 2 : 1) : 0, bestTrust: s => Math.min(60, since(s) / 20), treaties: s => s.flags.envoys ? 2 : 0, provinces: s => s.flags.settle ? 3 : 1, safety: s => (s.first.watchtower ? 24 : 0) + (s.first.barracks ? 60 : 0) + (s.first.citywall ? 45 : 0), gets: () => 0 });
