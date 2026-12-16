// Outlook for the next week and month, from your own recent trading days.
// Bootstrap: each future weekday is a trading day as often as in the history window, and a trading
// day's P/N is drawn from your real days. Fixed seed, so the numbers don't jump on every render.

import { addDays, today, parseYmd } from './dates.js';

export const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const q = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))))];
const weekdaysUntil = (from, to) => { let n = 0; for (let d = from; d < to; d = addDays(d, 1)) { const w = parseYmd(d).getDay(); if (w && w < 6) n++; } return n; };

/**
 * trades: real trades (any account). Options:
 *  weeks – history window (default 12)
 *  buffer – $ of drawdown left: chance the running P/N falls that far within a month
 *  need – $ profit still needed for a payout, by `byDate` (YYYY-MM-DD): chance of getting there in time
 * Returns null when there are fewer than 8 trading days to learn from.
 */
export function outlook(trades, { weeks = 12, sims = 3000, buffer = null, need = null, byDate = null, now = today() } = {}) {
  const from = addDays(now, -weeks * 7);
  const days = new Map();
  for (const t of trades) if (!t.noTrade && t.date > from && t.date <= now) days.set(t.date, (days.get(t.date) || 0) + (t.pnl || 0));
  const pnls = [...days.values()];
  if (pnls.length < 8) return null;
  const firstDay = [...days.keys()].sort()[0];
  const span = Math.max(5, weekdaysUntil(firstDay, addDays(now, 1)));
  const rate = Math.min(1, pnls.length / span); // share of weekdays you trade
  const rnd = mulberry(pnls.length * 7919 + Math.round(pnls.reduce((s, v) => s + v, 0)));
  const toPay = need != null && byDate ? Math.max(1, weekdaysUntil(now, byDate)) : null;

  const wk = [], mo = []; let breach = 0, paid = 0;
  for (let s = 0; s < sims; s++) {
    let run = 0, low = 0, hit = false;
    for (let d = 1; d <= 21; d++) {
      if (rnd() < rate) run += pnls[Math.floor(rnd() * pnls.length)];
      low = Math.min(low, run);
      if (d === 5) wk.push(run);
      if (toPay && d <= toPay && run >= need) hit = true;
    }
    mo.push(run);
    if (buffer != null && low <= -buffer) breach++;
    if (hit) paid++;
  }
  wk.sort((a, b) => a - b); mo.sort((a, b) => a - b);
  const sum = (a) => ({ low: q(a, 0.1), mid: q(a, 0.5), high: q(a, 0.9), up: a.filter((v) => v > 0).length / a.length });
  const mean = pnls.reduce((s, v) => s + v, 0) / pnls.length;
  return {
    days: pnls.length, rate, perDay: mean, tradeDaysWeek: rate * 5,
    week: sum(wk), month: sum(mo),
    breach: buffer != null ? breach / sims : null,
    payout: toPay ? paid / sims : null,
  };
}
