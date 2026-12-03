// Where the edge is (and isn't): setup × session, R spread, emotions, exits, stop discipline, day/time,
// plus the weekly keep / stop / focus plan. All from the trades passed in (already Evals or Funded).
import { real, outcome } from './stats.js';
import { addDays, today, parseYmd } from './dates.js';
import { exitHowLabel } from './tradeFields.js';

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const cellOf = (ts, be) => {
  const w = ts.filter((t) => outcome(t, be) === 'win').length, l = ts.filter((t) => outcome(t, be) === 'loss').length;
  return { n: ts.length, pnl: ts.reduce((s, t) => s + (t.pnl || 0), 0), wr: w + l ? (w / (w + l)) * 100 : null };
};
const money0 = (v) => `${v < 0 ? '-' : '+'}$${Math.abs(Math.round(v)).toLocaleString('en-US')}`;

/** rows × cols grid of { n, pnl, wr } */
function grid(trades, rowKeys, colKeys, rowOf, colOf, be) {
  const rows = rowKeys.filter((r) => trades.some((t) => [].concat(rowOf(t)).includes(r)));
  const cols = colKeys.filter((c) => trades.some((t) => colOf(t) === c));
  return { rows, cols, cell: (r, c) => cellOf(trades.filter((t) => [].concat(rowOf(t)).includes(r) && colOf(t) === c), be) };
}

export function edgeReport(all, be = 0) {
  const ts = real(all);
  const sessions = [...new Set(ts.map((t) => t.session).filter(Boolean))];
  const books = [...new Set(ts.map((t) => t.playbook).filter(Boolean))];
  const emos = (t) => [...(t.emotionsPos || []), ...(t.emotionsNeg || [])];
  const allEmos = [...new Set(ts.flatMap(emos))];

  const setupSession = grid(ts, books, sessions, (t) => t.playbook, (t) => t.session, be);
  const emotionSession = grid(ts, allEmos, sessions, emos, (t) => t.session, be);

  const rs = ts.map((t) => t.realizedRR).filter(Number.isFinite);
  const B = [['≤ -2R', (r) => r <= -2], ['-2 to -1R', (r) => r > -2 && r <= -1], ['-1 to 0R', (r) => r > -1 && r < 0], ['0 to 1R', (r) => r >= 0 && r < 1], ['1 to 2R', (r) => r >= 1 && r < 2], ['2 to 3R', (r) => r >= 2 && r < 3], ['3R+', (r) => r >= 3]];
  const rSpread = B.map(([label, f]) => ({ label, n: rs.filter(f).length, neg: label.startsWith('-') || label.startsWith('≤') }));

  const emotions = allEmos.map((e) => ({ e, pos: ts.some((t) => (t.emotionsPos || []).includes(e)), ...cellOf(ts.filter((t) => emos(t).includes(e)), be) }))
    .map((x) => ({ ...x, avg: x.n ? x.pnl / x.n : 0 })).sort((a, b) => b.pnl - a.pnl);

  const withExit = ts.filter((t) => t.exitHow);
  const exits = ['tp', 'sl', 'manual', 'be'].map((k) => ({ k, label: exitHowLabel(k), ...cellOf(withExit.filter((t) => t.exitHow === k), be) }));
  const cap = ts.filter((t) => outcome(t, be) === 'win' && t.plannedRR > 0 && Number.isFinite(t.realizedRR)).map((t) => Math.min(1.5, t.realizedRR / t.plannedRR));
  const tpCapture = cap.length ? (cap.reduce((s, v) => s + v, 0) / cap.length) * 100 : null;

  const moved = ts.filter((t) => t.slMoved);
  const wider = moved.filter((t) => t.slMoved === 'wider');
  const sl = {
    tracked: moved.length,
    kept: moved.filter((t) => t.slMoved === 'no').length,
    tighter: moved.filter((t) => t.slMoved === 'tighter').length,
    wider: wider.length,
    widerPnl: wider.reduce((s, t) => s + (t.pnl || 0), 0),
    widerLossCost: wider.filter((t) => t.pnl < 0).reduce((s, t) => s + t.pnl, 0),
    score: moved.length ? ((moved.length - wider.length) / moved.length) * 100 : null,
    slHitRate: withExit.length ? (withExit.filter((t) => t.exitHow === 'sl').length / withExit.length) * 100 : null,
  };

  const hours = [...new Set(ts.map((t) => parseInt(String(t.entryTime || '').slice(0, 2), 10)).filter(Number.isFinite))].sort((a, b) => a - b);
  const dayHour = grid(ts, [1, 2, 3, 4, 5, 6, 0], hours, (t) => parseYmd(t.date).getDay(), (t) => parseInt(String(t.entryTime || '').slice(0, 2), 10), be);
  dayHour.rowLabel = (d) => WD[d];

  return { count: ts.length, setupSession, emotionSession, rSpread, emotions, exits, tpCapture, sl, dayHour, hasExit: withExit.length > 0 };
}

/** Next week: keep (what's working), stop (what's costing you), focus (one habit) — from the last 14 days, or 30 if quiet */
export function weekPlan(all, be = 0, now = today()) {
  let ts = real(all).filter((t) => t.date > addDays(now, -14));
  if (ts.length < 6) ts = real(all).filter((t) => t.date > addDays(now, -30));
  if (ts.length < 4) return null;
  const by = (keyFn) => {
    const m = new Map();
    for (const t of ts) for (const k of [].concat(keyFn(t) || [])) { if (!k) continue; const a = m.get(k) || []; a.push(t); m.set(k, a); }
    return [...m.entries()].map(([k, a]) => ({ k, ...cellOf(a, be) })).filter((x) => x.n >= 2);
  };
  const sessions = by((t) => t.session), books = by((t) => t.playbook), negs = by((t) => t.emotionsNeg), grades = by((t) => t.grade);
  const pool = [...sessions.map((x) => ({ ...x, what: `${x.k} session` })), ...books.map((x) => ({ ...x, what: `${x.k} setups` })), ...grades.filter((g) => /^A/.test(g.k)).map((x) => ({ ...x, what: `${x.k}-grade trades` }))];
  const best = pool.filter((x) => x.pnl > 0).sort((a, b) => b.pnl - a.pnl)[0];
  const worst = [...negs.map((x) => ({ ...x, what: `trading while ${x.k.toLowerCase()}` })), ...pool].filter((x) => x.pnl < 0).sort((a, b) => a.pnl - b.pnl)[0];

  const keep = best ? `Keep the ${best.what}: ${best.n} trades, ${money0(best.pnl)}${best.wr != null ? `, ${best.wr.toFixed(0)}% wins` : ''}.` : 'Keep logging every trade with its setup and session so a pattern shows.';
  const stop = worst ? `Stop ${worst.what.startsWith('trading') ? worst.what : `the ${worst.what}`}: ${worst.n} trades cost ${money0(worst.pnl)}.` : 'Nothing is clearly costing you right now. Protect that.';

  const wider = ts.filter((t) => t.slMoved === 'wider');
  const manualWins = ts.filter((t) => t.exitHow === 'manual' && t.pnl > 0 && t.plannedRR > 0 && Number.isFinite(t.realizedRR));
  const capture = manualWins.length ? manualWins.reduce((s, t) => s + t.realizedRR / t.plannedRR, 0) / manualWins.length : null;
  const offPlan = ts.filter((t) => t.followedPlan === false);
  let focus;
  if (wider.length) focus = `Leave your stop where you set it. Moving it further happened ${wider.length}× and made ${money0(wider.reduce((s, t) => s + (t.pnl || 0), 0))}.`;
  else if (capture != null && capture < 0.7 && manualWins.length >= 2) focus = `Let winners reach the target. Manual exits caught only ${(capture * 100).toFixed(0)}% of the planned R.`;
  else if (offPlan.length >= 2) focus = `Only take trades that are in your plan. Off-plan trades: ${offPlan.length}, ${money0(offPlan.reduce((s, t) => s + (t.pnl || 0), 0))}.`;
  else {
    const days = new Map(); for (const t of ts) days.set(t.date, (days.get(t.date) || []).concat(t));
    const after = [...days.values()].map((d) => [...d].sort((x, y) => String(x.entryTime || '').localeCompare(String(y.entryTime || '')))).flatMap((d) => d.slice(1).filter((_, i) => d[i].pnl < 0));
    focus = after.length >= 2 ? `After a loss, step away. Trades taken after a losing trade the same day made ${money0(after.reduce((s, t) => s + (t.pnl || 0), 0))}.` : 'Same plan, same size. Consistency is the edge this week.';
  }
  return { keep, stop, focus, trades: ts.length };
}
