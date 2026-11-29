import { useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Loading, Err, cx, fmt, heat, heatText } from '../ui.jsx';
import { logRets, sd, ytd } from '../calc.js';

const SETS = {
  'Cross-asset': ['^GSPC', '^NDX', '^RUT', '^NSEI', '^GDAXI', '^N225', '000001.SS', 'EEM', 'TLT', 'HYG', 'GC=F', 'SI=F', 'CL=F', 'HG=F', 'DX-Y.NYB', 'EURUSD=X', 'USDJPY=X', 'USDINR=X', 'BTC-USD', '^VIX'],
  'World indices': ['^GSPC', '^NDX', '^DJI', '^GSPTSE', '^BVSP', '^MXX', '^FTSE', '^GDAXI', '^FCHI', '^STOXX50E', 'FTSEMIB.MI', '^IBEX', '^SSMI', '^N225', '^HSI', '000001.SS', '^KS11', '^TWII', '^AXJO', '^NSEI', '^BSESN', '^STI', '^J203.JO'],
  'US sectors': ['SPY', 'XLK', 'SMH', 'XLC', 'XLY', 'XLF', 'XLI', 'XLB', 'XLE', 'XLV', 'XLP', 'XLU', 'XLRE', 'RSP', 'IWM', 'MTUM', 'QUAL', 'VLUE', 'USMV'],
  'India sectors': ['^NSEI', '^NSEBANK', 'NIFTY_FIN_SERVICE.NS', '^CNXIT', '^CNXAUTO', '^CNXPHARMA', '^CNXFMCG', '^CNXMETAL', '^CNXENERGY', '^CNXREALTY', '^CNXINFRA', '^CNXPSUBANK', '^CNXMEDIA', '^NSEMDCP50'],
  'Commodities & FX': ['GC=F', 'SI=F', 'PL=F', 'HG=F', 'CL=F', 'BZ=F', 'NG=F', 'ZW=F', 'ZC=F', 'ZS=F', 'DX-Y.NYB', 'EURUSD=X', 'GBPUSD=X', 'USDJPY=X', 'AUDUSD=X', 'USDCHF=X', 'USDINR=X', 'USDCNY=X'],
  'US mega caps': ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'AVGO', 'TSLA', 'BRK-B', 'JPM', 'LLY', 'V', 'XOM', 'WMT', 'NFLX', 'ORCL'],
};
const COLS = [['d1', '1D'], ['w1', '1W', 5], ['m1', '1M', 21], ['m3', '3M', 63], ['m6', '6M', 126], ['ytd', 'YTD'], ['y1', '1Y', 252], ['y3', '3Y', 756], ['vol', 'Vol 1Y'], ['hi', 'vs 52w high']];
const LINES = ['var(--t-amber)', 'var(--t-cyan)', 'var(--t-violet)', 'var(--t-up)', 'var(--t-dn)', '#64748b'];

export default function Perf() {
  const { api, quotes, version, openChart } = useTerminal();
  const [set, setSet] = useState('Cross-asset');
  const [sort, setSort] = useState('ytd');
  const [pick, setPick] = useState([]);
  const [win, setWin] = useState(252);
  const syms = SETS[set];
  const H = useDataset(`hist3:perf:${set}`, () => api.terminal.history(syms, 3.2), { ttl: 45 * 60e3, deps: [set] });
  const rows = useMemo(() => {
    const S = H.data?.series || {};
    return syms.map((s) => {
      const c = S[s]?.closes, q = quotes.get(s);
      if (!c?.length) return { s, n: q?.n || s, d1: q?.chp ?? null };
      const last = q?.p ?? c.at(-1)[1], back = (k) => (c.length > k ? (last / c[c.length - 1 - k][1] - 1) * 100 : null);
      const yr = c.slice(-252).map((x) => x[1]);
      const r = logRets(yr);
      return { s, n: q?.n || S[s].name || s, d1: q?.chp ?? null, w1: back(5), m1: back(21), m3: back(63), m6: back(126), ytd: ytd([...c.slice(0, -1), [c.at(-1)[0], last]]), y1: back(252), y3: back(756), vol: r.length > 20 ? sd(r) * Math.sqrt(252) * 100 : null, hi: (last / Math.max(...yr) - 1) * 100, closes: c };
    });
  }, [H.data, set, version]); // eslint-disable-line
  const sorted = [...rows].sort((a, b) => (b[sort] ?? -1e9) - (a[sort] ?? -1e9));
  // colour scale per column: the 85th percentile of absolute values
  const scale = useMemo(() => Object.fromEntries(COLS.map(([k]) => { const xs = rows.map((r) => Math.abs(r[k])).filter(Number.isFinite).sort((a, b) => a - b); return [k, xs.length ? Math.max(0.5, xs[Math.floor(xs.length * 0.85)] || xs.at(-1)) : 1]; })), [rows]);
  const chosen = pick.length ? pick : sorted.slice(0, 4).map((r) => r.s);
  const chart = useMemo(() => {
    const S = H.data?.series || {}; const byDate = new Map();
    chosen.forEach((s) => { const c = S[s]?.closes; if (!c) return; const w = c.slice(-win), b = w[0]?.[1]; w.forEach(([d, v]) => { if (!byDate.has(d)) byDate.set(d, { d }); byDate.get(d)[s] = (v / b) * 100; }); });
    return [...byDate.values()].sort((a, b) => a.d.localeCompare(b.d));
  }, [H.data, chosen.join(), win]); // eslint-disable-line
  const toggle = (s) => setPick((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...(p.length ? p : []), s].slice(-6)));
  return (
    <>
      <div className="t-title"><h1>PERF · Performance matrix</h1><p>Returns over every horizon at a glance, coloured from worst to best in each column. Click a column to rank by it, tick rows to compare them on the chart, click a name for its chart.</p><Info k="momentum" /></div>
      <div className="t-seg" style={{ marginBottom: 8 }}>{Object.keys(SETS).map((k) => <button key={k} className={cx(set === k && 'on')} onClick={() => { setSet(k); setPick([]); }}>{k.toUpperCase()}</button>)}</div>
      <div className="t-grid">
        <Panel className="c12" title={`${set} · returns`} info="momentum" right={H.data?.failed?.length ? <span className="t-dim">{H.data.failed.length} unavailable</span> : null}>
          {H.loading && !H.data ? <Loading what="price history" note="Fetching up to 3 years of daily closes for each market" /> : H.error && !H.data ? <Err msg={H.error} retry={() => H.reload(true)} /> : (
            <div style={{ overflowX: 'auto' }}><table className="t-tbl t-matrix">
              <thead><tr><th style={{ width: 24 }} /><th className="txt" style={{ textAlign: 'left' }}>Market</th><th>Last</th>{COLS.map(([k, l]) => <th key={k} onClick={() => setSort(k)} style={{ cursor: 'pointer', color: sort === k ? 'var(--t-amber)' : undefined }}>{l}{sort === k ? ' ▼' : ''}</th>)}</tr></thead>
              <tbody>{sorted.map((r) => (
                <tr key={r.s}>
                  <td><input type="checkbox" checked={chosen.includes(r.s)} onChange={() => toggle(r.s)} aria-label={`Compare ${r.n}`} /></td>
                  <td className="txt click" style={{ textAlign: 'left', whiteSpace: 'nowrap', cursor: 'pointer' }} onClick={() => openChart(r.s, r.n)}><b>{r.n}</b> <span className="t-dim mono" style={{ fontSize: 10 }}>{r.s}</span></td>
                  <td className="mono">{fmt(quotes.get(r.s)?.p)}</td>
                  {COLS.map(([k]) => { const v = r[k], isVol = k === 'vol'; return <td key={k} style={isVol || v == null ? { color: 'var(--text2)' } : { background: heat(v, scale[k]), color: heatText(v, scale[k]) }}>{v == null ? '—' : `${!isVol && v > 0 ? '+' : ''}${v.toFixed(isVol ? 1 : Math.abs(v) >= 100 ? 0 : 1)}%`}</td>; })}
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <div className="t-note">1D uses the live price; longer horizons use daily closes. Vol 1Y = annualised volatility of daily returns over the last year. “vs 52w high” = distance below the highest close of the last year.</div>
        </Panel>
        <Panel className="c12" title="Relative performance (rebased to 100)" right={<div className="t-seg">{[[21, '1M'], [63, '3M'], [126, '6M'], [252, '1Y'], [756, '3Y']].map(([k, l]) => <button key={k} className={cx(win === k && 'on')} onClick={() => setWin(k)}>{l}</button>)}</div>}>
          <div style={{ height: 300 }}>{chart.length > 2 && <ResponsiveContainer><LineChart data={chart} margin={{ left: 0, right: 10, top: 6, bottom: 0 }}>
            <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10.5, fill: 'var(--muted)' }} minTickGap={50} tickFormatter={(d) => (win > 300 ? d.slice(0, 7) : d.slice(5))} /><YAxis domain={['auto', 'auto']} tick={{ fontSize: 10.5, fill: 'var(--muted)' }} width={42} />
            <Tooltip contentStyle={{ background: 'var(--t-tip)', border: '1px solid var(--line2)', borderRadius: 8, fontSize: 12 }} formatter={(v, k) => [fmt(v, 1), rows.find((r) => r.s === k)?.n || k]} />
            <ReferenceLine y={100} stroke="var(--dim)" strokeDasharray="4 4" />
            {chosen.map((s, i) => <Line key={s} dataKey={s} dot={false} stroke={LINES[i % LINES.length]} strokeWidth={1.8} isAnimationActive animationDuration={800} connectNulls />)}
          </LineChart></ResponsiveContainer>}</div>
          <div className="t-row" style={{ gap: 12, fontSize: 11.5 }}>{chosen.map((s, i) => <span key={s} style={{ color: LINES[i % LINES.length] }}>━ {rows.find((r) => r.s === s)?.n || s}</span>)}<span className="t-dim">{pick.length ? '' : 'Showing the top 4 by the ranked column; tick rows to choose.'}</span></div>
        </Panel>
      </div>
    </>
  );
}
