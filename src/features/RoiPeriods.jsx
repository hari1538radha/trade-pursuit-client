import { useMemo, useState } from 'react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend } from 'recharts';
import { CalendarRange, TrendingUp, TrendingDown, Trophy, Flame, Percent, Scale, Receipt, GraduationCap } from 'lucide-react';
import { Seg, Reveal } from '../components/ui.jsx';
import { fmtUsd } from '../lib/personal.js';
import { addDays, dayMonth, parseYmd, today } from '../lib/dates.js';
import { cls } from '../lib/format.js';

/**
 * Purchases vs payouts, period by period: bi-weekly, monthly, quarterly, yearly.
 * ROI = (received − spent) ÷ spent. Every period between the first record and today is shown, empty ones too,
 * so "vs previous" always compares neighbouring periods.
 */

const ANCHOR = '2024-01-01'; // a Monday: bi-weekly periods are Mon–Sun ×2 from here
const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const PERIODS = {
  biweekly: {
    label: 'Bi-weekly', noun: 'fortnight', prev: 'last fortnight', short: '2 wk',
    key: (d) => Math.floor(daysBetween(ANCHOR, d) / 14),
    next: (k) => k + 1,
    name: (k) => { const s = addDays(ANCHOR, k * 14); return `${dayMonth(s)} – ${dayMonth(addDays(s, 13))}`; },
    tick: (k) => dayMonth(addDays(ANCHOR, k * 14)),
  },
  monthly: {
    label: 'Monthly', noun: 'month', prev: 'last month', short: 'MoM',
    key: (d) => d.slice(0, 7),
    next: (k) => { const [y, m] = k.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; },
    name: (k) => `${MON[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`,
    tick: (k) => `${MON[+k.slice(5, 7) - 1]} ${k.slice(2, 4)}`,
  },
  quarterly: {
    label: 'Quarterly', noun: 'quarter', prev: 'last quarter', short: 'QoQ',
    key: (d) => `${d.slice(0, 4)}-Q${Math.floor((+d.slice(5, 7) - 1) / 3) + 1}`,
    next: (k) => { const y = +k.slice(0, 4), q = +k.slice(6); return q === 4 ? `${y + 1}-Q1` : `${y}-Q${q + 1}`; },
    name: (k) => `${k.slice(5)} ${k.slice(0, 4)}`,
    tick: (k) => `${k.slice(5)} ${k.slice(2, 4)}`,
  },
  yearly: {
    label: 'Yearly', noun: 'year', prev: 'last year', short: 'YoY',
    key: (d) => d.slice(0, 4),
    next: (k) => String(+k + 1),
    name: (k) => k, tick: (k) => k,
  },
};

const sum = (xs, f) => xs.reduce((s, x) => s + (f(x) || 0), 0);
const pct = (v, d = 1) => (v == null || !Number.isFinite(v) ? '—' : `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}%`);
const pp = (v) => (v == null || !Number.isFinite(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toFixed(1)} pts`);
const chg = (now, before) => (before ? ((now - before) / Math.abs(before)) * 100 : null);
const tone = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const avg = (xs) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null);
const PROGRESSED = /pass|fund/i, CLOSED = /pass|fund|fail|breach/i;

function build(type, buys, pays) {
  const P = PERIODS[type];
  const dates = [...buys, ...pays].map((x) => x.date).filter(Boolean).sort();
  if (!dates.length) return [];
  const last = P.key(today() > dates[dates.length - 1] ? today() : dates[dates.length - 1]);
  const byKey = new Map();
  const bucket = (k) => { if (!byKey.has(k)) byKey.set(k, { buys: [], pays: [] }); return byKey.get(k); };
  for (const b of buys) if (b.date) bucket(P.key(b.date)).buys.push(b);
  for (const p of pays) if (p.date) bucket(P.key(p.date)).pays.push(p);

  const rows = [];
  let k = P.key(dates[0]), guard = 0, cs = 0, cr = 0;
  const current = P.key(today());
  while (guard++ < 400) {
    const { buys: bs = [], pays: ps = [] } = byKey.get(k) || {};
    const spent = sum(bs, (b) => b.fee), received = sum(ps, (p) => p.net), gross = sum(ps, (p) => p.gross ?? p.net), charges = sum(ps, (p) => p.fee);
    const profit = received - spent;
    cs += spent; cr += received;
    const closed = bs.filter((b) => CLOSED.test(b.status || '')).length, progressed = bs.filter((b) => PROGRESSED.test(b.status || '')).length;
    rows.push({
      k, name: P.name(k), tick: P.tick(k), partial: k === current,
      bought: bs.length, spent, payouts: ps.length, gross, charges, received, profit,
      roi: spent ? (profit / spent) * 100 : null,
      perDollar: spent ? received / spent : null,
      avgPayout: ps.length ? received / ps.length : null,
      chargesPct: gross ? (charges / gross) * 100 : null,
      passRate: closed ? (progressed / closed) * 100 : null, closed, progressed,
      cum: cr - cs, cumRoi: cs ? ((cr - cs) / cs) * 100 : null,
    });
    if (k === last) break;
    k = P.next(k);
  }
  rows.forEach((r, i) => {
    const p = rows[i - 1];
    r.roiDelta = p && r.roi != null && p.roi != null ? r.roi - p.roi : null;
    r.profitDelta = p ? r.profit - p.profit : null;
    r.receivedChg = p ? chg(r.received, p.received) : null;
    r.spentChg = p ? chg(r.spent, p.spent) : null;
  });
  return rows;
}

/** Signals that say whether things are getting better, from the selected period size */
function signals(rows) {
  const done = rows.filter((r) => !r.partial); // a period still running would drag every average down
  const active = done.filter((r) => r.spent || r.received);
  const withRoi = active.filter((r) => r.roi != null);
  const recent = active.slice(-3), before = active.slice(-6, -3);
  const roiOf = (xs) => { const s = sum(xs, (r) => r.spent); return s ? ((sum(xs, (r) => r.received) - s) / s) * 100 : null; };
  const profitable = active.filter((r) => r.profit > 0).length;
  let streak = 0, streakSign = 0;
  for (let i = active.length - 1; i >= 0; i--) { const s = Math.sign(active[i].profit); if (!s) break; if (!streakSign) streakSign = s; if (s !== streakSign) break; streak++; }
  const best = withRoi.reduce((b, r) => (!b || r.roi > b.roi ? r : b), null);
  const worst = withRoi.reduce((b, r) => (!b || r.roi < b.roi ? r : b), null);
  const chargesOf = (xs) => { const g = sum(xs, (r) => r.gross); return g ? (sum(xs, (r) => r.charges) / g) * 100 : null; };
  const passOf = (xs) => { const c = sum(xs, (r) => r.closed); return c ? (sum(xs, (r) => r.progressed) / c) * 100 : null; };
  const perDollarOf = (xs) => { const s = sum(xs, (r) => r.spent); return s ? sum(xs, (r) => r.received) / s : null; };
  // Least-squares slope of running ROI over the last 6 finished periods: is the overall picture getting better?
  const tail = done.slice(-6).filter((r) => r.cumRoi != null);
  let slope = null;
  if (tail.length >= 3) {
    const xs = tail.map((_, i) => i), ys = tail.map((r) => r.cumRoi), mx = avg(xs), my = avg(ys);
    const den = sum(xs, (x) => (x - mx) ** 2);
    slope = den ? sum(xs.map((x, i) => (x - mx) * (ys[i] - my)), (v) => v) / den : null;
  }
  return {
    last: done[done.length - 1], prev: done[done.length - 2], now: rows.find((r) => r.partial),
    recentRoi: roiOf(recent), beforeRoi: roiOf(before), recentN: recent.length, beforeN: before.length,
    profitable, activeN: active.length, streak, streakSign, best, worst,
    chargesRecent: chargesOf(recent), chargesBefore: chargesOf(before),
    passRecent: passOf(recent), passBefore: passOf(before),
    perDollarRecent: perDollarOf(recent), perDollarBefore: perDollarOf(before),
    avgSpend: avg(recent.map((r) => r.spent)), avgIn: avg(recent.map((r) => r.received)),
    slope, tailN: tail.length, tailFrom: tail[0], tailTo: tail[tail.length - 1],
  };
}

const AX = { tickLine: false, axisLine: false, tick: { fontSize: 12, fill: 'var(--text2)' } };
const TT = { contentStyle: { background: 'var(--panel)', border: '1px solid var(--line2)', borderRadius: 10, fontSize: 13 } };

export default function RoiPeriods({ buys, pays }) {
  const [type, setType] = useState(() => { try { return localStorage.getItem('tp.roiPeriod') || 'monthly'; } catch { return 'monthly'; } });
  const pick = (v) => { setType(v); try { localStorage.setItem('tp.roiPeriod', v); } catch { /* private mode */ } };
  const P = PERIODS[type];
  const rows = useMemo(() => build(type, buys, pays), [type, buys, pays]);
  const s = useMemo(() => signals(rows), [rows]);
  if (!rows.length) return null;

  const chart = rows.slice(type === 'biweekly' ? -26 : type === 'monthly' ? -18 : -12);
  const better = (a, b, higherIsBetter = true) => (a == null || b == null ? null : (higherIsBetter ? a - b : b - a));
  const vs = (a, b, fmt, higher = true) => {
    const d = better(a, b, higher);
    if (d == null) return 'not enough history yet';
    return <span className={tone(d)}>{d === 0 ? 'same as' : d > 0 ? 'better than' : 'worse than'} {fmt(b)} the 3 {P.noun}s before</span>;
  };
  const improving = s.slope == null ? null : s.slope > 0.5 ? 'up' : s.slope < -0.5 ? 'down' : 'flat';

  const tiles = [
    [`ROI last ${P.noun}`, pct(s.last?.roi), s.last ? <>{s.last.name}{s.last.roiDelta != null && <> · <span className={tone(s.last.roiDelta)}>{pp(s.last.roiDelta)}</span> vs the {P.noun} before</>}{s.last.roi == null && (s.last.received ? ' · payouts with no accounts bought' : ' · nothing bought')}</> : '—', s.last?.roi, TrendingUp],
    [`This ${P.noun} so far`, pct(s.now?.roi), s.now ? <>{fmtUsd(s.now.received)} in · {fmtUsd(s.now.spent)} out · <span className={tone(s.now.profit)}>{fmtUsd(s.now.profit, true)}</span></> : '—', s.now?.roi, CalendarRange],
    [`ROI, last 3 ${P.noun}s`, pct(s.recentRoi), vs(s.recentRoi, s.beforeRoi, (v) => pct(v)), s.recentRoi, Scale],
    ['Profitable periods', `${s.profitable}/${s.activeN}`, s.streak ? <>{s.streakSign > 0 ? <Flame size={12} style={{ verticalAlign: -1 }} /> : null} {s.streak} {s.streakSign > 0 ? 'profitable' : 'losing'} {P.noun}{s.streak === 1 ? '' : 's'} in a row</> : `${P.noun}s with any activity`, null, Trophy],
    ['$ back per $1 (last 3)', s.perDollarRecent == null ? '—' : `$${s.perDollarRecent.toFixed(2)}`, vs(s.perDollarRecent, s.perDollarBefore, (v) => `$${v.toFixed(2)}`), s.perDollarRecent == null ? null : s.perDollarRecent - 1, Percent],
    ['Pass rate (last 3)', pct(s.passRecent, 0), s.passRecent == null ? 'set status on purchases (passed / failed) to see this' : vs(s.passRecent, s.passBefore, (v) => pct(v, 0)), null, GraduationCap],
    ['Charges, % of payouts', pct(s.chargesRecent), s.chargesRecent == null ? 'no payouts in the last 3' : vs(s.chargesRecent, s.chargesBefore, (v) => pct(v), false), null, Receipt],
    ['Best / worst ROI', s.best ? pct(s.best.roi, 0) : '—', s.best ? <>best {s.best.name} · worst {s.worst.name} ({pct(s.worst.roi, 0)})</> : '—', null, improving === 'down' ? TrendingDown : TrendingUp],
  ];

  return (
    <Reveal className="card" style={{ marginTop: 16, padding: 0, overflow: 'hidden' }}>
      <div className="row between wrap" style={{ padding: '16px 18px 6px', gap: 12 }}>
        <div>
          <h3 className="row" style={{ margin: 0, fontSize: 17, gap: 8 }}><CalendarRange size={17} /> ROI by period: purchases vs payouts</h3>
          <div className="sub" style={{ fontSize: 13, marginTop: 4 }}>ROI = (net payouts − accounts bought) ÷ accounts bought, for each {P.noun}. Payouts count after Rise, bank and other charges.</div>
        </div>
        <Seg options={Object.entries(PERIODS).map(([value, p]) => ({ value, label: p.label }))} value={type} onChange={pick} />
      </div>

      {improving && (
        <div className={cls('notice', improving === 'down' ? 'bad' : '')} style={{ margin: '10px 18px 0' }}>
          {improving === 'up' && <>Improving: running ROI went from {pct(s.tailFrom.cumRoi)} to {pct(s.tailTo.cumRoi)} over the last {s.tailN} {P.noun}s.</>}
          {improving === 'down' && <>Slipping: running ROI went from {pct(s.tailFrom.cumRoi)} to {pct(s.tailTo.cumRoi)} over the last {s.tailN} {P.noun}s.</>}
          {improving === 'flat' && <>Holding steady: running ROI has stayed near {pct(s.tailTo.cumRoi)} over the last {s.tailN} {P.noun}s.</>}
          {s.avgSpend != null && <> Recent average: {fmtUsd(s.avgSpend)} spent and {fmtUsd(s.avgIn)} received per {P.noun}.</>}
        </div>
      )}

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 10, padding: '14px 18px 0' }}>
        {tiles.map(([l, v, sub, sign, I]) => (
          <div key={l} className="card mini" style={{ padding: 14 }}>
            <div className="muted row" style={{ gap: 6, fontSize: 12.5 }}><I size={13} /> {l}</div>
            <div className={cls('mono', sign != null && tone(sign))} style={{ fontSize: 21, fontWeight: 600, marginTop: 6 }}>{v}</div>
            <div className="dim" style={{ fontSize: 12, marginTop: 4, lineHeight: 1.45 }}>{sub}</div>
          </div>
        ))}
      </div>

      <div style={{ height: 300, padding: '14px 10px 0' }}>
        <ResponsiveContainer>
          <ComposedChart data={chart}>
            <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="var(--line)" />
            <XAxis dataKey="tick" {...AX} minTickGap={10} />
            <YAxis yAxisId="m" {...AX} width={62} tickFormatter={(v) => `$${Math.round(v)}`} />
            <YAxis yAxisId="r" orientation="right" {...AX} width={52} tickFormatter={(v) => `${Math.round(v)}%`} />
            <Tooltip {...TT} labelFormatter={(_, p) => p?.[0]?.payload?.name || ''} formatter={(v, n) => [n.includes('ROI') ? pct(v) : fmtUsd(v), n]} />
            <Legend wrapperStyle={{ fontSize: 13 }} iconType="circle" />
            <ReferenceLine yAxisId="r" y={0} stroke="var(--line2)" />
            <Bar yAxisId="m" dataKey="spent" name="Spent" fill="#f0616d" radius={[4, 4, 0, 0]} />
            <Bar yAxisId="m" dataKey="received" name="Received (net)" fill="#2fbf8f" radius={[4, 4, 0, 0]} />
            <Line yAxisId="r" dataKey="roi" name="ROI" stroke="var(--blue)" strokeWidth={2.2} dot={{ r: 3 }} connectNulls />
            <Line yAxisId="r" dataKey="cumRoi" name="Running ROI" stroke="#a78bfa" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div style={{ overflowX: 'auto', marginTop: 8 }}>
        <table className="tbl tr-tbl">
          <thead><tr>
            <th>{P.label.replace('ly', '').replace('Bi-week', 'Fortnight')}</th><th className="r">Bought</th><th className="r">Spent</th><th className="r">Payouts</th><th className="r">Gross</th><th className="r">Charges</th><th className="r">Received</th>
            <th className="r">Profit</th><th className="r">ROI</th><th className="r">{P.short} Δ ROI</th><th className="r">Profit vs prev</th><th className="r">$ per $1</th><th className="r">Avg payout</th><th className="r">Pass rate</th><th className="r">Running ROI</th>
          </tr></thead>
          <tbody>{[...rows].reverse().slice(0, type === 'biweekly' ? 26 : 24).map((r) => (
            <tr key={r.k} style={!r.spent && !r.received ? { opacity: 0.5 } : undefined}>
              <td><b>{r.name}</b>{r.partial && <span className="tag" style={{ marginLeft: 6 }}>so far</span>}</td>
              <td className="r mono">{r.bought || '—'}</td>
              <td className="r mono">{fmtUsd(r.spent)}</td>
              <td className="r mono">{r.payouts || '—'}</td>
              <td className="r mono">{fmtUsd(r.gross)}</td>
              <td className="r mono dim">{r.charges ? `${fmtUsd(r.charges)}` : '—'}{r.chargesPct != null && r.charges > 0 && <span style={{ display: 'block', fontSize: 11 }}>{pct(r.chargesPct)}</span>}</td>
              <td className="r mono">{fmtUsd(r.received)}</td>
              <td className={cls('r mono', tone(r.profit))} style={{ fontWeight: 600 }}>{fmtUsd(r.profit, true)}</td>
              <td className={cls('r mono', tone(r.roi))}>{r.roi == null ? (r.received ? 'no buys' : '—') : pct(r.roi)}</td>
              <td className={cls('r mono', tone(r.roiDelta))}>{pp(r.roiDelta)}</td>
              <td className={cls('r mono', tone(r.profitDelta))}>{r.profitDelta == null ? '—' : fmtUsd(r.profitDelta, true)}</td>
              <td className={cls('r mono', r.perDollar != null && tone(r.perDollar - 1))}>{r.perDollar == null ? '—' : `$${r.perDollar.toFixed(2)}`}</td>
              <td className="r mono">{r.avgPayout == null ? '—' : fmtUsd(r.avgPayout)}</td>
              <td className="r mono">{r.passRate == null ? '—' : `${pct(r.passRate, 0)} (${r.progressed}/${r.closed})`}</td>
              <td className={cls('r mono', tone(r.cumRoi))}>{pct(r.cumRoi)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="dim" style={{ fontSize: 12, margin: '8px 18px 14px' }}>
        Bi-weekly periods run Monday to the second Sunday. "Pass rate" is for accounts bought in that period whose status is set (passed or funded ÷ passed, funded, failed or breached). The period still running is left out of the averages and the trend. Analysis of your own records, not financial advice.
      </p>
    </Reveal>
  );
}
