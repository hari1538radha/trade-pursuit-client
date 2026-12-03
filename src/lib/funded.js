import { accountMetrics } from './firms.js';
import { addDays, parseYmd, today } from './dates.js';

/** ₹ for a $ amount, Indian grouping: ₹1,16,550 */
export const inr = (usd, rate, { sign = false } = {}) => {
  if (usd == null || !Number.isFinite(usd)) return '—';
  const v = Math.round(Math.abs(usd * rate)).toLocaleString('en-IN');
  return `${usd < 0 ? '-' : sign && usd > 0 ? '+' : ''}₹${v}`;
};
/** Short ₹ for tight spots: ₹1.2L, ₹45.3k */
export const inrShort = (usd, rate) => {
  if (usd == null || !Number.isFinite(usd)) return '—';
  const v = Math.abs(usd * rate);
  const s = v >= 1e7 ? `${(v / 1e7).toFixed(2)}Cr` : v >= 1e5 ? `${(v / 1e5).toFixed(1)}L` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : `${Math.round(v)}`;
  return `${usd < 0 ? '-' : ''}₹${s}`;
};

const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);

/** The % in a consistency rule such as "40%" or "Best day ≤ 35% of profit" (null when there is none) */
export const consistencyPct = (rule) => {
  const m = String(rule || '').match(/(\d+(?:\.\d+)?)\s*%/);
  return m ? +m[1] : null;
};

/**
 * Where a funded (master) account stands for its next payout.
 * Cycle = trades since the last payout (or since the first trade when there has been none).
 * Uses the account's payout terms: payoutEvery (days, default 14), minPayout ($), split (%, default 80).
 */
export function fundedStatus(a, allTrades, now = today()) {
  const m = accountMetrics(a, allTrades);
  const mine = allTrades.filter((t) => !t.noTrade && (t.accounts || []).includes(a.id)).sort((x, y) => x.date.localeCompare(y.date));
  const pays = [...(a.payouts || [])].sort((x, y) => x.date.localeCompare(y.date));
  const last = pays.at(-1) || null;
  const cycleTrades = last ? mine.filter((t) => t.date > last.date) : mine;
  const cycleProfit = cycleTrades.reduce((s, t) => s + (t.pnl || 0), 0);
  const days = new Map();
  for (const t of cycleTrades) days.set(t.date, (days.get(t.date) || 0) + (t.pnl || 0));
  const bestDay = days.size ? Math.max(...days.values()) : 0;

  const every = a.payoutEvery || 14;
  const split = a.split || 80;
  const minPayout = a.minPayout || 0;
  const anchor = last?.date || mine[0]?.date || a.purchasedAt || (a.createdAt || '').slice(0, 10) || now;
  const windowOpens = addDays(anchor, every);
  const daysLeft = Math.max(0, daysBetween(now, windowOpens));
  const cycleDay = Math.min(every, Math.max(0, daysBetween(anchor, now)));
  const expected = Math.max(0, cycleProfit) * (split / 100);

  const consPct = consistencyPct(a.rules?.consistency);
  const bestShare = cycleProfit > 0 && bestDay > 0 ? (bestDay / cycleProfit) * 100 : null;
  const consistencyOk = consPct == null ? null : bestShare == null ? true : bestShare <= consPct;

  const maxLoss = a.rules?.maxLoss || null;
  const todayPnl = mine.filter((t) => t.date === now).reduce((s, t) => s + (t.pnl || 0), 0);
  const dailyRoom = a.rules?.dailyLoss ? a.rules.dailyLoss + Math.min(0, todayPnl) : null;

  const checks = [
    { k: 'profit', label: 'In profit this cycle', ok: cycleProfit > 0 },
    { k: 'min', label: minPayout ? `Payout of at least $${minPayout.toLocaleString('en-US')}` : 'No minimum payout set', ok: minPayout ? expected >= minPayout : null },
    { k: 'cons', label: consPct != null ? `Best day ≤ ${consPct}% of profit` : 'No consistency rule set', ok: consistencyOk },
    { k: 'window', label: daysLeft ? `Payout window in ${daysLeft} day${daysLeft > 1 ? 's' : ''}` : 'Payout window open', ok: daysLeft === 0 ? true : null }, // waiting isn't a failure
  ];
  let state = 'ready', note = 'Ready to request a payout';
  if (m.breached) { state = 'breached'; note = 'Account breached'; }
  else if (cycleProfit <= 0) { state = 'building'; note = cycleTrades.length ? 'Not in profit this cycle yet' : 'No trades this cycle yet'; }
  else if (minPayout && expected < minPayout) { state = 'building'; note = `$${Math.ceil((minPayout - expected) / (split / 100)).toLocaleString('en-US')} more profit for the minimum`; }
  else if (consistencyOk === false) { state = 'warn'; note = `Best day is ${bestShare.toFixed(0)}% of profit (limit ${consPct}%)`; }
  else if (daysLeft > 0) { state = 'waiting'; note = `On track · window opens in ${daysLeft} day${daysLeft > 1 ? 's' : ''}`; }

  return {
    m, mine, pays, last, cycleTrades, cycleProfit, bestDay, bestShare, consPct, consistencyOk,
    every, split, minPayout, anchor, windowOpens, daysLeft, cycleDay, expected,
    maxLoss, buffer: m.buffer, bufferPct: maxLoss && m.buffer != null ? Math.max(0, Math.min(1, m.buffer / maxLoss)) : null,
    todayPnl, dailyRoom, checks, state, note,
    paidTotal: pays.reduce((s, p) => s + (p.amount || 0), 0),
  };
}
