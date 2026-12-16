import { summary, outcome } from './stats.js';
import { mulberry } from './forecast.js';

export function orderedTrades(rows, asOf) {
  return rows
    .filter(
      (t) =>
        !t.noTrade && t.contract?.status !== 'planned' && Number.isFinite(t.pnl) && (!asOf || t.date <= asOf),
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (a.entryTime || '').localeCompare(b.entryTime || '') ||
        (a.createdAt || '').localeCompare(b.createdAt || ''),
    );
}
export function progressStats(rows, be = 0, window = 20) {
  const s = summary(rows, be);
  let peak = 0,
    total = 0,
    wins = 0,
    losses = 0,
    worst = 0,
    followed = 0,
    reviewed = 0;
  const series = rows.map((t, i) => {
    const adjust = (trade, n) => {
      const result = outcome(trade, be);
      if (result === 'win') wins += n;
      if (result === 'loss') losses += n;
    };
    adjust(t, 1);
    if (i >= window) adjust(rows[i - window], -1);
    if (typeof t.followedPlan === 'boolean') {
      reviewed++;
      if (t.followedPlan) followed++;
    }
    total += Math.round(t.pnl * 100);
    peak = Math.max(peak, total);
    worst = Math.min(worst, total - peak);
    return {
      date: t.date,
      index: i + 1,
      net: total / 100,
      drawdown: (total - peak) / 100,
      rate: wins + losses ? (100 * wins) / (wins + losses) : null,
      decided: wins + losses,
    };
  });
  return {
    ...s,
    total: total / 100,
    series,
    planRate: reviewed ? (100 * followed) / reviewed : null,
    reviewed,
    worstDrawdown: worst / 100,
  };
}

// Two stages: sample the win/loss/flat outcome, then a historical payoff of that class.
// Retain actual near-zero outcomes, including commissions. Use cents for all additions.
export function scenarios(rows, { be = 0, horizon = 30, base = 0, goal = null, runs = 1500 } = {}) {
  const groups = { win: [], loss: [], be: [] };
  for (const row of rows) groups[outcome(row, be)].push(Math.round(row.pnl * 100));
  const { win, loss } = groups;
  if (rows.length < 10 || !win.length || !loss.length) return null;
  const rnd = mulberry(7993);
  const draw = () => {
    const x = rnd() * rows.length;
    const bucket = x < win.length ? win : x < win.length + loss.length ? loss : groups.be;
    return bucket[Math.floor(rnd() * bucket.length)];
  };
  const start = Math.round(base * 100);
  const totals = new Float64Array(runs).fill(start),
    peaks = totals.slice(),
    drawdowns = new Float64Array(runs);
  const expected = rows.reduce((s, t) => s + Math.round(t.pnl * 100), 0) / rows.length;
  const path = [{ step: 0, low: base, median: base, high: base, pace: base }];
  const pct = (a, q) => a[Math.floor((runs - 1) * q)] / 100;
  for (let step = 1; step <= horizon; step++) {
    for (let i = 0; i < runs; i++) {
      totals[i] += draw();
      peaks[i] = Math.max(peaks[i], totals[i]);
      drawdowns[i] = Math.min(drawdowns[i], totals[i] - peaks[i]);
    }
    const sorted = totals.slice().sort();
    path.push({
      step,
      low: pct(sorted, 0.1),
      median: pct(sorted, 0.5),
      high: pct(sorted, 0.9),
      pace: Math.round(start + expected * step) / 100,
    });
  }
  const share = (predicate) => (100 * totals.filter(predicate).length) / runs;
  return {
    path,
    end: path.at(-1),
    runs,
    lossRate: share((t) => t < start),
    goalRate: goal == null ? null : share((t) => t >= Math.round(goal * 100)),
    adverseDrawdown: pct(drawdowns.sort(), 0.1),
    best: (start + horizon * win.reduce((a, b) => Math.max(a, b))) / 100,
    worst: (start + horizon * loss.reduce((a, b) => Math.min(a, b))) / 100,
  };
}
