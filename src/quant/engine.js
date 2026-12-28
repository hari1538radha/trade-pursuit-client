import { mulberry } from '../lib/forecast.js';
import { outcome } from '../lib/stats.js';
import { orderedTrades } from '../lib/progress.js';
import { rrFromPrices, exitHowLabel } from '../lib/tradeFields.js';
import { parseYmd, WEEKDAYS } from '../lib/dates.js';

const sum = (a) => a.reduce((s, x) => s + x, 0);
const average = (a) => (a.length ? sum(a) / a.length : null);
const cash = (a) => sum(a.map((t) => Math.round(t.pnl * 100))) / 100;
const sorted = (a) => a.slice().sort((x, y) => x - y);
const quantile = (a, q) => (a.length ? a[Math.max(0, Math.ceil(q * a.length) - 1)] : null);
const tags = (a) =>
  Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()) : [];
export const signals = (t) =>
  [...new Set([...tags(t.confluences), ...tags(t.confirmations), ...tags(t.bonus)])].sort();
export function wilson(w, n) {
  if (!n) return [null, null];
  const p = w / n,
    z = 1.959964,
    b = 1 + (z * z) / n,
    c = (p + (z * z) / (2 * n)) / b,
    d = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / b;
  return [100 * Math.max(0, c - d), 100 * Math.min(1, c + d)];
}
export function stats(a, be = 0) {
  const wins = a.filter((t) => t.pnl > be),
    losses = a.filter((t) => t.pnl < -be),
    d = wins.length + losses.length,
    net = cash(a);
  const win = wins.length ? cash(wins) / wins.length : null,
    loss = losses.length ? -cash(losses) / losses.length : null;
  return {
    count: a.length,
    net,
    avg: a.length ? net / a.length : null,
    rate: d ? (100 * wins.length) / d : null,
    w: wins.length,
    l: losses.length,
    d,
    win,
    loss,
    required: win && loss ? (100 * loss) / (win + loss) : null,
  };
}
function group(a, key) {
  const m = new Map();
  a.forEach((t, i) => {
    for (const k of new Set([].concat(key(t, i)))) {
      if (k == null || k === '') continue;
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(t);
    }
  });
  return [...m];
}
function clock(s) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)/.exec(s || '');
  return m ? 60 * Number(m[1]) + Number(m[2]) : null;
}
function enriched(rows, be) {
  let previous = null,
    rank = 0;
  return rows.map((t) => {
    const first = previous?.date !== t.date;
    const seq = first ? 'First entry' : 'After ' + outcome(previous, be);
    rank = first ? 1 : rank + 1;
    previous = t;
    const entry = clock(t.entryTime),
      exit = clock(t.exitTime),
      rr = rrFromPrices(t);
    const r = Number.isFinite(t.realizedRR) ? t.realizedRR : rr.realizedRR;
    const target = Number.isFinite(t.plannedRR) ? t.plannedRR : rr.plannedRR;
    return {
      ...t,
      seq,
      rank,
      entryHour: entry == null ? null : Math.floor(entry / 60),
      duration: entry == null || exit == null || exit < entry ? null : exit - entry,
      tags: signals(t),
      r,
      targetR: target,
    };
  });
}
function view(names, types, rows, note, opts = {}) {
  return { names: names.split('|'), types: types.split(' '), rows, note, chart: 'bars', metric: 1, ...opts };
}
function cohort(rows, fn, be, note, opts = {}) {
  const groups = group(rows, fn);
  const data = groups.map(([key, a]) => {
    const s = stats(a, be);
    return [key, s.avg, s.count, s.rate, s.net, average(a.map((t) => t.r).filter(Number.isFinite))];
  });
  return view('Group|Avg P&L|Trades|Win rate|Net P&L|Mean R', 's $ n % $ r', data, note, {
    members: groups.map((g) => g[1]),
    ...opts,
  });
}
function simulate(days, horizon, bootstrap) {
  const rnd = mulberry(731),
    n = days.length;
  const path = Array.from({ length: 1000 }, () => 0),
    counts = path.slice();
  const out = [];
  for (let i = 1; i <= (bootstrap ? n : horizon); i++) {
    for (let j = 0; j < path.length; j++) {
      const d = days[Math.floor(rnd() * n)];
      path[j] += Math.round(d.pnl * 100);
      counts[j] += d.n;
    }
    if (!bootstrap) {
      const v = sorted(path);
      out.push([
        'Day ' + i,
        ...[0.5, 0.1, 0.9].map((q) => quantile(v, q) / 100),
        (100 * v.filter((x) => x < 0).length) / v.length,
      ]);
    }
  }
  if (!bootstrap) return out;
  const avgs = sorted(path.map((x, j) => x / (100 * counts[j])));
  return [0.025, 0.1, 0.25, 0.5, 0.75, 0.9, 0.975].map((q) => [
    +(q * 100).toFixed(1) + '%',
    quantile(avgs, q),
  ]);
}
export function study(id, input, opts = {}) {
  const { be = 0, window = 10, horizon = 20, limit = 100, cost = 1, split = 70, asOf } = opts;
  const a = enriched(orderedTrades(input, asOf), be);
  const n = a.length,
    all = stats(a, be),
    byDate = group(a, (t) => t.date);
  const days = byDate.map(([date, rows]) => ({ date, pnl: cash(rows), n: rows.length, rows }));
  const path = { chart: 'line' },
    sample =
      'Use at least 10 trading days. Each of 1,000 seeded trials draws whole days with replacement. This assumes independent, representative days and cannot model unseen risks.';
  const tagged = a.filter((t) => t.tags.length);
  const categories = {
    sessions: [
      (t) => t.session,
      'Uses the session or exchange recorded at entry. Check the number of trades before comparing averages.',
    ],
    stack: [
      (t) => (t.tags.length ? t.tags.length + ' tags' : 'Untagged'),
      'Counts distinct confluences, confirmations and bonus tags. Untagged entries may be incomplete.',
    ],
    structure: [
      (t) => {
        if (!t.tags.length) return null;
        const s = t.tags.some((x) => /sweep|liquidity|equal .*taken|turtle soup/i.test(x)),
          b = t.tags.some((x) => /structure shift|\b(BOS|CHoCH|MSS)\b/i.test(x));
        return s && b ? 'Sweep + break' : s ? 'Sweep only' : b ? 'Break only' : 'Other tags';
      },
      'A sweep tag plus BOS, CHoCH or a market structure shift. A pair of tags cannot establish which came first.',
    ],
    bias: [
      (t) => {
        if (!t.tags.length) return null;
        const b = ['15m', '30m'].filter((x) => t.tags.includes(x + ' bias aligned'));
        return b.length === 2 ? 'Both aligned' : b[0] || 'Other tags';
      },
      'Uses the 15m and 30m bias alignment tags. Other tags do not imply a countertrend position.',
    ],
    matrix: [
      (t) => (t.session && t.playbook ? t.session + ' · ' + t.playbook : null),
      'Only entries with both a session and a playbook are included.',
    ],
    duration: [
      (t) =>
        t.duration == null
          ? null
          : t.duration < 5
            ? 'Under 5m'
            : t.duration < 15
              ? '5–14m'
              : t.duration < 30
                ? '15–29m'
                : t.duration < 60
                  ? '30–59m'
                  : '60m or more',
      'Uses same-day entry and exit times. Missing times and exits earlier than entry are excluded.',
    ],
    discipline: [
      (t) =>
        t.ruleBreak?.trim()
          ? 'Rule break'
          : t.followedPlan === true
            ? 'On plan'
            : t.followedPlan === false
              ? 'Off plan'
              : 'Unreviewed',
      'A recorded rule break takes precedence over the plan checkbox. Compare similar setups before attributing differences to discipline.',
    ],
    emotions: [
      (t) => [...tags(t.emotionsPos), ...tags(t.emotionsNeg)],
      'One trade can appear in more than one emotional group. Review your notes for context.',
    ],
    sequence: [
      (t) => t.seq,
      'Resets on each date and uses filtered entry order. Overlapping positions can close in a different order.',
    ],
    frequency: [
      (t) => (t.rank >= 5 ? '5th or later' : 'Entry ' + t.rank),
      'Counts entries within a date after filters. Later entries only occur on busier days.',
    ],
    exits: [
      (t) => [exitHowLabel(t.exitHow), t.exitReason].filter(Boolean).join(' · '),
      'Entries missing both exit method and reason are excluded.',
    ],
    'r-multiples': [
      (t) =>
        !Number.isFinite(t.r)
          ? null
          : t.r < -1
            ? 'Below −1R'
            : t.r < 0
              ? '−1R to <0'
              : t.r === 0
                ? 'Flat'
                : t.r < 1
                  ? '>0 to <1R'
                  : t.r < 2
                    ? '1 to <2R'
                    : '2R or more',
      'One R is initial risk. Uses logged R, otherwise direction-adjusted price change divided by entry-to-stop distance, before costs.',
    ],
  };
  if (categories[id]) {
    const [fn, info] = categories[id];
    return cohort(a, fn, be, info, id === 'r-multiples' ? { metric: 2 } : {});
  }
  switch (id) {
    case 'curve':
    case 'drawdown': {
      let net = 0,
        peak = 0,
        under = 0;
      const data = days.map((d) => {
        net += Math.round(d.pnl * 100);
        peak = Math.max(peak, net);
        under = net === peak ? 0 : under + 1;
        return id === 'curve'
          ? [d.date, net / 100, peak / 100, d.pnl, d.n]
          : [d.date, (net - peak) / 100, under, net / 100, peak / 100];
      });
      return id === 'curve'
        ? view(
            'Date|Net P&L|High|Day|Trades',
            's $ $ $ n',
            data,
            'Cumulative closed P&L from zero. Deposits, withdrawals and open positions are excluded.',
            { ...path, extra: [2] },
          )
        : view(
            'Date|Drawdown|Days below peak|Net P&L|High',
            's $ n $ $',
            data,
            'End-of-day P&L minus the previous high, including an initial zero. Recovery counts trading days and excludes intraday dips.',
            path,
          );
    }
    case 'rolling': {
      const data = a.slice(window - 1).map((t, i) => {
        const s = stats(a.slice(i, i + window), be);
        return ['#' + (i + window) + ' · ' + t.date, s.avg, all.avg, s.rate, s.net];
      });
      return view(
        'Through|Window mean|Full mean|Win rate|Window net',
        's $ $ % $',
        data,
        'Each point uses the last ' +
          window +
          ' entries. The full-sample line is a retrospective comparison. Overlapping windows are dependent.',
        { ...path, extra: [2] },
      );
    }
    case 'distribution': {
      const nums = sorted(a.map((t) => t.pnl)),
        lo = nums[0],
        hi = nums.at(-1),
        bins = Math.max(1, Math.min(12, Math.ceil(Math.sqrt(n))));
      const width = Math.max(0.01, Math.ceil(((hi - lo) * 100) / bins) / 100);
      const v = cohort(
        a,
        (t) => Math.min(bins - 1, Math.floor((t.pnl - lo) / width)),
        be,
        'Bins start at the indicated lower edge and are approximately equal width. The last bin includes the maximum.',
        { metric: 2 },
      );
      v.rows.forEach((row) => (row[0] = lo + row[0] * width));
      v.types[0] = '$';
      v.names[0] = 'Lower edge';
      return v;
    }
    case 'split': {
      const cut = Math.floor((days.length * split) / 100);
      const groups = group(a, (t) => t.playbook || 'No setup');
      const data =
        days.length < 2
          ? []
          : groups.map(([key, trades]) => {
              const before = stats(
                  trades.filter((t) => t.date < days[cut].date),
                  be,
                ),
                after = stats(
                  trades.filter((t) => t.date >= days[cut].date),
                  be,
                );
              return [
                key,
                after.avg,
                before.avg,
                before.count,
                after.count,
                before.count && after.count ? after.avg - before.avg : null,
              ];
            });
      return view(
        'Setup|Holdout avg|Earlier avg|Earlier n|Holdout n|Change',
        's $ $ n n $',
        data,
        'Splits by whole trading dates. ' +
          (days.length < 2 ? 'Use at least two dates.' : 'The holdout starts on ' + days[cut].date + '.') +
          ' Choosing a setup after seeing the holdout can overstate the result.',
      );
    }
    case 'confidence':
    case 'payoff': {
      const confidence = id === 'confidence',
        g = group(a, (t) => (confidence ? t.symbol : t.playbook || 'No setup'));
      const data = g.map(([k, b]) => {
        const s = stats(b, be);
        return confidence
          ? [k, s.rate, ...wilson(s.w, s.d), s.w, s.d]
          : [k, s.rate, s.required, s.win, s.loss, s.d];
      });
      return confidence
        ? view(
            'Symbol|Win rate|95% lower|95% upper|Wins|Decided',
            's % % % n n',
            data,
            'Wilson interval for wins divided by decided trades. Flat trades are omitted. Repeated or dependent outcomes can make this interval too narrow.',
          )
        : view(
            'Playbook|Win rate|Break-even|Avg win|Avg loss size|Decided',
            's % % $ $ n',
            data,
            'Break-even rate is average loss size divided by average win plus average loss size. Needs wins and losses. Flat trades are excluded.',
          );
    }
    case 'bootstrap':
    case 'paths': {
      const boot = id === 'bootstrap',
        data = days.length < 10 ? [] : simulate(days, horizon, boot);
      return boot
        ? view(
            'Percentile|Mean per trade',
            's $',
            data,
            'The middle 95% is the 2.5th to 97.5th percentile of resampled net divided by resampled trades. ' +
              sample,
          )
        : view(
            'Horizon|Median|10th pct|90th pct|Below zero',
            's $ $ $ %',
            data,
            'Cumulative simulated P&L from zero. ' + sample,
            { ...path, extra: [2, 3] },
          );
    }
    case 'tails': {
      const p = sorted(days.map((d) => d.pnl));
      return view(
        'Worst share|Tail mean|Cutoff|Days in tail|Trading days',
        's $ $ n n',
        p.length
          ? [0.01, 0.025, 0.05, 0.1, 0.2, 0.25].map((q) => {
              const k = Math.ceil(q * p.length);
              return [q * 100 + '%', average(p.slice(0, k)), p[k - 1], k, p.length];
            })
          : [],
        'Historical expected shortfall is shown as signed mean P&L for the worst fraction of days, rounded up to whole days. Small samples may repeat the same worst day.',
      );
    }
    case 'volatility': {
      return view(
        'Through|Std. deviation|Downside RMS|Daily mean|Mean / SD',
        's $ $ $ f',
        days.slice(window - 1).map((d, i) => {
          const p = days.slice(i, i + window).map((x) => x.pnl),
            m = average(p),
            sd = Math.sqrt(sum(p.map((x) => (x - m) ** 2)) / (window - 1));
          return [d.date, sd, Math.sqrt(average(p.map((x) => Math.min(x, 0) ** 2))), m, sd ? m / sd : null];
        }),
        'Each window covers ' +
          window +
          ' trading days. Sample deviation and root mean square downside use cash P&L. The ratio is unannualized and depends on sizing.',
        { ...path, extra: [2] },
      );
    }
    case 'streaks': {
      const runs = [];
      a.forEach((t, i) => {
        const k = outcome(t, be);
        if (!i || k !== runs.at(-1).k) runs.push({ k, start: i + 1, rows: [] });
        runs.at(-1).rows.push(t);
      });
      return view(
        'Run starts|Signed length|Trades|Net|End date',
        's n n $ s',
        runs.map((x) => [
          '#' + x.start + ' ' + x.k,
          x.rows.length * (x.k === 'win' ? 1 : x.k === 'loss' ? -1 : 0),
          x.rows.length,
          cash(x.rows),
          x.rows.at(-1).date,
        ]),
        'Losses plot below zero. Flat trades end the previous streak and are shown at zero.',
        { members: runs.map((x) => x.rows) },
      );
    }
    case 'concentration': {
      const winners = sorted(a.filter((t) => t.pnl > 0).map((t) => t.pnl)).reverse(),
        gross = sum(winners);
      return view(
        'Removed|Remaining net|Profit removed|Share of gains|Trades left',
        's $ $ % n',
        winners.slice(0, 20).map((x, i) => {
          const amount = sum(winners.slice(0, i + 1));
          return ['Top ' + (i + 1), all.net - amount, amount, (100 * amount) / gross, n - i - 1];
        }),
        'Removes up to 20 largest positive trades one at a time. Check whether a few trades account for most of the profit.',
      );
    }
    case 'limits': {
      const data = byDate.map(([d, ts]) => {
        let net = 0,
          j = 0;
        for (const t of ts) {
          net += Math.round(t.pnl * 100);
          j++;
          if (net <= -Math.round(limit * 100)) break;
        }
        return [d, net / 100, cash(ts), net / 100 - cash(ts), ts.length - j];
      });
      return view(
        'Date|Replay|Actual|Difference|Skipped',
        's $ $ $ n',
        data,
        'Stops after the first trade that reaches or passes the daily loss cap. Keeps the triggering loss. Assumes sequential fills in entry order. This replay cannot enforce a broker limit.',
        { ...path, extra: [2] },
      );
    }
    case 'friction': {
      return view(
        'Extra per trade|Net after costs|Average|Extra cost|Positive trades',
        '$ $ $ $ n',
        n
          ? [0, 0.5, 1, 1.5, 2, 3, 5].map((m) => {
              const u = cost * m;
              return [u, all.net - u * n, all.avg - u, u * n, a.filter((t) => t.pnl > u).length];
            })
          : [],
        'Subtracts extra round-trip cost per entry from journal P&L at several multiples of the selected amount. Enter only costs missing from the record.',
      );
    }
    case 'signals':
    case 'pairs': {
      const pair = id === 'pairs';
      const groups = group(tagged, (t) =>
        pair ? t.tags.flatMap((x, i) => t.tags.slice(i + 1).map((y) => x + ' + ' + y)) : t.tags,
      );
      const baseline = cash(tagged),
        data = groups.map(([k, b]) => {
          const s = stats(b, be),
            rest = tagged.length - s.count,
            other = rest ? (baseline - s.net) / rest : null;
          return [k, s.avg, s.count, s.rate, other, rest, rest ? s.avg - other : null];
        });
      return view(
        (pair ? 'Pair' : 'Signal') + '|Avg with tag|With n|Win rate|Other avg|Other n|Difference',
        's $ n % $ n $',
        data,
        'Compares tagged trades containing ' +
          (pair ? 'both signals' : 'this signal') +
          ' with other tagged trades. Groups overlap. Missing tags, market conditions and multiple comparisons can distort differences. Minimum sample applies to the with group.',
        { members: groups.map((x) => x[1]) },
      );
    }
    case 'timing': {
      return cohort(
        a,
        (t) =>
          t.entryHour == null
            ? null
            : WEEKDAYS[parseYmd(t.date).getDay()] + ' ' + String(t.entryHour).padStart(2, '0') + ':00',
        be,
        'Entry hours use the recorded clock time without timezone conversion. Select a cell to inspect its trades.',
        { chart: 'heat' },
      );
    }
    case 'capture': {
      const g = a.filter((t) => Number.isFinite(t.mfe) && t.mfe > 0 && Number.isFinite(t.mae));
      return view(
        'Trade|Captured|MFE|MAE size|Giveback|Net',
        's % $ $ $ $',
        g.map((t, i) => [
          '#' + (i + 1) + ' ' + t.date + ' ' + t.symbol,
          (100 * t.pnl) / t.mfe,
          t.mfe,
          Math.abs(t.mae),
          t.mfe - t.pnl,
          t.pnl,
        ]),
        'Capture is P&L divided by maximum favorable excursion in cash. Requires positive MFE and logged MAE. Negative capture means the position reversed into loss. Check values above 100%.',
        { members: g.map((t) => [t]) },
      );
    }
    case 'targets': {
      const g = a.filter((t) => Number.isFinite(t.r) && Number.isFinite(t.targetR) && t.targetR > 0);
      return view(
        'Trade|Realized|Planned|Gap|Capture',
        's r r r %',
        g.map((t, i) => [
          '#' + (i + 1) + ' ' + t.date + ' ' + t.symbol,
          t.r,
          t.targetR,
          t.r - t.targetR,
          (100 * t.r) / t.targetR,
        ]),
        'Only trades with a positive plan and recorded or price-derived R. Gap equals realized minus planned R. Check partial exits against your notes.',
        { ...path, extra: [2], members: g.map((t) => [t]) },
      );
    }
    default:
      throw new Error('Unknown study');
  }
}
