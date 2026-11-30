import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Eye } from 'lucide-react';
import { useTerminal, useDataset } from './live.jsx';
import { Panel, Loading, Err, Fresh, cx } from './ui.jsx';

// Same colours as the usual currency-strength meters
export const CCY_COL = { USD: '#f59e0b', EUR: '#ef4444', JPY: '#38bdf8', GBP: '#22c55e', AUD: '#2563eb', CHF: '#a16207', CAD: '#a855f7', NZD: '#ec4899' };
const ORDER = ['USD', 'EUR', 'JPY', 'GBP', 'AUD', 'CHF', 'CAD', 'NZD'];

// Trading sessions in each centre's own time (shaded behind the lines)
const SESSIONS = [
  ['Sydney', 'Australia/Sydney', 7, 16, '#14b8a6'],
  ['Tokyo', 'Asia/Tokyo', 9, 18, '#a855f7'],
  ['London', 'Europe/London', 8, 17, '#3b82f6'],
  ['New York', 'America/New_York', 8, 17, '#f59e0b'],
];
const offsetMin = (tz, t) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value])); return (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(t / 60e3) * 60e3) / 60e3; };
/** UTC ms of hh:00 local time in tz on the local date that contains time t */
const atLocal = (tz, t, hh) => { const off = offsetMin(tz, t); const local = new Date(t + off * 60e3); const base = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), hh); return base - offsetMin(tz, base - off * 60e3) * 60e3; };
function sessionBands(t0, t1) {
  const out = [];
  for (const [name, tz, a, b, col] of SESSIONS) {
    for (let d = t0 - 864e5; d <= t1 + 864e5; d += 864e5) {
      const s = atLocal(tz, d, a), e = atLocal(tz, d, b), dow = new Date(s + offsetMin(tz, s) * 60e3).getUTCDay();
      if (dow === 0 || dow === 6 || e < t0 || s > t1) continue;
      if (!out.some((x) => x.name === name && x.s === s)) out.push({ name, s: Math.max(s, t0), e: Math.min(e, t1), col, row: ['Sydney', 'London'].includes(name) ? 0 : 1 });
    }
  }
  return out;
}
// Two currencies whose values add up to 29–31 (e.g. USD +20 and EUR +10): boxed with the time, both values and the pair's price
const SUM_LO = 29, SUM_HI = 31;
const PRIORITY = ['EUR', 'GBP', 'AUD', 'NZD', 'USD', 'CAD', 'CHF', 'JPY']; // usual base/quote order of forex pairs
export function pairOf(a, b) {
  const [base, quote] = [a, b].sort((x, y) => PRIORITY.indexOf(x) - PRIORITY.indexOf(y));
  return { base, quote, sym: `${base}${quote}=X`, label: `${base}/${quote}`, dp: quote === 'JPY' ? 3 : 4 };
}
/** Price at time t from 5-minute bars [start ms, o, h, l, c]: the open of the bar starting at t, else the latest close before it */
export function priceAt(bars, t) {
  if (!bars?.length) return null;
  let lo = 0, hi = bars.length - 1;
  if (bars[0][0] > t) return null;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (bars[mid][0] <= t) lo = mid; else hi = mid - 1; }
  return bars[lo][0] === t ? bars[lo][1] : bars[lo][4];
}
/** Stretches where the two values add up to 29–31 (sum = value A + value B); short breaks of up to 10 minutes are joined */
export function sumZones(d, [a, b], bars) {
  const sa = d?.series?.[a], sb = d?.series?.[b];
  if (!sa || !sb) return [];
  const runs = [];
  for (let i = 0; i < d.t.length; i++) {
    if (sa[i] == null || sb[i] == null) continue;
    const sum = sa[i] + sb[i];
    if (sum < SUM_LO || sum > SUM_HI) continue;
    const last = runs.at(-1);
    if (last && i - last.i1 <= 3) last.i1 = i; else runs.push({ i0: i, i1: i });
  }
  return runs.map((r) => ({ ...r, t0: d.t[r.i0], t1: d.t[r.i1], v: { [a]: sa[r.i0], [b]: sb[r.i0] }, sum: sa[r.i0] + sb[r.i0], price: priceAt(bars, d.t[r.i0]) }));
}
const SHOW_KEY = 'tp.fxc.show';
const loadOff = () => { try { const v = JSON.parse(localStorage.getItem(SHOW_KEY) || 'null'); if (Array.isArray(v) && v.some((c) => ORDER.includes(c))) return ORDER.filter((c) => !v.includes(c)); } catch { /* storage blocked */ } return []; };
const saveOff = (off) => { try { localStorage.setItem(SHOW_KEY, JSON.stringify(ORDER.filter((c) => !off.includes(c)))); } catch { /* storage blocked */ } };
const dayLabel = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const hm = (x) => new Date(x).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const span = (z) => (z.t1 > z.t0 ? `${hm(z.t0)}–${hm(z.t1)}` : hm(z.t0));

const niceStep = (span) => { const raw = span / 6, p = 10 ** Math.floor(Math.log10(raw || 1)), m = raw / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; };
const sign = (v, dp = 2) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(dp)}`);

/** The chart: the feed's strength lines, session bands, labels at the line ends, crosshair readout */
function Lines({ data, off, hl, setHl, height, zones = [], pair = null }) {
  const wrap = useRef(null);
  const [w, setW] = useState(900);
  const [hover, setHover] = useState(null);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setW(Math.max(320, e.contentRect.width))); if (wrap.current) ro.observe(wrap.current); return () => ro.disconnect(); }, []);
  const { t, series } = data;
  const breaks = data.breaks?.length ? data.breaks : [0];
  const ccys = ORDER.filter((c) => series[c] && !off.includes(c));
  const n = t.length;
  const padL = 46, padR = 92, padT = 44, padB = 26, H = height;
  const vals = ccys.flatMap((c) => series[c]).filter((v) => v != null);
  const m = Math.max(5, ...vals.map(Math.abs)) * 1.08;
  const step = niceStep(2 * m), lim = Math.ceil(m / step) * step;
  const t0 = t[0], t1 = t[n - 1];
  // trading time: points are evenly spaced, so nights and weekends take no room
  const X = (i) => padL + (i / Math.max(1, n - 1)) * (w - padL - padR);
  const Xt = (ti) => { if (ti <= t0) return X(0); if (ti >= t1) return X(n - 1); let lo = 0, hi = n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (t[mid] <= ti) lo = mid; else hi = mid; } return X(lo + (t[hi] > t[lo] ? (ti - t[lo]) / (t[hi] - t[lo]) : 0)); };
  const Y = (v) => padT + (1 - (v + lim) / (2 * lim)) * (H - padT - padB);
  const ticks = []; for (let v = -lim; v <= lim + 1e-9; v += step) ticks.push(+v.toFixed(6));
  const multi = breaks.length > 1;
  const dayEnd = (k) => (k + 1 < breaks.length ? breaks[k + 1] - 1 : n - 1);
  // time ticks inside a single day: round local hours about every 80px
  const xt = [];
  if (!multi) {
    const target = Math.max(3, Math.floor((w - padL - padR) / 80)), span = t1 - t0;
    const stepH = [1, 2, 3, 4, 6, 12].find((hh) => span / (hh * 3600e3) <= target) || 12;
    for (let x = Math.ceil(t0 / 3600e3) * 3600e3; x <= t1; x += 3600e3) if (new Date(x).getHours() % stepH === 0 && Xt(x) - X(0) > 34) xt.push(x);
  }
  const fmtT = (x) => new Date(x).toLocaleString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const fmtD = (x) => new Date(x).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const bands = useMemo(() => (!multi ? sessionBands(t0, t1) : []), [t0, t1, multi]); // eslint-disable-line
  // end labels: sorted by value, pushed apart so they never overlap
  const ends = ccys.filter((c) => series[c][n - 1] != null).map((c) => ({ c, v: series[c][n - 1] })).sort((a2, b2) => b2.v - a2.v);
  let lastY = -1e9; const placed = ends.map((e) => { let y = Y(e.v); if (y - lastY < 15) y = lastY + 15; lastY = y; return { ...e, y }; });
  const over = placed.length ? placed.at(-1).y - (H - padB + 4) : 0;
  if (over > 0) placed.forEach((p) => { p.y -= over; });
  // sum 29–31 boxes: around both lines over that stretch, label above (or below when there's no room)
  const taken = [];
  const boxes = ccys.length === 2 ? zones.map((z) => {
    let top = -Infinity, bot = Infinity;
    for (let i = z.i0; i <= z.i1; i++) for (const c of ccys) { const v = series[c][i]; if (v != null) { top = Math.max(top, v); bot = Math.min(bot, v); } }
    const x0 = Math.max(padL, X(z.i0) - 5), x1 = Math.min(w - padR, X(z.i1) + 5), y0 = Y(top) - 7, y1 = Y(bot) + 7;
    const lw = 164, lh = 48, lx = Math.min(Math.max(padL, (x0 + x1) / 2 - lw / 2), w - padR - lw);
    const ly = [y0 - 6 - lh, y1 + 6].find((y) => y >= padT - 6 && y + lh <= H - padB && !taken.some((r) => lx < r.x + lw && lx + lw > r.x && y < r.y + lh && y + lh > r.y));
    if (ly != null) taken.push({ x: lx, y: ly });
    return { z, x0, x1, y0, y1, lx, ly, lw, lh };
  }) : [];
  // one path per day: each day starts again from 0 at the roll
  const isBreak = new Set(breaks);
  const path = (c) => series[c].map((v, i) => (v == null ? null : `${i === 0 || isBreak.has(i) ? 'M' : 'L'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`)).filter(Boolean).join(' ');
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect(), x = e.clientX - r.left;
    if (x < padL || x > w - padR) return setHover(null);
    const i = Math.max(0, Math.min(n - 1, Math.round(((x - padL) / (w - padL - padR)) * (n - 1))));
    setHover({ i, x, y: e.clientY - r.top });
  };
  const hi0 = hover?.i;
  const rows = hi0 != null ? ccys.map((c) => [c, series[c][hi0]]).sort((a, b) => (b[1] ?? -1e9) - (a[1] ?? -1e9)) : [];
  return (
    <div ref={wrap} className="t-csm" style={{ height: H }}>
      <svg width={w} height={H} onMouseMove={move} onMouseLeave={() => setHover(null)} role="img" aria-label="Currency strength today">
        <defs>{ccys.map((c) => <filter key={c} id={`glow-${c}`} x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation="2.2" /></filter>)}</defs>
        {bands.map((b) => { const row = b.row, y = 6 + row * 18; return <g key={`${b.name}${b.s}`}>
          <rect x={Xt(b.s)} y={padT} width={Math.max(0, Xt(b.e) - Xt(b.s))} height={H - padT - padB} fill={b.col} opacity={0.05} />
          <rect x={Xt(b.s)} y={y + 10} width={Math.max(0, Xt(b.e) - Xt(b.s))} height={3} rx={1.5} fill={b.col} opacity={0.8} />
          <text x={Xt(b.s) + 2} y={y + 7} fontSize="10" fill={b.col} fontWeight="700">{b.name}</text>
        </g>; })}
        {ticks.map((v) => <g key={v}><line x1={padL} x2={w - padR} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? 'var(--text2)' : 'var(--t-grid)'} strokeWidth={v === 0 ? 1.2 : 1} strokeDasharray={v === 0 ? undefined : '2 4'} opacity={v === 0 ? 0.55 : 1} /><text x={padL - 8} y={Y(v) + 3.5} fontSize="10.5" textAnchor="end" fill="var(--muted)" fontFamily="var(--mono)">{v > 0 ? `+${v}` : v}</text></g>)}
        {xt.map((x) => <g key={x}><line x1={Xt(x)} x2={Xt(x)} y1={padT} y2={H - padB} stroke="var(--t-grid)" /><text x={Xt(x)} y={H - 8} fontSize="10.5" textAnchor="middle" fill="var(--muted)" fontFamily="var(--mono)">{fmtT(x)}</text></g>)}
        {!multi && <text x={padL} y={H - padB + 18} fontSize="10.5" fill="var(--text2)" fontFamily="var(--mono)" fontWeight="700">{fmtT(t0)}</text>}
        {multi && breaks.map((bi, k) => { const x0 = X(bi), x1 = X(dayEnd(k)), every = Math.max(1, Math.ceil(breaks.length / Math.max(2, Math.floor((w - padL - padR) / 70)))); return <g key={bi}>
          {k % 2 === 1 && <rect x={x0} y={padT} width={Math.max(0, x1 - x0)} height={H - padT - padB} fill="var(--t-grid)" opacity="0.55" />}
          <line x1={x0} x2={x0} y1={padT - 6} y2={H - padB} stroke="var(--text2)" strokeDasharray="2 3" opacity="0.45" />
          {k % every === 0 && <text x={x0 + 4} y={H - 8} fontSize="10.5" fill="var(--muted)" fontFamily="var(--mono)">{fmtD(data.days?.[k] ?? t[bi])}</text>}
          {k % every === 0 && <text x={x0 + 4} y={padT - 10} fontSize="9.5" fill="var(--dim)" fontFamily="var(--mono)">{fmtT(data.days?.[k] ?? t[bi])} · 0</text>}
        </g>; })}
        {boxes.map((b) => <rect key={`bx${b.z.i0}`} x={b.x0} y={b.y0} width={Math.max(10, b.x1 - b.x0)} height={Math.max(10, b.y1 - b.y0)} rx={5} fill="var(--text)" fillOpacity="0.06" stroke="var(--text)" strokeOpacity="0.6" strokeDasharray="4 3" pointerEvents="none" />)}
        {ccys.map((c) => { const dim = hl && hl !== c; return <g key={c} opacity={dim ? 0.18 : 1} style={{ transition: 'opacity .2s' }}>
          {!dim && hl === c && <path d={path(c)} fill="none" stroke={CCY_COL[c]} strokeWidth="6" opacity="0.35" filter={`url(#glow-${c})`} />}
          <path d={path(c)} pathLength={1} fill="none" stroke={CCY_COL[c]} strokeWidth={hl === c ? 2.8 : 1.9} strokeLinejoin="round" strokeLinecap="round" className="t-csm-line" />
          {series[c][n - 1] != null && <circle cx={X(n - 1)} cy={Y(series[c][n - 1])} r={hl === c ? 4.5 : 3} fill={CCY_COL[c]} className="t-csm-dot" />}
        </g>; })}
        {placed.map((p) => <g key={p.c} onMouseEnter={() => setHl(p.c)} onMouseLeave={() => setHl(null)} style={{ cursor: 'pointer' }} opacity={hl && hl !== p.c ? 0.35 : 1}>
          <line x1={X(n - 1) + 4} x2={w - padR + 6} y1={Y(p.v)} y2={p.y} stroke={CCY_COL[p.c]} strokeWidth="1" opacity="0.5" />
          <rect x={w - padR + 6} y={p.y - 7.5} width={padR - 8} height={15} rx={4} fill={CCY_COL[p.c]} />
          <text x={w - padR + 11} y={p.y + 4} fontSize="10.5" fill="#fff" fontWeight="800" fontFamily="var(--mono)">{p.c}</text>
          <text x={w - 6} y={p.y + 4} fontSize="10.5" fill="#fff" fontWeight="700" textAnchor="end" fontFamily="var(--mono)">{sign(p.v)}</text>
        </g>)}
        {boxes.filter((b) => b.ly != null).map((b) => { const [p, q] = pair ? [pair.base, pair.quote] : ccys; return <g key={`lb${b.z.i0}`} pointerEvents="none" className="t-csm-zone">
          <rect x={b.lx} y={b.ly} width={b.lw} height={b.lh} rx={7} fill="var(--panel)" stroke="var(--line2)" />
          <text x={b.lx + 8} y={b.ly + 14} fontSize="10.5" fontWeight="800" fill="var(--text)" fontFamily="var(--mono)">{span(b.z)} <tspan fill="var(--muted)" fontWeight="600">· sum {b.z.sum.toFixed(2)}</tspan></text>
          <text x={b.lx + 8} y={b.ly + 28} fontSize="10.5" fontFamily="var(--mono)"><tspan fill={CCY_COL[p]} fontWeight="800">{p}</tspan><tspan fill="var(--text2)"> {sign(b.z.v[p])}  </tspan><tspan fill={CCY_COL[q]} fontWeight="800">{q}</tspan><tspan fill="var(--text2)"> {sign(b.z.v[q])}</tspan></text>
          <text x={b.lx + 8} y={b.ly + 42} fontSize="10.5" fontFamily="var(--mono)" fill="var(--text2)"><tspan fontWeight="800" fill="var(--text)">{pair?.label}</tspan> {b.z.price != null ? b.z.price.toFixed(pair.dp) : 'price —'}</text>
        </g>; })}
        {hi0 != null && <g pointerEvents="none">
          <line x1={X(hi0)} x2={X(hi0)} y1={padT} y2={H - padB} stroke="var(--text2)" strokeDasharray="3 3" opacity="0.6" />
          {ccys.filter((c) => series[c][hi0] != null).map((c) => <circle key={c} cx={X(hi0)} cy={Y(series[c][hi0])} r={3.5} fill="var(--panel)" stroke={CCY_COL[c]} strokeWidth="2" />)}
        </g>}
      </svg>
      {hi0 != null && <div className="t-csm-tip" style={{ left: hover.x > w / 2 ? hover.x - 190 : hover.x + 16, top: Math.min(Math.max(8, hover.y - 90), H - 210) }}>
        <b>{new Date(t[hi0]).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{breaks.includes(hi0) ? ' · day starts' : ''}</b>
        {rows.map(([c, v]) => <div key={c}><i style={{ background: CCY_COL[c] }} /><span>{c}</span><em className={v > 0 ? 'up' : v < 0 ? 'dn' : ''}>{sign(v, 2)}</em></div>)}
        {rows.length === 2 && rows[0][1] != null && rows[1][1] != null && <div className="gap"><i /><span>Sum</span><em>{(rows[0][1] + rows[1][1]).toFixed(2)}</em></div>}
      </div>}
    </div>
  );
}

/** Currency-strength chart: today's values from currency-strength.com, drawn exactly as given */
export function StrengthMeter({ className = 'c12', compact = false }) {
  const { api } = useTerminal();
  const [off, setOff] = useState(loadOff); // currencies hidden; what's shown is remembered in this browser
  useEffect(() => { saveOff(off); }, [off]);
  const [hl, setHl] = useState(null);
  const [big, setBig] = useState(false);
  const [day, setDay] = useState(null); // null = today (live); otherwise a saved trade date
  const D = useDataset(day ? `fxs3:${day}` : 'fxs3', () => api.terminal.fxstrength(day || undefined), { ttl: day ? 30 * 60e3 : 60e3, deps: [day] });
  const DAYS = useDataset('fxsdays', () => api.terminal.fxdays(), { ttl: 10 * 60e3 });
  const liveDay = useRef(null); // today's trade date, so the list only offers earlier days
  if (!day && D.data?.day) liveDay.current = D.data.day;
  const pastDays = (DAYS.data?.days || []).filter((x) => x.day !== liveDay.current);
  useEffect(() => { const k = (e) => e.key === 'Escape' && setBig(false); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  const d = D.data;
  const shown = d ? ORDER.filter((c) => d.series?.[c] && !off.includes(c)) : [];
  const two = shown.length === 2 ? shown : null;
  const pair = two ? pairOf(two[0], two[1]) : null;
  const P = useDataset(pair ? `fxp5:${pair.sym}` : null, () => api.terminal.bars(pair.sym, '5m'), { ttl: 60e3, deps: [pair?.sym] });
  const zones = useMemo(() => (two ? sumZones(d, two, P.data?.bars) : []), [d, two?.join(), P.data]); // eslint-disable-line
  const rank = d ? ORDER.filter((c) => d.series?.[c]).map((c) => [c, d.last[c], d.mom1h?.[c]]).sort((a, b) => b[1] - a[1]) : [];
  const best = rank[0], worst = rank.at(-1);
  const height = big ? Math.max(420, window.innerHeight - 260) : compact ? 340 : 470;
  const body = (
    <>
      <div className="t-csm-legend">
        {ORDER.filter((c) => d?.series?.[c]).map((c) => <button key={c} className={cx(off.includes(c) && 'off')} onMouseEnter={() => setHl(c)} onMouseLeave={() => setHl(null)} onClick={() => setOff((o) => (o.includes(c) ? o.filter((x) => x !== c) : [...o, c]))}><i style={{ background: CCY_COL[c] }} />{c}</button>)}
        {off.length > 0 && <button className="all" onClick={() => setOff([])}><Eye size={12} /> Show all</button>}
      </div>
      <div className={cx('t-fxs', compact && 'compact')}>
        <div style={{ minWidth: 0 }}>{d && <Lines data={d} off={off} hl={hl} setHl={setHl} height={height} zones={zones} pair={pair} />}</div>
        {!compact && <div className="t-fxs-side">
          <div className="t-fxs-head"><span>{day ? 'Close' : 'Now'}</span><span>{day ? 'Day' : 'Today'}</span><span>Last hour</span></div>
          {rank.map(([c, v, m], i) => <div key={c} className={cx('t-fxs-row', off.includes(c) && 'off', hl === c && 'hl')} onMouseEnter={() => setHl(c)} onMouseLeave={() => setHl(null)} onClick={() => setOff((o) => (o.includes(c) ? o.filter((x) => x !== c) : [...o, c]))} title="Click to hide or show">
            <i style={{ background: CCY_COL[c] }} /><b>{c}</b><span className="t-dim">#{i + 1}</span>
            <em className={v > 0 ? 'up' : v < 0 ? 'dn' : ''}>{sign(v)}</em>
            <em className={m > 0 ? 'up' : m < 0 ? 'dn' : 't-dim'}>{m == null ? '—' : `${m > 0 ? '▲' : m < 0 ? '▼' : '•'} ${Math.abs(m).toFixed(1)}`}</em>
          </div>)}
          {best && worst && <div className="t-csm-pair"><span>Widest pairing now</span><b><i style={{ background: CCY_COL[best[0]] }} />{best[0]}<span>/</span><i style={{ background: CCY_COL[worst[0]] }} />{worst[0]}</b><em>{(best[1] - worst[1]).toFixed(2)} apart · long {best[0]}, short {worst[0]}</em></div>}
          {two ? <div className="t-csm-zones">
            <span>{two.join(' + ')} = {SUM_LO}–{SUM_HI} {day ? dayLabel(day) : 'today'}</span>
            {zones.length ? zones.map((z) => <div key={z.i0}><b>{span(z)}</b><em>{z.sum.toFixed(2)}</em><code>{pair.label} {z.price != null ? z.price.toFixed(pair.dp) : P.loading ? '…' : '—'}</code></div>)
              : <p>Their values haven't added up to {SUM_LO}–{SUM_HI} {day ? 'that day' : 'yet today'}.</p>}
          </div> : <div className="t-csm-zones hint">Show just two currencies (click the chips above to hide the others) to box the times their values add up to {SUM_LO}–{SUM_HI}, with the pair's price.</div>}
        </div>}
      </div>
      <div className="t-note">{day ? `Saved copy for ${dayLabel(day)}. ` : ''}Values straight from <a href="https://currency-strength.com/en/" target="_blank" rel="noreferrer">currency-strength.com</a>, drawn exactly as their feed gives them: every 5 minutes since the 17:00 New York close ({d?.days?.length ? new Date(d.days[0]).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '03:30'} your time; an hour earlier when New York is on summer time). The eight values always add up to 0: up means that currency is being bought against the others. Shaded bands are the Sydney, Tokyo, London and New York sessions. With exactly two currencies shown, dashed boxes mark when their two values add up to 29–31 (USD +20 and EUR +10 = 30), with the time, both values and the pair’s price from 5-minute bars (the last 5 days). Every day is saved to the database; pick an earlier day from the list. Your choice of currencies is remembered in this browser.{d?.stale ? ' Their site didn’t answer just now, so this is the last copy we got.' : ''}</div>
    </>
  );
  const panel = (
    <Panel className={big ? 'c12 t-csm-full' : className} title={`Currency strength · ${day ? dayLabel(day) : 'today'}${d?.days?.length ? ` from ${new Date(d.days[0]).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''}`} info="csm"
      right={<span className="t-row">{(pastDays.length > 0 || day) && <select className="t-sel" value={day || ''} onChange={(e) => setDay(e.target.value || null)} title="Saved days"><option value="">Today (live)</option>{pastDays.map((x) => <option key={x.day} value={x.day}>{dayLabel(x.day)}</option>)}</select>}<Fresh at={D.at} refreshing={D.refreshing} onRefresh={() => D.reload(true)} /><button className="t-btn sm" onClick={() => setBig((v) => !v)} title={big ? 'Exit full screen (Esc)' : 'Full screen'}>{big ? <Minimize2 size={12} /> : <Maximize2 size={12} />}</button></span>}>
      {D.loading && !d ? <Loading what="currency strength" /> : D.error && !d ? <Err msg={D.error} retry={() => D.reload(true)} /> : d && body}
    </Panel>
  );
  return big ? <><div className="t-csm-bg" onClick={() => setBig(false)} />{panel}</> : panel;
}
