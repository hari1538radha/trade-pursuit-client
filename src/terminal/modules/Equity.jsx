import { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, ComposedChart, Bar as RBar, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Loading, Err, Chg, Pill, fmt, fmtBig, cx, Age, DBar } from '../ui.jsx';
import { technicals, riskStats, betaCorr, fundamentalsView, anchoredVwap, volumeProfile } from '../calc.js';
import { CandleChart, INTERVALS } from '../charts.jsx';
import { ichimoku, ichimokuReading } from '../../lib/ichimoku.js';
import { IchimokuGuide, IchimokuReading } from '../ichimokuPanel.jsx';

export const benchFor = (sym) => (/\.(NS|BO)$|^\^(NSE|BSE|CNX|INDIAVIX)|NIFTY/.test(sym) ? '^NSEI' : /^\^|=F$|=X$|-USD$/.test(sym) ? '^GSPC' : 'SPY');
const TT = { contentStyle: { background: 'var(--t-tip)', border: '1px solid var(--line2)', borderRadius: 4, fontSize: 12 }, labelStyle: { color: 'var(--t-amber)' } };
const dl = (d) => (d == null ? '' : typeof d === 'number' ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : d);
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
  const [tf, setTf] = useState('1d');
  const tfMeta = INTERVALS.find((x) => x.k === tf);
  const [range, setRange] = useState('1Y');
  useEffect(() => { if (!tfMeta.ranges.some((r) => r[0] === range)) setRange(tfMeta.ranges[Math.min(2, tfMeta.ranges.length - 1)][0]); }, [tf]); // eslint-disable-line
  const [show, setShow] = useState({ ma: true, swings: true, vwap: true, levels: true, ichi: false, vp: false });
  const TB = useDataset(tf === '1d' ? null : `bars:${sym}:${tf}`, () => api.terminal.bars(sym, tf), { ttl: 5 * 60e3, deps: [sym, tf] });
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
  const Td = useMemo(() => (liveBars ? technicals(liveBars, benchCloses) : null), [liveBars, benchCloses]); // daily: levels, 52 weeks, risk
  // the timeframe you picked (1H, 4H, D, W): chart, structure, momentum, volume, Ichimoku
  const tfBars = useMemo(() => {
    if (tf === '1d') return liveBars;
    const b = TB.data?.bars; if (!b?.length) return null;
    if (!live?.p || tf === '1wk') return b;
    const l = b.at(-1); return [...b.slice(0, -1), [l[0], l[1], Math.max(l[2], live.p), Math.min(l[3], live.p), live.p, l[5]]];
  }, [tf, liveBars, TB.data, live?.p]); // eslint-disable-line
  const Tt = useMemo(() => (tfBars && tfBars.length > 30 ? (tf === '1d' ? Td : technicals(tfBars, null)) : null), [tfBars, tf, Td]);
  const T = Td && Tt ? { ...Tt, levels: Td.levels, rs: Td.rs, price: Td.price } : Td;
  const visible = (tfMeta.ranges.find((r) => r[0] === range) || tfMeta.ranges.at(-1))[1];
  const ICH = useMemo(() => (tfBars && tfBars.length > 80 ? ichimokuReading(tfBars, ichimoku(tfBars)) : null), [tfBars]);
  const vwapSwing = useMemo(() => (show.vwap && tfBars && Tt?.structure.lastLow ? tfBars.map((_, i) => (i >= Tt.structure.lastLow.i ? anchoredVwap(tfBars.slice(0, i + 1), Tt.structure.lastLow.i) : null)) : null), [show.vwap, tfBars, Tt]);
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
                <div className="t-seg">{INTERVALS.filter((x) => x.k !== '15m').map((x) => <button key={x.k} className={cx(tf === x.k && 'on')} onClick={() => setTf(x.k)}>{x.label}</button>)}</div>
                <div className="t-seg">{tfMeta.ranges.map(([l]) => <button key={l} className={cx(range === l && 'on')} onClick={() => setRange(l)}>{l}</button>)}</div>
                <div className="t-seg">{[['ma', 'MA'], ['swings', 'SWINGS'], ['vwap', 'VWAP'], ['levels', 'LEVELS'], ['ichi', 'ICHIMOKU'], ['vp', 'VOL PROFILE']].map(([k, l]) => <button key={k} className={cx(show[k] && 'on')} onClick={() => setShow((x) => ({ ...x, [k]: !x[k] }))}>{l}</button>)}</div>
              </span>
            </div>
            {tf !== '1d' && TB.loading && !TB.data ? <Loading what={`${sym} ${tfMeta.label} candles`} /> : tf !== '1d' && TB.error && !TB.data ? <Err msg={TB.error} retry={() => TB.reload(true)} /> : tfBars && Tt && (
              <CandleChart bars={tfBars} visible={visible} height={440} show={{ ma: show.ma, ichi: show.ichi, vp: show.vp, volume: true }}
                swings={show.swings ? Tt.structure.swings : []}
                levels={show.levels ? [['PDH', Td.levels.pdh], ['PDL', Td.levels.pdl], ['PWH', Td.levels.pwh], ['PWL', Td.levels.pwl]] : []}
                overlays={vwapSwing ? [{ values: vwapSwing, color: 'var(--text)', dash: '5 3', label: 'VWAP from last swing low' }] : []} />
            )}
          </Panel>

          <Panel className="c4" title={`Market structure · ${tfMeta.label}`} info="structureTrend">
            <div className="t-kv">
              <span>Trend</span><b className={T.structure.trend === 'up' ? 'up' : T.structure.trend === 'down' ? 'dn' : ''}>{T.structure.trend === 'up' ? 'Higher highs & lows' : T.structure.trend === 'down' ? 'Lower highs & lows' : 'No clear trend'}</b>
              <span>Last swing high</span><b>{fmt(T.structure.lastHigh?.price)} <span className="t-dim">{dl(T.structure.lastHigh?.d)}</span></b>
              <span>Last swing low</span><b>{fmt(T.structure.lastLow?.price)} <span className="t-dim">{dl(T.structure.lastLow?.d)}</span></b>
              <span>Latest event <Info k={T.structure.event?.kind === 'CHOCH' ? 'CHOCH' : 'BOS'} /></span><b>{T.structure.event ? `${T.structure.event.kind} ${T.structure.event.dir}` : 'None (inside the last swings)'}</b>
            </div>
            {T.structure.event && <div className="t-note">{T.structure.event.text} at {fmt(T.structure.event.level)}.</div>}
            <div className="t-note">Swings: {T.structure.swings.slice(-6).map((s) => s.label).join(' · ')}</div>
          </Panel>
          <Panel className="c4" title="Key levels · daily" info="levels">
            <div className="t-kv">
              <span>Previous day high / low</span><b>{fmt(T.levels.pdh)} / {fmt(T.levels.pdl)}</b>
              <span>Previous week high / low</span><b>{fmt(T.levels.pwh)} / {fmt(T.levels.pwl)}</b>
              <span>Previous month high / low</span><b>{fmt(T.levels.pmh)} / {fmt(T.levels.pml)}</b>
              <span>52-week high / low</span><b>{fmt(T.levels.hi52)} / {fmt(T.levels.lo52)}</b>
              <span>From 52-week high</span><b className="dn">{((T.price / T.levels.hi52 - 1) * 100).toFixed(1)}%</b>
            </div>
            {T.fib && <><div className="t-pt" style={{ margin: '8px 0 4px' }}>Fibonacci (last swing) <Info k="fib" /></div><div className="t-kv">{T.fib.retrace.map((f) => [<span key={`a${f.r}`}>{(f.r * 100).toFixed(1)}% retrace</span>, <b key={`b${f.r}`}>{fmt(f.price)}</b>])}{T.fib.extend.slice(0, 2).map((f) => [<span key={`c${f.r}`}>{(f.r * 100).toFixed(1)}% extension</span>, <b key={`d${f.r}`}>{fmt(f.price)}</b>])}</div></>}
          </Panel>
          <VPPanel className="c4" bars={tfBars} tf={tf} price={T.price} />

          <Panel className="c4" title={`Trend & momentum · ${tfMeta.label}`} info="sma">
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
          <Panel className="c4" title={`Volume & money flow · ${tfMeta.label}`} info="rvol">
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

          <Panel className="c12" title={`Ichimoku cloud · ${tfMeta.label}`} info="ichimoku" right={<button className="t-btn sm" onClick={() => setShow((x) => ({ ...x, ichi: !x.ichi }))}>{show.ichi ? 'Hide on chart' : 'Show on chart'}</button>}>
            <div className="t-grid2"><div><IchimokuReading r={ICH} tfLabel={tfMeta.label} /></div><div><IchimokuGuide open /></div></div>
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

const VP_LOOKBACK = {
  '1h': [['1W', 7], ['2W', 14], ['1M', 30], ['3M', 91], ['6M', 182]],
  '4h': [['1W', 7], ['1M', 30], ['3M', 91], ['6M', 182], ['1Y', 365]],
  '1d': [['1M', 30], ['3M', 91], ['6M', 182], ['1Y', 365], ['3Y', 1095], ['5Y', 1826]],
  '1wk': [['1Y', 365], ['3Y', 1095], ['5Y', 1826], ['10Y', 3652], ['20Y', 7305]],
};
const tms = (d) => (typeof d === 'number' ? d : Date.parse(`${d}T00:00:00Z`));

/** Volume at each price over a lookback you choose, on the chart's timeframe (hourly, 4-hour, daily or weekly bars) */
function VPPanel({ bars, tf, price, className }) {
  const opts = VP_LOOKBACK[tf] || VP_LOOKBACK['1d'];
  const [lb, setLb] = useState(null);
  const pick = opts.find((o) => o[0] === lb) || opts[tf === '1d' ? 2 : tf === '1wk' ? 2 : 1];
  const vp = useMemo(() => {
    if (!bars?.length) return null;
    const cut = tms(bars.at(-1)[0]) - pick[1] * 864e5;
    const sub = bars.filter((b) => tms(b[0]) >= cut);
    return sub.length > 3 ? { ...volumeProfile(sub, 40), n: sub.length } : null;
  }, [bars, pick[0]]); // eslint-disable-line
  const mx = vp ? Math.max(...vp.bins.map((y) => y.v)) : 1;
  const tfName = { '1h': 'hourly', '4h': '4-hour', '1d': 'daily', '1wk': 'weekly' }[tf];
  return (
    <Panel className={className} title={`Volume profile · ${pick[0]} of ${tfName} bars`} info="vp" right={<div className="t-seg">{opts.map(([l]) => <button key={l} className={cx(pick[0] === l && 'on')} onClick={() => setLb(l)}>{l}</button>)}</div>}>
      {vp ? <>
        <div className="t-kv"><span>Point of control</span><b className="t-amb">{fmt(vp.poc)}</b><span>Value area high / low</span><b>{fmt(vp.vah)} / {fmt(vp.val)}</b><span>Price vs value</span><b className={price > vp.vah ? 'up' : price < vp.val ? 'dn' : ''}>{price > vp.vah ? 'Above value' : price < vp.val ? 'Below value' : 'Inside value'}</b><span>Bars used</span><b>{vp.n}</b></div>
        <div className="t-vp">{[...vp.bins].reverse().map((b) => {
          const poc = Math.abs(b.price - vp.poc) < 1e-9, near = price >= b.price - (vp.bins[1].price - vp.bins[0].price) / 2 && price < b.price + (vp.bins[1].price - vp.bins[0].price) / 2;
          return <div key={b.price} className={cx('row', near && 'now')}><span className="mono">{fmt(b.price)}</span><i style={{ width: `${(b.v / mx) * 100}%`, background: poc ? 'var(--t-amber)' : b.inValue ? 'var(--t-cyan)' : 'var(--line2)' }} /></div>;
        })}</div>
        <div className="t-note">Amber = most traded price (POC); blue = value area (70% of volume). High-volume shelves tend to hold price, thin areas get crossed fast. Turn on VOL PROFILE above to see it on the chart for the visible bars.</div>
      </> : <div className="t-dim">Not enough bars in this window.</div>}
    </Panel>
  );
}
