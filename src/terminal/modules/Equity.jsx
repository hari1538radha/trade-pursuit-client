import { useEffect, useMemo, useRef, useState } from 'react';
import { ResponsiveContainer, ComposedChart, Bar as RBar, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Loading, Err, Chg, Pill, fmt, fmtBig, cx, Age, DBar } from '../ui.jsx';
import { technicals, riskStats, betaCorr, fundamentalsView, sma, anchoredVwap } from '../calc.js';

export const benchFor = (sym) => (/\.(NS|BO)$|^\^(NSE|BSE|CNX|INDIAVIX)|NIFTY/.test(sym) ? '^NSEI' : /^\^|=F$|=X$|-USD$/.test(sym) ? '^GSPC' : 'SPY');
const TT = { contentStyle: { background: 'var(--t-tip)', border: '1px solid var(--line2)', borderRadius: 4, fontSize: 12 }, labelStyle: { color: 'var(--t-amber)' } };
const RANGES = [['6M', 126], ['1Y', 252], ['3Y', 756], ['10Y', 2520]];

/** Candles with moving averages, swing labels, VWAP from the last swing low, and volume */
function CandleChart({ bars, tech, show, n }) {
  const wrap = useRef(null);
  const [w, setW] = useState(900);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setW(Math.max(320, e.contentRect.width))); if (wrap.current) ro.observe(wrap.current); return () => ro.disconnect(); }, []);
  const c = bars.map((b) => b[4]);
  const ma = { s20: sma(c, 20), s50: sma(c, 50), s200: sma(c, 200) };
  const from = Math.max(0, bars.length - n), view = bars.slice(from);
  const H = 360, VH = 60, padR = 64, padT = 8;
  const lo = Math.min(...view.map((b) => b[3])), hi = Math.max(...view.map((b) => b[2]));
  const Y = (v) => padT + (1 - (v - lo) / (hi - lo || 1)) * (H - padT - 14);
  const cw = (w - padR) / view.length, X = (i) => i * cw + cw / 2;
  const vmax = Math.max(...view.map((b) => b[5])) || 1;
  const line = (arr) => arr.slice(from).map((v, i) => (v == null ? null : `${X(i).toFixed(1)},${Y(v).toFixed(1)}`)).filter(Boolean).join(' ');
  const sw = (tech.structure.swings || []).filter((s) => s.i >= from);
  const vw = show.vwap && tech.structure.lastLow ? bars.map((_, i) => (i >= tech.structure.lastLow.i ? anchoredVwap(bars.slice(0, i + 1), tech.structure.lastLow.i) : null)) : null;
  const ticks = 5, yt = Array.from({ length: ticks }, (_, k) => lo + ((hi - lo) * k) / (ticks - 1));
  const lv = show.levels ? [['PDH', tech.levels.pdh], ['PDL', tech.levels.pdl], ['PWH', tech.levels.pwh], ['PWL', tech.levels.pwl], ['POC', tech.vp?.poc]].filter(([, v]) => v != null && v >= lo && v <= hi) : [];
  return (
    <div ref={wrap} style={{ width: '100%' }}>
      <svg width={w} height={H + VH} style={{ display: 'block' }}>
        {yt.map((v) => <g key={v}><line x1={0} x2={w - padR} y1={Y(v)} y2={Y(v)} stroke="var(--t-grid)" /><text x={w - padR + 4} y={Y(v) + 3} fontSize="10" fill="var(--muted)" fontFamily="monospace">{fmt(v)}</text></g>)}
        {lv.map(([l, v]) => <g key={l}><line x1={0} x2={w - padR} y1={Y(v)} y2={Y(v)} stroke="var(--t-cyan)" strokeDasharray="3 4" opacity="0.6" /><text x={w - padR + 4} y={Y(v) - 2} fontSize="9.5" fill="var(--t-cyan)" fontFamily="monospace">{l}</text></g>)}
        {view.map((b, i) => { const up = b[4] >= b[1], col = up ? 'var(--t-up)' : 'var(--t-dn)'; return <g key={b[0]}><line x1={X(i)} x2={X(i)} y1={Y(b[2])} y2={Y(b[3])} stroke={col} /><rect x={X(i) - Math.max(0.5, cw * 0.32)} width={Math.max(1, cw * 0.64)} y={Y(Math.max(b[1], b[4]))} height={Math.max(1, Math.abs(Y(b[1]) - Y(b[4])))} fill={col} /><rect x={X(i) - Math.max(0.5, cw * 0.32)} width={Math.max(1, cw * 0.64)} y={H + VH - (b[5] / vmax) * (VH - 6)} height={(b[5] / vmax) * (VH - 6)} fill={col} opacity="0.35" /></g>; })}
        {show.ma && <><polyline points={line(ma.s20)} fill="none" stroke="var(--t-amber)" strokeWidth="1.1" /><polyline points={line(ma.s50)} fill="none" stroke="var(--t-cyan)" strokeWidth="1.2" /><polyline points={line(ma.s200)} fill="none" stroke="var(--t-violet)" strokeWidth="1.4" /></>}
        {vw && <polyline points={line(vw)} fill="none" stroke="var(--text)" strokeWidth="1" strokeDasharray="5 3" opacity="0.7" />}
        {show.swings && sw.map((s) => <text key={s.d + s.type} x={X(s.i - from)} y={s.type === 'H' ? Y(s.price) - 5 : Y(s.price) + 12} fontSize="9.5" textAnchor="middle" fill={/HH|HL/.test(s.label) ? 'var(--t-up)' : /LH|LL/.test(s.label) ? 'var(--t-dn)' : 'var(--muted)'} fontFamily="monospace">{s.label}</text>)}
      </svg>
      <div className="t-row" style={{ fontSize: 11, gap: 12, marginTop: 4 }}>{show.ma && <><span className="t-amb">— SMA 20</span><span className="t-cy">— SMA 50</span><span style={{ color: 'var(--t-violet)' }}>— SMA 200</span></>}{vw && <span>- - VWAP from last swing low</span>}{show.levels && <span className="t-cy">- - previous day/week high-low, POC</span>}</div>
    </div>
  );
}

const pct = (v, dp = 1) => (v == null ? '—' : `${v.toFixed(dp)}%`);
const x = (v, dp = 1) => (v == null ? '—' : `${v.toFixed(dp)}×`);

export default function Equity({ arg, go }) {
  const { api, quotes } = useTerminal();
  const sym = (arg || 'AAPL').toUpperCase();
  const [input, setInput] = useState(sym);
  useEffect(() => setInput(sym), [sym]);
  const E = useDataset(`eq:${sym}`, () => api.terminal.equity(sym), { ttl: 10 * 60e3, deps: [sym] });
  const bench = benchFor(sym);
  const B = useDataset(`hist3:${bench}`, () => api.terminal.history([bench], 3), { ttl: 30 * 60e3, deps: [bench] });
  const [range, setRange] = useState(252);
  const [show, setShow] = useState({ ma: true, swings: true, vwap: true, levels: true });
  const bars = E.data?.bars;
  const benchCloses = B.data?.series?.[bench]?.closes;
  const live = quotes.get(sym);
  // splice the live price into the last bar so indicators use it
  const liveBars = useMemo(() => {
    if (!bars) return null;
    if (!live || !live.p) return bars;
    const last = bars.at(-1), d = new Date(live.t || Date.now()).toISOString().slice(0, 10);
    if (d > last[0]) return [...bars, [d, live.p, live.p, live.p, live.p, 0]];
    return [...bars.slice(0, -1), [last[0], last[1], Math.max(last[2], live.p), Math.min(last[3], live.p), live.p, last[5]]];
  }, [bars, live?.p]); // eslint-disable-line
  const T = useMemo(() => (liveBars ? technicals(liveBars, benchCloses) : null), [liveBars, benchCloses]);
  const R = useMemo(() => (liveBars ? riskStats(liveBars.slice(-253).map((b) => b[4])) : null), [liveBars]);
  const BC = useMemo(() => (liveBars && benchCloses ? betaCorr(liveBars.map((b) => [b[0], b[4]]), benchCloses) : null), [liveBars, benchCloses]);
  const F = useMemo(() => (E.data?.fundamentals && T ? fundamentalsView(E.data.fundamentals, T.price) : null), [E.data, T?.price]); // eslint-disable-line
  const meta = E.data?.meta || {};
  const cur = meta.currency === 'INR' ? '₹' : meta.currency === 'USD' ? '$' : '';
  const submit = (e) => { e.preventDefault(); if (input.trim()) go('EQ', input.trim().toUpperCase()); };
  return (
    <>
      <div className="t-title">
        <h1>EQ · Security analysis</h1>
        <form onSubmit={submit} className="t-row"><input className="t-in" value={input} onChange={(e) => setInput(e.target.value.toUpperCase())} placeholder="AAPL, RELIANCE.NS, ^NSEI, GC=F" style={{ width: 200 }} /><button className="t-btn" type="submit">GO</button></form>
        <p>US stocks by ticker (AAPL), Indian stocks with .NS (RELIANCE.NS), indices with ^ (^NSEI), futures with =F (GC=F).</p>
        <button className="t-btn" onClick={() => go('SCORE', sym)}>SCORE {sym} ›</button>
      </div>
      {E.loading && !E.data ? <Loading what={`${sym}`} /> : E.error && !E.data ? <Err msg={E.error} retry={() => E.reload(true)} /> : T && (
        <div className="t-grid">
          <Panel className="c12" title={meta.name || sym} right={<span className="t-row"><span className="mono t-mut">{sym} · {meta.fullExchange || meta.exchange || ''} · {meta.currency || ''}</span>{live && <Age t={live.t} />}</span>}>
            <div className="t-row" style={{ gap: 18, alignItems: 'baseline', marginBottom: 6 }}>
              <span className="t-big">{cur}{fmt(T.price)}</span>
              {live?.chp != null && <span className="mono"><Chg v={live.ch} dp={2} suffix="" /> (<Chg v={live.chp} />)</span>}
              <Pill tone={T.structure.trend === 'up' ? 'up' : T.structure.trend === 'down' ? 'dn' : 'amb'}>{T.structure.trend === 'up' ? 'Uptrend' : T.structure.trend === 'down' ? 'Downtrend' : 'Range'}</Pill>
              {T.structure.event && <Pill tone={T.structure.event.dir === 'up' ? 'up' : 'dn'}>{T.structure.event.kind} {T.structure.event.dir}</Pill>}
              <span className="t-mut mono" style={{ fontSize: 11.5 }}>52w {fmt(T.levels.lo52)} – {fmt(T.levels.hi52)} · ATR {fmt(T.atr)} ({T.atrPct.toFixed(2)}%)</span>
              <span style={{ marginLeft: 'auto' }} className="t-row">
                <div className="t-seg">{RANGES.map(([l, n]) => <button key={l} className={cx(range === n && 'on')} onClick={() => setRange(n)}>{l}</button>)}</div>
                <div className="t-seg">{[['ma', 'MA'], ['swings', 'SWINGS'], ['vwap', 'VWAP'], ['levels', 'LEVELS']].map(([k, l]) => <button key={k} className={cx(show[k] && 'on')} onClick={() => setShow((s) => ({ ...s, [k]: !s[k] }))}>{l}</button>)}</div>
              </span>
            </div>
            <CandleChart bars={liveBars} tech={T} show={show} n={Math.min(range, liveBars.length)} />
          </Panel>

          <Panel className="c4" title="Market structure" info="structureTrend">
            <div className="t-kv">
              <span>Trend</span><b className={T.structure.trend === 'up' ? 'up' : T.structure.trend === 'down' ? 'dn' : ''}>{T.structure.trend === 'up' ? 'Higher highs & lows' : T.structure.trend === 'down' ? 'Lower highs & lows' : 'No clear trend'}</b>
              <span>Last swing high</span><b>{fmt(T.structure.lastHigh?.price)} <span className="t-dim">{T.structure.lastHigh?.d}</span></b>
              <span>Last swing low</span><b>{fmt(T.structure.lastLow?.price)} <span className="t-dim">{T.structure.lastLow?.d}</span></b>
              <span>Latest event <Info k={T.structure.event?.kind === 'CHOCH' ? 'CHOCH' : 'BOS'} /></span><b>{T.structure.event ? `${T.structure.event.kind} ${T.structure.event.dir}` : 'None (inside the last swings)'}</b>
            </div>
            {T.structure.event && <div className="t-note">{T.structure.event.text} at {fmt(T.structure.event.level)}.</div>}
            <div className="t-note">Swings: {T.structure.swings.slice(-6).map((s) => s.label).join(' · ')}</div>
          </Panel>
          <Panel className="c4" title="Key levels" info="levels">
            <div className="t-kv">
              <span>Previous day high / low</span><b>{fmt(T.levels.pdh)} / {fmt(T.levels.pdl)}</b>
              <span>Previous week high / low</span><b>{fmt(T.levels.pwh)} / {fmt(T.levels.pwl)}</b>
              <span>Previous month high / low</span><b>{fmt(T.levels.pmh)} / {fmt(T.levels.pml)}</b>
              <span>52-week high / low</span><b>{fmt(T.levels.hi52)} / {fmt(T.levels.lo52)}</b>
              <span>From 52-week high</span><b className="dn">{((T.price / T.levels.hi52 - 1) * 100).toFixed(1)}%</b>
            </div>
            {T.fib && <><div className="t-pt" style={{ margin: '8px 0 4px' }}>Fibonacci (last swing) <Info k="fib" /></div><div className="t-kv">{T.fib.retrace.map((f) => [<span key={`a${f.r}`}>{(f.r * 100).toFixed(1)}% retrace</span>, <b key={`b${f.r}`}>{fmt(f.price)}</b>])}{T.fib.extend.slice(0, 2).map((f) => [<span key={`c${f.r}`}>{(f.r * 100).toFixed(1)}% extension</span>, <b key={`d${f.r}`}>{fmt(f.price)}</b>])}</div></>}
          </Panel>
          <Panel className="c4" title="Volume profile · 6 months" info="vp">
            {T.vp && <>
              <div className="t-kv"><span>Point of control</span><b className="t-amb">{fmt(T.vp.poc)}</b><span>Value area high</span><b>{fmt(T.vp.vah)}</b><span>Value area low</span><b>{fmt(T.vp.val)}</b><span>Price vs value</span><b>{T.price > T.vp.vah ? 'Above value' : T.price < T.vp.val ? 'Below value' : 'Inside value'}</b></div>
              <div style={{ marginTop: 8 }}>{[...T.vp.bins].reverse().filter((_, i) => i % 2 === 0).map((b) => { const mx = Math.max(...T.vp.bins.map((y) => y.v)); return <div key={b.price} className="t-row" style={{ gap: 6, flexWrap: 'nowrap', fontSize: 10, height: 9 }}><span className="mono t-dim" style={{ width: 54, textAlign: 'right' }}>{fmt(b.price)}</span><i style={{ height: 7, width: `${(b.v / mx) * 70}%`, background: Math.abs(b.price - T.vp.poc) < (T.vp.vah - T.vp.val) / 20 ? 'var(--t-amber)' : b.inValue ? 'var(--t-cyan)' : 'var(--line2)', display: 'block' }} /></div>; })}</div>
            </>}
          </Panel>

          <Panel className="c4" title="Trend & momentum" info="sma">
            <table className="t-tbl"><tbody>
              {[['SMA 20', 'sma20'], ['SMA 50', 'sma50'], ['SMA 200', 'sma200'], ['EMA 9', 'ema9'], ['EMA 20', 'ema20'], ['EMA 50', 'ema50'], ['EMA 200', 'ema200']].map(([l, k]) => <tr key={k}><td className="txt">{l}</td><td>{fmt(T.ma[k])}</td><td>{T.ma[k] == null ? '—' : <span className={T.price > T.ma[k] ? 'up' : 'dn'}>{T.price > T.ma[k] ? 'above' : 'below'} {Math.abs((T.price / T.ma[k] - 1) * 100).toFixed(1)}%</span>}</td></tr>)}
              <tr><td className="txt">RSI 14 <Info k="rsi" /></td><td>{T.rsi?.toFixed(1)}</td><td className={T.rsi > 70 ? 'dn' : T.rsi < 30 ? 'up' : 't-mut'}>{T.rsi > 70 ? 'stretched up' : T.rsi < 30 ? 'stretched down' : T.rsi > 50 ? 'bullish zone' : 'bearish zone'}</td></tr>
              <tr><td className="txt">MACD <Info k="macd" /></td><td>{fmt(T.macd.hist, 3)}</td><td className={T.macd.hist > T.macd.histPrev ? 'up' : 'dn'}>{T.macd.hist > 0 ? 'above signal' : 'below signal'}, {T.macd.hist > T.macd.histPrev ? 'improving' : 'fading'}</td></tr>
              <tr><td className="txt">ADX <Info k="adx" /></td><td>{T.adx.adx?.toFixed(1)}</td><td className="t-mut">{T.adx.adx >= 25 ? 'trending' : T.adx.adx < 20 ? 'weak / ranging' : 'building'} · {T.adx.pdi > T.adx.mdi ? '+DI leads' : '−DI leads'}</td></tr>
              <tr><td className="txt">Stochastic <Info k="stoch" /></td><td>{T.stoch.k?.toFixed(0)}</td><td className="t-mut">%D {T.stoch.d?.toFixed(0)}</td></tr>
              <tr><td className="txt">Rate of change <Info k="roc" /></td><td><Chg v={T.roc20} dp={1} /></td><td><Chg v={T.roc63} dp={1} /> <span className="t-dim">1M / 3M</span></td></tr>
              <tr><td className="txt">Z-score vs 50d <Info k="zscore" /></td><td>{T.zscore50.toFixed(2)}</td><td><DBar v={T.zscore50} /></td></tr>
            </tbody></table>
            <div className="t-note">Moving-average checks passed: {T.trendChecks.filter(Boolean).length}/3 (above a rising 20 EMA, 50 EMA, 200 SMA).</div>
          </Panel>
          <Panel className="c4" title="Volume & money flow" info="rvol">
            <div className="t-kv">
              <span>Relative volume <Info k="rvol" /></span><b className={T.rvol > 1.5 ? 't-amb' : ''}>{T.rvol == null ? '—' : x(T.rvol, 2)}</b>
              <span>On-balance volume, 1 month <Info k="obv" /></span><b className={T.obvTrend > 0 ? 'up' : 'dn'}>{T.obvTrend > 0 ? 'Rising' : 'Falling'}</b>
              <span>Chaikin money flow <Info k="cmf" /></span><b className={T.cmf > 0 ? 'up' : 'dn'}>{T.cmf?.toFixed(3)}</b>
              <span>Money flow index <Info k="mfi" /></span><b>{T.mfi?.toFixed(0)}</b>
              <span>VWAP, 20 days <Info k="vwap" /></span><b>{fmt(T.vwap20)} <span className={T.price > T.vwap20 ? 'up' : 'dn'}>{T.price > T.vwap20 ? '▲' : '▼'}</span></b>
              <span>VWAP from last swing low</span><b>{fmt(T.vwapSwing)} <span className={T.price > T.vwapSwing ? 'up' : 'dn'}>{T.price > T.vwapSwing ? '▲' : '▼'}</span></b>
              <span>Bollinger width percentile <Info k="bb" /></span><b>{T.bb ? `${T.bb.widthRank.toFixed(0)}%` : '—'}</b>
            </div>
            <div className="t-note">{T.bb?.widthRank < 15 ? 'Bands are unusually tight: volatility often expands from here. ' : ''}Volume can show activity, not who is buying. Order flow (delta, absorption) needs tick data <Info k="orderflow" />.</div>
          </Panel>
          <Panel className="c4" title="Risk statistics · 1 year" info="sharpe">
            {R && <div className="t-kv">
              <span>Return (annualised)</span><b><Chg v={R.annRet} dp={1} /></b><span>Volatility (annualised)</span><b>{pct(R.vol)}</b>
              <span>Sharpe / Sortino <Info k="sortino" /></span><b>{R.sharpe?.toFixed(2)} / {R.sortino?.toFixed(2)}</b><span>Max drawdown <Info k="maxdd" /></span><b className="dn">{pct(R.maxDD)}</b>
              <span>Daily VaR 95% / CVaR <Info k="var" /></span><b>{pct(R.var95, 2)} / {pct(R.cvar95, 2)}</b><span>Skew / excess kurtosis <Info k="kurt" /></span><b>{R.skew?.toFixed(2)} / {R.kurt?.toFixed(2)}</b>
              <span>Hurst exponent <Info k="hurst" /></span><b>{R.hurst?.toFixed(2) ?? '—'} <span className="t-dim">{R.hurst == null ? '' : R.hurst > 0.6 ? 'trending' : R.hurst < 0.45 ? 'mean-reverting' : 'random-like'}</span></b>
              <span>Beta / correlation vs {bench} <Info k="beta" /></span><b>{BC ? `${BC.beta.toFixed(2)} / ${BC.corr.toFixed(2)}` : '—'}</b>
              <span>Relative strength 1M / 3M <Info k="rs" /></span><b>{T.rs ? <><Chg v={T.rs.chg1m} dp={1} /> / <Chg v={T.rs.chg3m} dp={1} /></> : '—'}</b>
            </div>}
          </Panel>

          <Panel className="c4" title="Candlestick patterns · last bars" info="candles">
            {T.candles.length ? <table className="t-tbl"><tbody>{T.candles.map(([n, d]) => <tr key={n}><td className="txt">{n}</td><td><Pill tone={d > 0 ? 'up' : d < 0 ? 'dn' : 'amb'}>{d > 0 ? 'bullish' : d < 0 ? 'bearish' : 'neutral'}</Pill></td></tr>)}</tbody></table> : <div className="t-dim">No standard pattern on the last bars.</div>}
            <div className="t-note">Only meaningful at a level that matters (supply/demand, a swept high or low, VWAP), with volume and structure agreeing.</div>
          </Panel>
          <Fundamentals F={F} E={E.data} cur={cur} className="c8" />
        </div>
      )}
    </>
  );
}

function Fundamentals({ F, E, cur, className }) {
  if (!E?.usListed) return <Panel className={className} title="Fundamentals" info="indiaFund"><div className="t-mut">Company financials come from SEC filings, which cover US-listed companies only. For Indian and other listings use the structure, volume and relative-strength panels, and score fundamentals yourself in SCORE from the annual report.</div></Panel>;
  if (E.fundError) return <Panel className={className} title="Fundamentals · SEC filings"><div className="t-err">⚠ {E.fundError}</div></Panel>;
  if (!F) return <Panel className={className} title="Fundamentals · SEC filings"><div className="t-mut">No XBRL financial data found for this listing (ETFs, funds and some foreign filers don’t report it).</div></Panel>;
  const f = E.fundamentals;
  return (
    <Panel className={className} title={`Fundamentals · ${f.title || f.name}`} info="valuation" right={<span className="t-mut">TTM to {F.asOf} · {f.source}{f.sic ? ` · ${f.sic}` : ''}</span>}>
      <div className="t-grid" style={{ gap: 10 }}>
        <div className="c3"><div className="t-pt">Growth <Info k="revGrowth" /></div><div className="t-kv"><span>Revenue (TTM)</span><b>{fmtBig(F.rev, cur)}</b><span>Revenue growth</span><b><Chg v={F.revGrowth} dp={1} /></b><span>Latest quarter y/y</span><b><Chg v={F.revGrowthQ} dp={1} /></b><span>Quarter on quarter</span><b><Chg v={F.qoq} dp={1} /></b><span>Net income growth</span><b><Chg v={F.niGrowth} dp={1} /></b></div></div>
        <div className="c3"><div className="t-pt">Profitability <Info k="margins" /></div><div className="t-kv"><span>Gross margin</span><b>{pct(F.gross)}</b><span>Operating margin</span><b>{pct(F.opMargin)}</b><span>EBITDA margin</span><b>{pct(F.ebitdaMargin)}</b><span>Net margin</span><b>{pct(F.netMargin)}</b><span>ROE / ROA <Info k="roe" /></span><b>{pct(F.roe)} / {pct(F.roa)}</b><span>ROIC <Info k="roic" /></span><b>{pct(F.roic)}</b></div></div>
        <div className="c3"><div className="t-pt">Cash & balance sheet <Info k="leverage" /></div><div className="t-kv"><span>Free cash flow <Info k="fcf" /></span><b>{fmtBig(F.fcf, cur)}</b><span>FCF margin</span><b>{pct(F.fcfMargin)}</b><span>Cash conversion <Info k="cashConv" /></span><b>{x(F.cashConv, 2)}</b><span>Net debt</span><b>{fmtBig(F.netDebt, cur)}</b><span>Net debt / EBITDA</span><b>{x(F.ndEbitda)}</b><span>Interest coverage</span><b>{x(F.coverage)}</b><span>Current ratio</span><b>{x(F.current, 2)}</b></div></div>
        <div className="c3"><div className="t-pt">Valuation · live price <Info k="erp" /></div><div className="t-kv"><span>Market cap</span><b>{fmtBig(F.mcap, cur)}</b><span>P/E (TTM)</span><b>{x(F.pe)}</b><span>EV / EBITDA</span><b>{x(F.evEbitda)}</b><span>P/S · P/B</span><b>{x(F.ps)} · {x(F.pb)}</b><span>FCF yield</span><b>{pct(F.fcfYield)}</b><span>Earnings yield</span><b>{pct(F.earningsYield)}</b><span>Dividend + buyback yield</span><b>{pct(F.divYield)} + {pct(F.buybackYield)}</b></div></div>
        <div className="c8">
          <div className="t-pt">Revenue and margins by quarter</div>
          <div style={{ height: 180 }}><ResponsiveContainer><ComposedChart data={F.trend} margin={{ left: 0, right: 0, top: 6, bottom: 0 }}>
            <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="end" tick={{ fontSize: 10, fill: 'var(--muted)' }} tickFormatter={(d) => d.slice(2, 7)} /><YAxis yAxisId="r" tick={{ fontSize: 10, fill: 'var(--muted)' }} width={44} tickFormatter={(v) => fmtBig(v)} /><YAxis yAxisId="m" orientation="right" tick={{ fontSize: 10, fill: 'var(--muted)' }} width={34} tickFormatter={(v) => `${v.toFixed(0)}%`} />
            <Tooltip {...TT} formatter={(v, n) => (n === 'Revenue' ? fmtBig(v, cur) : `${v?.toFixed(1)}%`)} />
            <RBar yAxisId="r" dataKey="revenue" name="Revenue" fill="var(--t-cyan-soft)" stroke="var(--t-cyan)" /><Line yAxisId="m" dataKey="gross" name="Gross margin" stroke="var(--t-up)" dot={false} /><Line yAxisId="m" dataKey="op" name="Operating margin" stroke="var(--t-amber)" dot={false} /><Line yAxisId="m" dataKey="net" name="Net margin" stroke="var(--t-violet)" dot={false} />
          </ComposedChart></ResponsiveContainer></div>
        </div>
        <div className="c4">
          <div className="t-pt">Red flags <Info k="redFlags" /></div>
          {F.flags.length ? <ul style={{ margin: '4px 0', paddingLeft: 16, fontSize: 12, lineHeight: 1.5 }}>{F.flags.map((x2) => <li key={x2} className="t-amb">{x2}</li>)}</ul> : <div className="up" style={{ fontSize: 12 }}>None of the standard checks triggered.</div>}
          <div className="t-pt" style={{ marginTop: 8 }}>Filings <Info k="filings" /></div>
          <div style={{ fontSize: 12 }}>{(f.filings || []).slice(0, 7).map((fl) => <div key={fl.url + fl.date}><a href={fl.url} target="_blank" rel="noopener noreferrer" className="mono">{fl.form}</a> <span className="t-dim">{fl.date}</span> {fl.desc && <span className="t-mut">{fl.desc}</span>}</div>)}</div>
          <div className="t-note">Insider (Form 4) filings in the last 90 days: {f.insider90 ?? '—'}. Earnings estimates and revisions aren’t free data <Info k="revisions" />.</div>
        </div>
      </div>
    </Panel>
  );
}
