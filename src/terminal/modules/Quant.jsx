import { useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Loading, Err, Chg, cx, fmt } from '../ui.jsx';
import { corrMatrix, riskStats, cointegration, logRets, sd, mean } from '../calc.js';

const SET = [['^GSPC', 'S&P 500'], ['^NDX', 'Nasdaq 100'], ['^NSEI', 'NIFTY 50'], ['GC=F', 'Gold'], ['SI=F', 'Silver'], ['CL=F', 'WTI crude'], ['HG=F', 'Copper'], ['DX-Y.NYB', 'Dollar'], ['TLT', 'Long Treasuries'], ['BTC-USD', 'Bitcoin'], ['USDINR=X', 'USD/INR'], ['^VIX', 'VIX']];
const TT = { contentStyle: { background: '#05070a', border: '1px solid #2a3340', borderRadius: 4, fontSize: 12 }, labelStyle: { color: '#ffb000' } };
const cc = (v) => { if (v == null) return '#0a0d12'; const a = Math.min(1, Math.abs(v)); return v >= 0 ? `rgba(34,211,107,${a * 0.75})` : `rgba(255,77,79,${a * 0.75})`; };

export default function Quant() {
  const { api } = useTerminal();
  const H = useDataset('hist5:quant', () => api.terminal.history(SET.map((s) => s[0]), 5), { ttl: 60 * 60e3 });
  const [win, setWin] = useState(252);
  const series = H.data?.series;
  const avail = SET.filter(([s]) => series?.[s]?.closes?.length > 60);
  const M = useMemo(() => (series ? corrMatrix(Object.fromEntries(avail.map(([s]) => [s, series[s].closes])), win) : null), [series, win]); // eslint-disable-line
  const stats = useMemo(() => (series ? avail.map(([s, n]) => ({ s, n, ...riskStats(series[s].closes.slice(-253).map((r) => r[1])) })) : null), [series]); // eslint-disable-line
  // pair lab
  const [pa, setPa] = useState('GC=F'), [pb, setPb] = useState('SI=F'), [pair, setPair] = useState(['GC=F', 'SI=F']);
  const P = useDataset(`hist5:pair:${pair.join('|')}`, () => api.terminal.history(pair, 5), { ttl: 60 * 60e3, deps: [pair.join('|')] });
  const co = useMemo(() => (P.data ? cointegration(P.data.series[pair[0]]?.closes || [], P.data.series[pair[1]]?.closes || []) : null), [P.data]); // eslint-disable-line
  // risk parity / vol targeting
  const [pick, setPick] = useState(['^GSPC', 'TLT', 'GC=F', '^NSEI']);
  const [target, setTarget] = useState(10);
  const rp = useMemo(() => {
    if (!series) return null;
    const rows = pick.filter((s) => series[s]).map((s) => { const r = logRets(series[s].closes.slice(-64).map((x) => x[1])); return { s, vol: sd(r) * Math.sqrt(252) * 100 }; });
    const inv = rows.reduce((t, r) => t + 1 / r.vol, 0);
    rows.forEach((r) => { r.w = (1 / r.vol) / inv; });
    // portfolio vol with these weights (3-month daily returns)
    const rets = rows.map((r) => new Map(series[r.s].closes.slice(-64).map((x, i, a) => (i ? [x[0], Math.log(x[1] / a[i - 1][1])] : null)).filter(Boolean)));
    const days = [...rets[0]?.keys() || []].filter((d) => rets.every((m) => m.has(d)));
    const port = days.map((d) => rows.reduce((t, r, k) => t + r.w * rets[k].get(d), 0));
    const pvol = sd(port) * Math.sqrt(252) * 100;
    return { rows, pvol, lev: pvol ? target / pvol : null };
  }, [series, pick, target]);
  if (H.loading && !H.data) return <><Head /><Loading what="5 years of prices for 12 markets" /></>;
  if (H.error && !H.data) return <><Head /><Err msg={H.error} retry={() => H.reload(true)} /></>;
  const name = (s) => SET.find((x) => x[0] === s)?.[1] || s;
  return (
    <>
      <Head />
      <div className="t-grid">
        <Panel className="c7" title="Correlation matrix · daily returns" info="correlation" right={<div className="t-seg">{[[63, '3M'], [252, '1Y'], [756, '3Y']].map(([n, l]) => <button key={n} className={cx(win === n && 'on')} onClick={() => setWin(n)}>{l}</button>)}</div>}>
          <div style={{ overflowX: 'auto' }}><table className="t-tbl" style={{ fontSize: 11 }}>
            <thead><tr><th></th>{avail.map(([s]) => <th key={s} title={name(s)} style={{ textAlign: 'center' }}>{name(s).split(' ')[0].slice(0, 7)}</th>)}</tr></thead>
            <tbody>{avail.map(([s], i) => <tr key={s}><td className="txt">{name(s)}</td>{avail.map(([t], j) => <td key={t} style={{ textAlign: 'center', background: i === j ? '#161c24' : cc(M[i][j]) }}>{i === j ? '' : M[i][j]?.toFixed(2)}</td>)}</tr>)}</tbody>
          </table></div>
          <div className="t-note">Green = move together, red = move opposite. Holdings with high positive correlation are really one bet. Correlations shift: compare 3M with 3Y to see what is changing.</div>
        </Panel>
        <Panel className="c5" title="Risk statistics · 1 year" info="sharpe">
          <table className="t-tbl">
            <thead><tr><th>Market</th><th>Return</th><th>Vol</th><th>Sharpe</th><th>Max DD</th><th>VaR95 <Info k="var" /></th><th>Hurst <Info k="hurst" /></th></tr></thead>
            <tbody>{stats.map((r) => <tr key={r.s}><td className="txt">{r.n}</td><td><Chg v={r.annRet} dp={1} /></td><td>{r.vol?.toFixed(1)}%</td><td>{r.sharpe?.toFixed(2)}</td><td className="dn">{r.maxDD?.toFixed(1)}%</td><td>{r.var95?.toFixed(2)}%</td><td>{r.hurst?.toFixed(2) ?? '—'}</td></tr>)}</tbody>
          </table>
          <div className="t-note">Annualised from daily log returns; risk-free rate taken as zero. Skew and kurtosis per market are in EQ.</div>
        </Panel>
        <Panel className="c7" title="Pairs lab · cointegration" info="cointegration" right={<form className="t-row" onSubmit={(e) => { e.preventDefault(); setPair([pa.toUpperCase(), pb.toUpperCase()]); }}><input className="t-in" value={pa} onChange={(e) => setPa(e.target.value)} style={{ width: 92 }} /><span className="t-dim">vs</span><input className="t-in" value={pb} onChange={(e) => setPb(e.target.value)} style={{ width: 92 }} /><button className="t-btn sm" type="submit">TEST</button></form>}>
          {P.loading && !P.data ? <Loading what="the pair" /> : P.error && !P.data ? <Err msg={P.error} /> : !co ? <div className="t-dim">Not enough overlapping history for {pair.join(' / ')}.</div> : <>
            <div className="t-row" style={{ gap: 22, marginBottom: 6 }}>
              <div><div className="t-mut" style={{ fontSize: 11 }}>Verdict</div><b className={co.cointegrated ? 'up' : 't-amb'}>{co.cointegrated ? `Cointegrated (${co.strength})` : co.strength ? `Weak (${co.strength} only)` : 'Not cointegrated'}</b></div>
              <div><div className="t-mut" style={{ fontSize: 11 }}>ADF t-stat</div><b className="mono">{co.t.toFixed(2)}</b> <span className="t-dim">(5%: −3.34)</span></div>
              <div><div className="t-mut" style={{ fontSize: 11 }}>Hedge ratio</div><b className="mono">{co.beta.toFixed(3)}</b></div>
              <div><div className="t-mut" style={{ fontSize: 11 }}>Half-life</div><b className="mono">{co.halfLife == null ? '—' : co.halfLife === 0 ? '< 1 day' : `${co.halfLife.toFixed(0)} days`}</b></div>
              <div><div className="t-mut" style={{ fontSize: 11 }}>Spread now</div><b className={cx('mono', Math.abs(co.z) > 2 && 't-amb')}>{co.z.toFixed(2)}σ</b></div>
            </div>
            <div style={{ height: 200 }}><ResponsiveContainer><LineChart data={co.spread.slice(-756).map(([d, v]) => ({ d, v }))} margin={{ left: 0, right: 6, top: 6, bottom: 0 }}>
              <CartesianGrid stroke="#121820" /><XAxis dataKey="d" tick={{ fontSize: 10, fill: '#7d8896' }} minTickGap={50} tickFormatter={(d) => d.slice(0, 7)} /><YAxis tick={{ fontSize: 10, fill: '#7d8896' }} width={44} tickFormatter={(v) => v.toFixed(2)} /><Tooltip {...TT} formatter={(v) => v?.toFixed(4)} />
              {(() => { const xs = co.spread.map((x) => x[1]), m = mean(xs), s = sd(xs); return [<ReferenceLine key="m" y={m} stroke="#56606d" />, <ReferenceLine key="u" y={m + 2 * s} stroke="#ff4d4f" strokeDasharray="4 4" />, <ReferenceLine key="l" y={m - 2 * s} stroke="#22d36b" strokeDasharray="4 4" />]; })()}
              <Line dataKey="v" stroke="#ffb000" dot={false} strokeWidth={1.3} />
            </LineChart></ResponsiveContainer></div>
            <div className="t-note">Spread = log({pair[0]}) − {co.beta.toFixed(2)} × log({pair[1]}), last 3 years, with ±2σ bands. Beyond ±2σ in a cointegrated pair, the gap has tended to close; relationships can break, so size small and use a stop.</div>
          </>}
        </Panel>
        <Panel className="c5" title="Risk parity & volatility targeting" info="riskParity">
          <div className="t-row" style={{ marginBottom: 8 }}>{SET.map(([s, n]) => <label key={s} className="t-check" style={{ padding: 0, fontSize: 11.5 }}><input type="checkbox" checked={pick.includes(s)} onChange={(e) => setPick((p) => (e.target.checked ? [...p, s] : p.filter((x) => x !== s)))} />{n}</label>)}</div>
          {rp?.rows.length ? <>
            <table className="t-tbl"><thead><tr><th>Market</th><th>Vol (3M)</th><th>Risk-parity weight</th></tr></thead><tbody>{rp.rows.map((r) => <tr key={r.s}><td className="txt">{name(r.s)}</td><td>{r.vol.toFixed(1)}%</td><td><b>{(r.w * 100).toFixed(1)}%</b></td></tr>)}</tbody></table>
            <div className="t-kv" style={{ marginTop: 8 }}>
              <span>Portfolio volatility at these weights</span><b>{rp.pvol?.toFixed(1)}%</b>
              <span>Target volatility <Info k="volTarget" /></span><b><input className="t-in" type="number" value={target} onChange={(e) => setTarget(+e.target.value || 0)} style={{ width: 60, textAlign: 'right' }} />%</b>
              <span>Exposure to hit the target</span><b className="t-amb">{rp.lev == null ? '—' : `${(rp.lev * 100).toFixed(0)}% of capital`}</b>
            </div>
          </> : <div className="t-dim">Pick at least one market.</div>}
          <div className="t-note">Each market weighted by 1/volatility so each adds similar risk. Above 100% exposure means leverage; volatility changes, so recheck regularly.</div>
        </Panel>
      </div>
    </>
  );
}
const Head = () => <div className="t-title"><h1>QUANT · Quant lab</h1><p>Correlations, risk statistics, pairs testing and risk-based weights across global markets. The tools that stop you owning the same risk five times.</p><Info k="correlation" /></div>;
void fmt;
