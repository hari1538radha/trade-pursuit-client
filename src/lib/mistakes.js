// Mistakes, spotted the moment a trade is saved. Pure functions: one trade against the day it sits in.
import { guardOf } from './discipline.js';
import { addDays } from './dates.js';

const stamp = (t) => {
  if (t.exitTime && /^\d{2}:\d{2}/.test(t.exitTime)) return new Date(`${t.date}T${t.exitTime}:00`).getTime();
  if (t.entryTime && /^\d{2}:\d{2}/.test(t.entryTime)) return new Date(`${t.date}T${t.entryTime}:00`).getTime();
  return t.createdAt ? Date.parse(t.createdAt) : new Date(`${t.date}T12:00:00`).getTime();
};
const startOf = (t) => (t.entryTime && /^\d{2}:\d{2}/.test(t.entryTime) ? new Date(`${t.date}T${t.entryTime}:00`).getTime() : stamp(t));
const sizeOf = (t) => t.india?.qty ?? t.size ?? null;
const TILT = ['Revenge', 'Fomo', 'Greedy', 'Frustrated', 'Overconfident', 'Impatient'];

/**
 * What went wrong on this trade: [{ code, text, level: 'high' | 'mid' }]
 * `day` = the other trades from the same market and mode (any order).
 */
export function tradeMistakes(t, day, settings) {
  if (!t || t.noTrade) return [];
  const out = [];
  const add = (code, text, level = 'mid') => out.push({ code, text, level });
  const g = guardOf(settings);
  const inr = t.market === 'IN';
  const cur = (n) => (inr ? `₹${Math.round(Math.abs(n)).toLocaleString('en-IN')}` : `$${Math.round(Math.abs(n)).toLocaleString('en-US')}`);
  const before = day.filter((x) => x.id !== t.id && !x.noTrade && x.date === t.date && stamp(x) <= startOf(t)).sort((a, b) => stamp(a) - stamp(b));
  const prev = before.at(-1);

  if (t.ruleBreak) add('guard', `Traded while the guard was locked: “${t.ruleBreak}”`, 'high');
  if (prev && (prev.pnl || 0) < 0 && startOf(t) - stamp(prev) <= 15 * 60000) add('revenge', `Re-entered ${Math.max(1, Math.round((startOf(t) - stamp(prev)) / 60000))} min after a loss`, 'high');
  if (prev && (prev.pnl || 0) < 0 && sizeOf(prev) && sizeOf(t) && sizeOf(t) > sizeOf(prev) * 1.25) add('upsize', 'Sized up right after a loss', 'high');
  const dayBefore = before.reduce((a, x) => a + (x.pnl || 0), 0);
  const limit = inr ? g.inLossLimit : g.dailyLossLimit;
  if (g.enabled && limit > 0 && dayBefore <= -limit) add('limit', `Traded after hitting the daily loss limit (${cur(limit)})`, 'high');
  const maxN = inr ? g.inMaxTrades : g.maxTradesPerDay;
  if (g.enabled && maxN > 0 && before.length >= maxN) add('overtrade', `Trade ${before.length + 1} of a ${maxN}-trade day`, 'high');
  if (t.stopLoss == null && !(t.india && t.india.segment === 'equity' && t.india.product === 'CNC')) add('nostop', 'No stop loss logged');
  if (t.slMoved === 'wider') add('widened', 'Moved the stop further away', 'high');
  if (t.followedPlan === false) add('offplan', 'Off-plan trade');
  const tilt = (t.emotionsNeg || []).filter((e) => TILT.includes(e));
  if (tilt.length) add('tilt', `Felt ${tilt.map((e) => (e === 'Fomo' ? 'FOMO' : e.toLowerCase())).join(', ')}`);
  if (t.plannedRR != null && t.plannedRR > 0 && t.plannedRR < 1) add('rr', `Planned only ${t.plannedRR}R`);
  if (t.realizedRR != null && t.realizedRR < -1.2) add('bigloss', `Lost ${Math.abs(t.realizedRR)}R, more than planned`, 'high');
  if ((t.pnl || 0) > 0 && t.exitHow === 'manual' && t.plannedRR && t.realizedRR != null && t.realizedRR < t.plannedRR * 0.5) add('cut', `Closed a winner early (${t.realizedRR}R of ${t.plannedRR}R planned)`);
  if (['C', 'F'].includes(t.grade)) add('grade', `Graded it ${t.grade}`);
  return out;
}

/** Every mistake in a set of trades, newest first: [{ ...mistake, trade, at }] */
export function mistakesIn(trades, settings) {
  const byKey = new Map();
  for (const t of trades) { const k = `${t.market || 'GLOBAL'}|${t.mode || 'live'}`; (byKey.get(k) || byKey.set(k, []).get(k)).push(t); }
  const out = [];
  for (const list of byKey.values()) for (const t of list) for (const m of tradeMistakes(t, list, settings)) out.push({ ...m, trade: t, at: stamp(t) });
  return out.sort((a, b) => b.at - a.at);
}

/** Today's and this week's mistakes, and what they cost */
export function mistakeFeed(trades, settings, today) {
  const week = trades.filter((t) => t.date > addDays(today, -7));
  const all = mistakesIn(week, settings);
  const todays = all.filter((m) => m.trade.date === today);
  const counts = new Map();
  for (const m of all) {
    const market = m.trade.market || 'GLOBAL';
    const key = market + '-' + m.code;
    const c = counts.get(key) || { key, market, code: m.code, text: m.text, n: 0, cost: 0, ids: new Set() };
    c.n++;
    if (!c.ids.has(m.trade.id)) {
      c.ids.add(m.trade.id);
      c.cost += m.trade.pnl || 0;
    }
    counts.set(key, c);
  }
  return { today: todays, week: [...counts.values()].sort((a, b) => b.n - a.n || a.cost - b.cost) };
}

export const MISTAKE_LABEL = {
  guard: 'Broke the guard', revenge: 'Revenge re-entry', upsize: 'Sized up after a loss', limit: 'Past the loss limit', overtrade: 'Over the trade cap',
  nostop: 'No stop loss', widened: 'Widened the stop', offplan: 'Off-plan', tilt: 'Emotional trade', rr: 'Low reward:risk', bigloss: 'Loss bigger than 1R',
  cut: 'Cut a winner early', grade: 'Low-grade trade',
};
