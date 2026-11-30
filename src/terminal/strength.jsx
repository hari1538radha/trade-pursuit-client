import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Eye } from 'lucide-react';
import { useTerminal, useDataset } from './live.jsx';
import { Panel, Loading, Err, Fresh, cx } from './ui.jsx';

// Same colours as the usual currency-strength meters
export const CCY_COL = { USD: '#f59e0b', EUR: '#ef4444', JPY: '#38bdf8', GBP: '#22c55e', AUD: '#2563eb', CHF: '#a16207', CAD: '#a855f7', NZD: '#ec4899' };
const ORDER = ['USD', 'EUR', 'JPY', 'GBP', 'AUD', 'CHF', 'CAD', 'NZD'];
const WINS = [['1d', 'TODAY', 'Today, 15-minute bars'], ['5d', '5 DAYS', 'Last 5 trading days, 15-minute bars'], ['1mo', '1 MONTH', 'Last 22 trading days, hourly bars'], ['3mo', '3 MONTHS', 'Last 65 trading days, hourly bars']];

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
const niceStep = (span) => { const raw = span / 6, p = 10 ** Math.floor(Math.log10(raw || 1)), m = raw / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; };
const sign = (v, dp = 1) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(dp)}`);

/** The chart: cumulative strength lines, session bands, labels at the line ends, crosshair readout */
function Lines({ data, off, hl, setHl, height }) {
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
  const ends = ccys.map((c) => ({ c, v: series[c][n - 1] })).sort((a2, b2) => b2.v - a2.v);
  let lastY = -1e9; const placed = ends.map((e) => { let y = Y(e.v); if (y - lastY < 15) y = lastY + 15; lastY = y; return { ...e, y }; });
  const over = placed.length ? placed.at(-1).y - (H - padB + 4) : 0;
  if (over > 0) placed.forEach((p) => { p.y -= over; });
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
  const rows = hi0 != null ? ccys.map((c) => [c, series[c][hi0]]).sort((a, b) => b[1] - a[1]) : [];
  return (
    <div ref={wrap} className="t-csm" style={{ height: H }}>
      <svg width={w} height={H} onMouseMove={move} onMouseLeave={() => setHover(null)} role="img" aria-label="Cumulative currency strength">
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
        {ccys.map((c) => { const dim = hl && hl !== c; return <g key={c} opacity={dim ? 0.18 : 1} style={{ transition: 'opacity .2s' }}>
          {!dim && hl === c && <path d={path(c)} fill="none" stroke={CCY_COL[c]} strokeWidth="6" opacity="0.35" filter={`url(#glow-${c})`} />}
          <path d={path(c)} pathLength={1} fill="none" stroke={CCY_COL[c]} strokeWidth={hl === c ? 2.8 : 1.9} strokeLinejoin="round" strokeLinecap="round" className="t-csm-line" />
          <circle cx={X(n - 1)} cy={Y(series[c][n - 1])} r={hl === c ? 4.5 : 3} fill={CCY_COL[c]} className="t-csm-dot" />
        </g>; })}
        {placed.map((p) => <g key={p.c} onMouseEnter={() => setHl(p.c)} onMouseLeave={() => setHl(null)} style={{ cursor: 'pointer' }} opacity={hl && hl !== p.c ? 0.35 : 1}>
          <line x1={X(n - 1) + 4} x2={w - padR + 6} y1={Y(p.v)} y2={p.y} stroke={CCY_COL[p.c]} strokeWidth="1" opacity="0.5" />
          <rect x={w - padR + 6} y={p.y - 7.5} width={padR - 8} height={15} rx={4} fill={CCY_COL[p.c]} />
          <text x={w - padR + 11} y={p.y + 4} fontSize="10.5" fill="#fff" fontWeight="800" fontFamily="var(--mono)">{p.c}</text>
          <text x={w - 6} y={p.y + 4} fontSize="10.5" fill="#fff" fontWeight="700" textAnchor="end" fontFamily="var(--mono)">{sign(p.v)}</text>
        </g>)}
        {hi0 != null && <g pointerEvents="none">
          <line x1={X(hi0)} x2={X(hi0)} y1={padT} y2={H - padB} stroke="var(--text2)" strokeDasharray="3 3" opacity="0.6" />
          {ccys.map((c) => <circle key={c} cx={X(hi0)} cy={Y(series[c][hi0])} r={3.5} fill="var(--panel)" stroke={CCY_COL[c]} strokeWidth="2" />)}
        </g>}
      </svg>
      {hi0 != null && <div className="t-csm-tip" style={{ left: hover.x > w / 2 ? hover.x - 190 : hover.x + 16, top: Math.min(Math.max(8, hover.y - 90), H - 210) }}>
        <b>{new Date(t[hi0]).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{breaks.includes(hi0) ? ' · day starts' : ''}</b>
        {rows.map(([c, v]) => <div key={c}><i style={{ background: CCY_COL[c] }} /><span>{c}</span><em className={v > 0 ? 'up' : v < 0 ? 'dn' : ''}>{sign(v, 2)}</em></div>)}
      </div>}
    </div>
  );
}

/** Currency-strength meter: running total of each currency's moves against the other seven */
export function StrengthMeter({ className = 'c12', compact = false }) {
  const { api } = useTerminal();
  const [win, setWin] = useState('1d');
  const [off, setOff] = useState([]);
  const [hl, setHl] = useState(null);
  const [big, setBig] = useState(false);
  const D = useDataset(`fxs2:${win}`, () => api.terminal.fxstrength(win), { ttl: win === '1d' || win === '5d' ? 60e3 : 5 * 60e3, deps: [win] });
  useEffect(() => { const k = (e) => e.key === 'Escape' && setBig(false); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  const d = D.data;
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
        <div style={{ minWidth: 0 }}>{d && <Lines data={d} off={off} hl={hl} setHl={setHl} height={height} />}</div>
        {!compact && <div className="t-fxs-side">
          <div className="t-fxs-head"><span>Now</span><span>Total</span><span>Last hour</span></div>
          {rank.map(([c, v, m], i) => <div key={c} className={cx('t-fxs-row', off.includes(c) && 'off', hl === c && 'hl')} onMouseEnter={() => setHl(c)} onMouseLeave={() => setHl(null)} onClick={() => setOff((o) => (o.includes(c) ? o.filter((x) => x !== c) : [...o, c]))} title="Click to hide or show">
            <i style={{ background: CCY_COL[c] }} /><b>{c}</b><span className="t-dim">#{i + 1}</span>
            <em className={v > 0 ? 'up' : v < 0 ? 'dn' : ''}>{sign(v)}</em>
            <em className={m > 0 ? 'up' : m < 0 ? 'dn' : 't-dim'}>{m == null ? '—' : `${m > 0 ? '▲' : m < 0 ? '▼' : '•'} ${Math.abs(m).toFixed(1)}`}</em>
          </div>)}
          {best && worst && <div className="t-csm-pair"><span>Widest pairing now</span><b><i style={{ background: CCY_COL[best[0]] }} />{best[0]}<span>/</span><i style={{ background: CCY_COL[worst[0]] }} />{worst[0]}</b><em>{(best[1] - worst[1]).toFixed(1)} points apart · long {best[0]}, short {worst[0]}</em></div>}
        </div>}
      </div>
      <div className="t-note">{WINS.find((x) => x[0] === win)[2]}. <b>Every day starts at 0</b> for all eight currencies at the 17:00 New York roll ({d?.days?.length ? new Date(d.days.at(-1)).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '03:30'} your time{d?.days?.length ? '' : ' in winter'}; it moves an hour earlier when New York is on summer time). Through the day, each bar adds the currency’s average move against the other seven, so the line is that day’s <b>running total</b> in points (1 point = 0.01%); on multi-day views each day is its own segment from 0. Shaded bands are the Sydney, Tokyo, London and New York sessions. Built from the seven US-dollar pairs; free data can be delayed.</div>
    </>
  );
  const panel = (
    <Panel className={big ? 'c12 t-csm-full' : className} title="Currency strength · cumulative, resets daily" info="strength"
      right={<span className="t-row"><div className="t-seg">{WINS.map(([k, l]) => <button key={k} className={cx(win === k && 'on')} onClick={() => setWin(k)}>{l}</button>)}</div><Fresh at={D.at} refreshing={D.refreshing} onRefresh={() => D.reload(true)} /><button className="t-btn sm" onClick={() => setBig((v) => !v)} title={big ? 'Exit full screen (Esc)' : 'Full screen'}>{big ? <Minimize2 size={12} /> : <Maximize2 size={12} />}</button></span>}>
      {D.loading && !d ? <Loading what="currency strength" /> : D.error && !d ? <Err msg={D.error} retry={() => D.reload(true)} /> : d && body}
    </Panel>
  );
  return big ? <><div className="t-csm-bg" onClick={() => setBig(false)} />{panel}</> : panel;
}
