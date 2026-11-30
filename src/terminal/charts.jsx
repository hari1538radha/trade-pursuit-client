import { useEffect, useMemo, useRef, useState } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { X, Maximize2, LineChart as LineIcon, Gauge } from 'lucide-react';
import { useTerminal, useDataset } from './live.jsx';
import { useApp } from '../store/AppContext.jsx';
import { Info, Loading, Err, Chg, fmt, fmtBig, cx, AnimNum, Age, Pill } from './ui.jsx';
import { sma, ema, mean, sd, volumeProfile } from './calc.js';
import { ichimoku } from '../lib/ichimoku.js';

const isT = (x) => typeof x === 'number';
const lbl = (x, intraday) => (isT(x) ? new Date(x).toLocaleString('en-GB', intraday ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: '2-digit' }) : new Date(x + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' }));

/**
 * Candles with volume, moving averages, Bollinger bands, VWAP, Ichimoku, a volume profile,
 * swing labels, reference levels and extra lines, plus a crosshair readout.
 * bars: [[ymd or ms, o, h, l, c, v]] (the full history: indicators use all of it)
 * visible: how many of the last bars to show (default all)
 * overlays: [{ values (aligned to bars), color, dash, label }]
 */
export function CandleChart({ bars: all, visible, show = {}, height = 380, swings = [], levels = [], overlays = [], compact = false, vpBins = 48 }) {
  const wrap = useRef(null);
  const [w, setW] = useState(800);
  const [hover, setHover] = useState(null);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width))); if (wrap.current) ro.observe(wrap.current); return () => ro.disconnect(); }, []);
  const N = all.length, n = Math.min(N, visible || N), from = N - n;
  const view = all.slice(from);
  const c = all.map((b) => b[4]);
  const ind = useMemo(() => ({
    s20: show.ma ? sma(c, 20) : null, s50: show.ma ? sma(c, 50) : null, s200: show.ma ? sma(c, 200) : null, e9: show.ema ? ema(c, 9) : null, e21: show.ema ? ema(c, 21) : null,
    bb: show.bb ? (() => { const m = sma(c, 20); return m.map((v, i) => { if (v == null) return null; const s = sd(c.slice(i - 19, i + 1)) * Math.sqrt(19 / 20); return [v + 2 * s, v - 2 * s]; }); })() : null,
    vw: show.vwap ? (() => { let pv = 0, vv = 0; return all.map((b, i) => { if (i < from) return null; const tp = (b[2] + b[3] + b[4]) / 3; pv += tp * b[5]; vv += b[5]; return vv ? pv / vv : tp; }); })() : null,
    ichi: show.ichi && N > 60 ? ichimoku(all) : null,
    vp: show.vp ? volumeProfile(view, vpBins) : null,
  }), [all, from, show.ma, show.ema, show.bb, show.vwap, show.ichi, show.vp, vpBins]); // eslint-disable-line
  if (!n) return <div ref={wrap} className="t-dim">No data</div>;
  const ahead = ind.ichi ? ind.ichi.shift : 0, S = n + ahead; // extra slots to draw the cloud into the future
  const sl = (arr) => arr.slice(from, from + S); // series slice for the visible window (+ future)
  const VH = show.volume === false || compact ? 0 : Math.round(height * 0.17), H = height - VH, padR = compact ? 62 : 68, padT = 8, padB = 18;
  const vals = [...view.map((b) => b[2]), ...view.map((b) => b[3]), ...(ind.bb ? ind.bb.slice(from).filter(Boolean).flat() : []), ...(ind.ichi ? [...sl(ind.ichi.spanA), ...sl(ind.ichi.spanB), ...sl(ind.ichi.kijun)].filter((v) => v != null) : [])];
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const Y = (v) => padT + (1 - (v - lo) / (hi - lo || 1)) * (H - padT - padB);
  const cw = (w - padR) / S, X = (i) => i * cw + cw / 2;
  const vmax = Math.max(...view.map((b) => b[5])) || 1;
  const pl = (arr) => arr.map((v, i) => (v == null ? null : `${X(i).toFixed(1)},${Y(v).toFixed(1)}`)).filter(Boolean).join(' ');
  const intraday = isT(view[0][0]);
  const ticks = 5, yt = Array.from({ length: ticks }, (_, k) => lo + ((hi - lo) * k) / (ticks - 1));
  const xt = Array.from({ length: compact ? 3 : 6 }, (_, k) => Math.round((k * (n - 1)) / (compact ? 2 : 5)));
  const hb = hover != null && hover < n ? view[hover] : view[n - 1];
  const hi0 = hover != null && hover < n ? hover : n - 1;
  const prev = hi0 > 0 ? view[hi0 - 1][4] : view[0][1];
  const move = (e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / cw))); setHover(i); };
  const up = 'var(--t-up)', dn = 'var(--t-dn)';
  const I = ind.ichi;
  const cloud = I ? (() => { const A = sl(I.spanA), B = sl(I.spanB), out = []; for (let i = 0; i < S - 1; i++) { if (A[i] == null || B[i] == null || A[i + 1] == null || B[i + 1] == null) continue; out.push(<polygon key={i} points={`${X(i)},${Y(A[i])} ${X(i + 1)},${Y(A[i + 1])} ${X(i + 1)},${Y(B[i + 1])} ${X(i)},${Y(B[i])}`} fill={A[i] >= B[i] ? 'var(--t-up)' : 'var(--t-dn)'} opacity={0.13} />); } return out; })() : null;
  const vp = ind.vp, vpW = (w - padR) * 0.22, vpMax = vp ? Math.max(...vp.bins.map((b) => b.v)) : 1, vpStep = vp && vp.bins.length > 1 ? Math.abs(Y(vp.bins[1].price) - Y(vp.bins[0].price)) : 0;
  const lastC = view[n - 1][4], tagCol = lastC >= view[0][4] ? up : dn;
  return (
    <div ref={wrap} style={{ width: '100%', position: 'relative' }}>
      {!compact && <div className="t-ohlc mono">
        <span>{lbl(hb[0], intraday)}</span><span>O <b>{fmt(hb[1])}</b></span><span>H <b>{fmt(hb[2])}</b></span><span>L <b>{fmt(hb[3])}</b></span><span>C <b>{fmt(hb[4])}</b></span><Chg v={(hb[4] / prev - 1) * 100} /><span>Vol {hb[5] ? fmtBig(hb[5]) : '—'}</span>
        {I && I.tenkan[from + hi0] != null && <span className="t-ichi-read">Tenkan <b style={{ color: 'var(--ichi-t)' }}>{fmt(I.tenkan[from + hi0])}</b> Kijun <b style={{ color: 'var(--ichi-k)' }}>{fmt(I.kijun[from + hi0])}</b></span>}
      </div>}
      <svg width={w} height={height} style={{ display: 'block', cursor: 'crosshair' }} onMouseMove={move} onMouseLeave={() => setHover(null)}>
        {yt.map((v) => <g key={v}><line x1={0} x2={w - padR} y1={Y(v)} y2={Y(v)} stroke="var(--t-grid)" /><text x={w - padR + 4} y={Y(v) + 3} fontSize="10" fill="var(--muted)" fontFamily="var(--mono)">{fmt(v)}</text></g>)}
        {xt.map((i) => <text key={i} x={Math.min(w - padR - 30, Math.max(0, X(i) - 22))} y={H - 4} fontSize="9.5" fill="var(--muted)" fontFamily="var(--mono)">{lbl(view[i][0], intraday)}</text>)}
        {ahead > 0 && <rect x={X(n - 1) + cw / 2} y={padT} width={ahead * cw} height={H - padT - padB} fill="var(--t-grid)" opacity="0.35" />}
        {vp && <g opacity="0.9">{vp.bins.map((b) => <rect key={b.price} x={w - padR - (b.v / vpMax) * vpW} y={Y(b.price) - vpStep / 2 + 0.5} width={(b.v / vpMax) * vpW} height={Math.max(1, vpStep - 1)} fill={Math.abs(b.price - vp.poc) < 1e-9 ? 'var(--t-amber)' : b.inValue ? 'var(--t-cyan)' : 'var(--muted)'} opacity={Math.abs(b.price - vp.poc) < 1e-9 ? 0.55 : b.inValue ? 0.28 : 0.16} />)}
          <line x1={0} x2={w - padR} y1={Y(vp.poc)} y2={Y(vp.poc)} stroke="var(--t-amber)" strokeDasharray="2 3" opacity="0.8" /><text x={4} y={Y(vp.poc) - 3} fontSize="9.5" fill="var(--t-amber)" fontFamily="var(--mono)">POC {fmt(vp.poc)}</text>
          {[['VAH', vp.vah], ['VAL', vp.val]].map(([l, v]) => <g key={l}><line x1={0} x2={w - padR} y1={Y(v)} y2={Y(v)} stroke="var(--t-cyan)" strokeDasharray="1 4" opacity="0.7" /><text x={4} y={Y(v) - 3} fontSize="9" fill="var(--t-cyan)" fontFamily="var(--mono)">{l}</text></g>)}</g>}
        {cloud}
        {levels.filter(([, v]) => v != null && v >= lo && v <= hi).map(([l, v]) => <g key={l}><line x1={0} x2={w - padR} y1={Y(v)} y2={Y(v)} stroke="var(--t-cyan)" strokeDasharray="3 4" opacity="0.7" /><text x={w - padR + 4} y={Y(v) - 2} fontSize="9.5" fill="var(--t-cyan)" fontFamily="var(--mono)">{l}</text></g>)}
        {ind.bb && <polygon points={[...ind.bb.slice(from).map((b, i) => (b ? `${X(i)},${Y(b[0])}` : null)).filter(Boolean), ...ind.bb.slice(from).map((b, i) => (b ? `${X(i)},${Y(b[1])}` : null)).filter(Boolean).reverse()].join(' ')} fill="var(--t-cyan-soft)" stroke="var(--t-cyan)" strokeOpacity="0.35" />}
        {view.map((b, i) => { const isUp = b[4] >= b[1], col = isUp ? up : dn; return <g key={i}><line x1={X(i)} x2={X(i)} y1={Y(b[2])} y2={Y(b[3])} stroke={col} /><rect x={X(i) - Math.max(0.5, cw * 0.32)} width={Math.max(1, cw * 0.64)} y={Y(Math.max(b[1], b[4]))} height={Math.max(1, Math.abs(Y(b[1]) - Y(b[4])))} fill={col} rx={cw > 6 ? 1 : 0} />{VH > 0 && <rect x={X(i) - Math.max(0.5, cw * 0.32)} width={Math.max(1, cw * 0.64)} y={height - (b[5] / vmax) * (VH - 4)} height={(b[5] / vmax) * (VH - 4)} fill={col} opacity="0.3" />}</g>; })}
        {ind.s20 && <polyline points={pl(ind.s20.slice(from))} fill="none" stroke="var(--t-amber)" strokeWidth="1.2" />}
        {ind.s50 && <polyline points={pl(ind.s50.slice(from))} fill="none" stroke="var(--t-cyan)" strokeWidth="1.3" />}
        {ind.s200 && <polyline points={pl(ind.s200.slice(from))} fill="none" stroke="var(--t-violet)" strokeWidth="1.5" />}
        {ind.e9 && <polyline points={pl(ind.e9.slice(from))} fill="none" stroke="#f59e0b" strokeWidth="1" strokeDasharray="2 2" />}
        {ind.e21 && <polyline points={pl(ind.e21.slice(from))} fill="none" stroke="#14b8a6" strokeWidth="1" strokeDasharray="2 2" />}
        {ind.vw && <polyline points={pl(ind.vw.slice(from))} fill="none" stroke="var(--text)" strokeWidth="1" strokeDasharray="5 3" opacity="0.6" />}
        {I && <>
          <polyline points={pl(sl(I.spanA))} fill="none" stroke="var(--t-up)" strokeWidth="0.9" opacity="0.7" />
          <polyline points={pl(sl(I.spanB))} fill="none" stroke="var(--t-dn)" strokeWidth="0.9" opacity="0.7" />
          <polyline points={pl(I.tenkan.slice(from))} fill="none" stroke="var(--ichi-t)" strokeWidth="1.3" />
          <polyline points={pl(I.kijun.slice(from))} fill="none" stroke="var(--ichi-k)" strokeWidth="1.5" />
          <polyline points={pl(I.chikou.slice(from))} fill="none" stroke="var(--t-violet)" strokeWidth="1" opacity="0.75" />
        </>}
        {overlays.map((o) => <polyline key={o.label} points={pl(o.values.slice(from))} fill="none" stroke={o.color || 'var(--text)'} strokeWidth={o.width || 1.1} strokeDasharray={o.dash} opacity={o.opacity ?? 0.8} />)}
        {swings.map((s) => s.i >= from && s.i < N && <text key={`${s.i}${s.type}`} x={X(s.i - from)} y={s.type === 'H' ? Y(s.price) - 5 : Y(s.price) + 12} fontSize="9.5" textAnchor="middle" fill={/HH|HL/.test(s.label) ? up : /LH|LL/.test(s.label) ? dn : 'var(--muted)'} fontFamily="var(--mono)">{s.label}</text>)}
        <g><line x1={0} x2={w - padR} y1={Y(lastC)} y2={Y(lastC)} stroke={tagCol} strokeDasharray="2 3" opacity="0.6" /><rect x={w - padR + 1} y={Y(lastC) - 8} width={padR - 2} height={16} rx="3" fill={tagCol} /><text x={w - padR + 5} y={Y(lastC) + 4} fontSize="10" fill="#fff" fontFamily="var(--mono)" fontWeight="700">{fmt(lastC)}</text></g>
        {hover != null && <g pointerEvents="none"><line x1={X(hover)} x2={X(hover)} y1={0} y2={height} stroke="var(--muted)" strokeDasharray="3 3" /><line x1={0} x2={w - padR} y1={Y(view[hover][4])} y2={Y(view[hover][4])} stroke="var(--muted)" strokeDasharray="3 3" /></g>}
      </svg>
      {!compact && <div className="t-row t-legend-row">{show.ma && <><span style={{ color: 'var(--t-amber)' }}>— SMA 20</span><span style={{ color: 'var(--t-cyan)' }}>— SMA 50</span><span style={{ color: 'var(--t-violet)' }}>— SMA 200</span></>}{show.ema && <><span style={{ color: '#f59e0b' }}>··· EMA 9</span><span style={{ color: '#14b8a6' }}>··· EMA 21</span></>}{show.bb && <span style={{ color: 'var(--t-cyan)' }}>▒ Bollinger 20, 2σ</span>}{show.vwap && <span>- - VWAP (visible range)</span>}{I && <><span style={{ color: 'var(--ichi-t)' }}>— Tenkan 9</span><span style={{ color: 'var(--ichi-k)' }}>— Kijun 26</span><span style={{ color: 'var(--t-up)' }}>▒ cloud (Span A/B, 26 ahead)</span><span style={{ color: 'var(--t-violet)' }}>— Chikou</span><Info k="ichimoku" /></>}{vp && <span style={{ color: 'var(--t-amber)' }}>▮ volume profile of the visible bars (POC, value area)</span>}{overlays.map((o) => <span key={o.label} style={{ color: o.color }}>{o.dash ? '- -' : '—'} {o.label}</span>)}</div>}
    </div>
  );
}

export const INTERVALS = [
  { k: '15m', label: '15m', ranges: [['1D', 26], ['5D', 999]] },
  { k: '1h', label: '1H', ranges: [['1W', 40], ['1M', 160], ['3M', 480], ['6M', 999]] },
  { k: '4h', label: '4H', ranges: [['1M', 44], ['3M', 130], ['6M', 260], ['1Y', 999]] },
  { k: '1d', label: 'D', ranges: [['3M', 63], ['6M', 126], ['1Y', 252], ['3Y', 756], ['5Y', 1260]] },
  { k: '1wk', label: 'W', ranges: [['2Y', 104], ['5Y', 260], ['10Y', 520], ['20Y', 1040]] },
];

/** Price chart for any symbol: 15-minute to weekly candles, indicators, live last price */
export function SymbolChart({ symbol, height = 420, compact = false, defaultInterval = '1d', defaultRange, controls = true, defaultShow }) {
  const { api, quotes } = useTerminal();
  const [iv, setIv] = useState(defaultInterval);
  const meta = INTERVALS.find((x) => x.k === iv) || INTERVALS[3];
  const [rg, setRg] = useState(defaultRange || (iv === '1d' ? '1Y' : meta.ranges[Math.min(1, meta.ranges.length - 1)][0]));
  useEffect(() => { const m = INTERVALS.find((x) => x.k === iv); if (!m.ranges.some((r) => r[0] === rg)) setRg(m.ranges[Math.min(1, m.ranges.length - 1)][0]); }, [iv]); // eslint-disable-line
  const [show, setShow] = useState(() => ({ ma: !compact, ema: false, bb: false, vwap: false, ichi: false, vp: false, volume: true, ...defaultShow }));
  const B = useDataset(`bars:${symbol}:${iv}`, () => api.terminal.bars(symbol, iv, iv === '1d' ? 5 : undefined), { ttl: iv === '15m' ? 60e3 : 5 * 60e3, deps: [symbol, iv], refresh: true });
  const live = quotes.get(symbol);
  const bars = useMemo(() => {
    const b = B.data?.bars; if (!b?.length) return null;
    if (live?.p && iv !== '1wk') { const l = b.at(-1); return [...b.slice(0, -1), [l[0], l[1], Math.max(l[2], live.p), Math.min(l[3], live.p), live.p, l[5]]]; }
    return b;
  }, [B.data, live?.p, iv]); // eslint-disable-line
  const visible = (meta.ranges.find((r) => r[0] === rg) || meta.ranges.at(-1))[1];
  return (
    <div>
      {controls && <div className="t-row" style={{ marginBottom: 6, justifyContent: 'space-between' }}>
        <div className="t-row">
          <div className="t-seg">{INTERVALS.map((x) => <button key={x.k} className={cx(iv === x.k && 'on')} onClick={() => setIv(x.k)}>{x.label}</button>)}</div>
          <div className="t-seg">{meta.ranges.map(([r]) => <button key={r} className={cx(rg === r && 'on')} onClick={() => setRg(r)}>{r}</button>)}</div>
        </div>
        {!compact && <div className="t-seg">{[['ma', 'SMA'], ['ema', 'EMA'], ['bb', 'BB'], ['vwap', 'VWAP'], ['ichi', 'ICHIMOKU'], ['vp', 'VOL PROFILE'], ['volume', 'VOL']].map(([k, l]) => <button key={k} className={cx(show[k] && 'on')} onClick={() => setShow((x) => ({ ...x, [k]: !x[k] }))}>{l}</button>)}</div>}
      </div>}
      {B.loading && !B.data ? <Loading what={`${symbol} ${meta.label} chart`} /> : B.error && !B.data ? <Err msg={B.error} retry={() => B.reload(true)} /> : bars && <CandleChart bars={bars} visible={visible} show={show} height={height} compact={compact} />}
    </div>
  );
}

/** Slide-in drawer: a full chart for a symbol, or the history of an economic series */
export function Drawer() {
  const { drawer, closeDrawer, quotes, go } = useTerminal();
  const { can } = useApp();
  useEffect(() => { const k = (e) => e.key === 'Escape' && closeDrawer(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [closeDrawer]);
  if (!drawer) return null;
  if (drawer.series) return <SeriesDrawer d={drawer} onClose={closeDrawer} />;
  const s = drawer.symbol, q = quotes.get(s);
  return (
    <>
      <div className="t-drawer-bg" onClick={closeDrawer} />
      <aside className="t-drawer" role="dialog" aria-label={`${s} chart`}>
        <header>
          <div>
            <div className="t-pt">{s}</div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{drawer.name || q?.n || s}</div>
          </div>
          {q && <div className="t-row" style={{ gap: 10, alignItems: 'baseline' }}><span className="t-big" style={{ fontSize: 22 }}><AnimNum v={q.p} /></span><Chg v={q.chp} /><Age t={q.t} /></div>}
          <span style={{ marginLeft: 'auto' }} className="t-row">
            {can('terminal:EQ') && <button className="t-btn sm" onClick={() => { closeDrawer(); go('EQ', s); }}><Maximize2 size={12} /> Full analysis</button>}
            {can('terminal:SCORE') && <button className="t-btn sm" onClick={() => { closeDrawer(); go('SCORE', s); }}><Gauge size={12} /> Score</button>}
            {can('terminal:CHART') && <button className="t-btn sm" onClick={() => { try { const k = 'tp.term.wall'; const cur = JSON.parse(localStorage.getItem(k) || 'null') || []; if (!cur.includes(s)) localStorage.setItem(k, JSON.stringify([s, ...cur].slice(0, 9))); } catch { /* ignore */ } closeDrawer(); go('CHART'); }}><LineIcon size={12} /> Add to chart wall</button>}
            <button className="t-icon" onClick={closeDrawer} aria-label="Close"><X size={18} /></button>
          </span>
        </header>
        <div className="t-dbody"><SymbolChart symbol={s} height={Math.max(360, Math.min(560, window.innerHeight - 220))} /></div>
      </aside>
    </>
  );
}

function SeriesDrawer({ d, onClose }) {
  const [rg, setRg] = useState('10Y');
  const pts = d.series.points || [];
  const years = { '2Y': 2, '5Y': 5, '10Y': 10, ALL: 99 }[rg];
  const from = new Date(Date.now() - years * 365.25 * 864e5).toISOString().slice(0, 10);
  const data = pts.filter((p) => p[0] >= from).map(([x, v]) => ({ d: x, v }));
  const vals = data.map((x) => x.v), m = mean(vals), s = sd(vals), last = vals.at(-1);
  return (
    <>
      <div className="t-drawer-bg" onClick={onClose} />
      <aside className="t-drawer" role="dialog" aria-label={d.name}>
        <header>
          <div><div className="t-pt">{d.id}<Info k={d.id} /></div><div style={{ fontSize: 16, fontWeight: 700 }}>{d.name}</div></div>
          <span className="t-big" style={{ fontSize: 22 }}>{fmt(last, 2)}{d.unit === '%' ? '%' : ''}</span>
          <span style={{ marginLeft: 'auto' }} className="t-row"><div className="t-seg">{['2Y', '5Y', '10Y', 'ALL'].map((r) => <button key={r} className={cx(rg === r && 'on')} onClick={() => setRg(r)}>{r}</button>)}</div><button className="t-icon" onClick={onClose} aria-label="Close"><X size={18} /></button></span>
        </header>
        <div className="t-dbody">
          <div style={{ height: 380 }}><ResponsiveContainer><AreaChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <defs><linearGradient id="sgrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--t-amber)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--t-amber)" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10.5, fill: 'var(--muted)' }} minTickGap={50} tickFormatter={(x) => (years <= 2 ? x.slice(0, 7) : x.slice(0, 4))} /><YAxis domain={['auto', 'auto']} tick={{ fontSize: 10.5, fill: 'var(--muted)' }} width={50} />
            <Tooltip contentStyle={{ background: 'var(--t-tip)', border: '1px solid var(--line2)', borderRadius: 8, fontSize: 12 }} formatter={(v) => [fmt(v, 2), d.name]} />
            {m != null && <ReferenceLine y={m} stroke="var(--dim)" strokeDasharray="4 4" label={{ value: 'average', fill: 'var(--muted)', fontSize: 10, position: 'insideTopLeft' }} />}
            <Area dataKey="v" stroke="var(--t-amber)" strokeWidth={1.8} fill="url(#sgrad)" isAnimationActive animationDuration={700} />
          </AreaChart></ResponsiveContainer></div>
          <div className="t-row" style={{ gap: 18, marginTop: 8 }}>
            <Pill tone="cy">{d.show === 'yoy' ? '% change on a year' : d.show === 'diff' ? 'change on the previous reading' : 'level'}</Pill>
            <span className="t-mut">Average over the window {fmt(m, 2)} · now {s ? `${((last - m) / s).toFixed(2)}σ from it` : '—'} · {data.length} readings · source FRED</span>
          </div>
          <table className="t-tbl" style={{ marginTop: 10 }}><thead><tr><th>Date</th><th>Value</th><th>Change</th></tr></thead><tbody>{data.slice(-12).reverse().map((x, i, a) => <tr key={x.d}><td className="txt">{x.d}</td><td>{fmt(x.v, 2)}</td><td>{a[i + 1] ? <Chg v={x.v - a[i + 1].v} suffix="" /> : '—'}</td></tr>)}</tbody></table>
        </div>
      </aside>
    </>
  );
}
