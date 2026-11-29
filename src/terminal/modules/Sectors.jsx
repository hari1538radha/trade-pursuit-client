import { useMemo, useState } from 'react';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Loading, Err, Chg, Spark, Pill, cx } from '../ui.jsx';
import { perf, ytd, rotation, align } from '../calc.js';

export const US_SECTORS = [['XLK', 'Technology', 'Real yields, capex, earnings expectations'], ['SMH', 'Semiconductors', 'Global tech demand, inventory cycles, capex'], ['XLC', 'Communication', 'Ad spending, consumer demand, real yields'], ['XLY', 'Consumer discretionary', 'Consumer spending, credit, employment'], ['XLF', 'Financials', 'Yield curve, credit growth, credit quality'], ['XLI', 'Industrials', 'Manufacturing, infrastructure, capex'], ['XLB', 'Materials', 'Commodity prices, China demand'], ['XLE', 'Energy', 'Crude, natural gas, supply and demand'], ['XLV', 'Healthcare', 'Regulation, drug pipelines, demographics'], ['XLP', 'Consumer staples', 'Defensive demand, input costs'], ['XLU', 'Utilities', 'Interest rates, energy costs, regulation'], ['XLRE', 'Real estate', 'Interest rates, credit spreads, rental demand']];
export const IN_SECTORS = [['^CNXIT', 'IT', 'US tech spending, USD/INR, global demand'], ['^NSEBANK', 'Banks', 'RBI policy, credit growth, asset quality'], ['NIFTY_FIN_SERVICE.NS', 'Financial services', 'Rates, credit growth, market activity'], ['^CNXPSUBANK', 'PSU banks', 'Credit growth, government policy, bad loans'], ['^CNXAUTO', 'Auto', 'Rates, rural demand, steel and fuel costs'], ['^CNXPHARMA', 'Pharma', 'US generics pricing, USD/INR, regulation'], ['^CNXFMCG', 'FMCG', 'Rural demand, input costs, monsoon'], ['^CNXMETAL', 'Metals', 'China demand, global metal prices'], ['^CNXENERGY', 'Energy', 'Crude oil, government pricing'], ['^CNXREALTY', 'Realty', 'Home-loan rates, housing demand'], ['^CNXINFRA', 'Infrastructure', 'Government capex, rates'], ['^CNXMEDIA', 'Media', 'Ad spending, consumer demand']];
const STYLE = [['RSP', 'Equal weight S&P'], ['IWM', 'Small caps'], ['MTUM', 'Momentum'], ['QUAL', 'Quality'], ['VLUE', 'Value'], ['USMV', 'Low volatility'], ['SPHB', 'High beta'], ['EEM', 'Emerging markets'], ['HYG', 'High-yield bonds'], ['TLT', 'Long Treasuries'], ['GLD', 'Gold']];
const QC = { Leading: 'var(--t-up)', Weakening: 'var(--t-amber)', Lagging: 'var(--t-dn)', Improving: 'var(--t-cyan)' };

export function sectorTable(list, H, bench) {
  const b = H.series[bench]?.closes;
  return list.map(([s, name, drivers]) => {
    const c = H.series[s]?.closes; if (!c || !b) return { s, name, drivers, missing: true };
    const rot = rotation(c, b);
    const rel = (n) => { const x = perf(c, n), y = perf(b, n); return x != null && y != null ? x - y : null; };
    const al = align(c, b).slice(-126);
    return { s, name, drivers, w1: perf(c, 5), m1: perf(c, 21), m3: perf(c, 63), m6: perf(c, 126), ytd: ytd(c), rel1: rel(21), rel3: rel(63), rot, rsLine: al.map((x) => x[1] / x[2]) };
  });
}

function RRG({ rows }) {
  const pts = rows.filter((r) => r.rot);
  if (!pts.length) return <div className="t-dim">Not enough history.</div>;
  const all = pts.flatMap((r) => r.rot.trail);
  const span = Math.max(2.5, ...all.map((p) => Math.abs(p.ratio - 100)), ...all.map((p) => Math.abs(p.mom - 100))) * 1.1;
  const W = 420, Hh = 320, X = (v) => ((v - 100 + span) / (2 * span)) * W, Y = (v) => Hh - ((v - 100 + span) / (2 * span)) * Hh;
  return (
    <svg viewBox={`0 0 ${W} ${Hh}`} style={{ width: '100%', maxHeight: 340 }}>
      <rect x={W / 2} y={0} width={W / 2} height={Hh / 2} fill="var(--t-up-soft)" /><rect x={W / 2} y={Hh / 2} width={W / 2} height={Hh / 2} fill="var(--t-amber-soft)" /><rect x={0} y={Hh / 2} width={W / 2} height={Hh / 2} fill="var(--t-dn-soft)" /><rect x={0} y={0} width={W / 2} height={Hh / 2} fill="var(--t-cyan-soft)" />
      <line x1={W / 2} x2={W / 2} y1={0} y2={Hh} stroke="var(--line2)" /><line y1={Hh / 2} y2={Hh / 2} x1={0} x2={W} stroke="var(--line2)" />
      {[['LEADING', W - 6, 14, 'end', QC.Leading], ['WEAKENING', W - 6, Hh - 6, 'end', QC.Weakening], ['LAGGING', 6, Hh - 6, 'start', QC.Lagging], ['IMPROVING', 6, 14, 'start', QC.Improving]].map(([t, x, y, a, c]) => <text key={t} x={x} y={y} textAnchor={a} fontSize="10" fill={c} opacity="0.8" fontFamily="monospace">{t}</text>)}
      {pts.map((r) => { const tr = r.rot.trail; const d = tr.map((p, i) => `${i ? 'L' : 'M'}${X(p.ratio)},${Y(p.mom)}`).join(''); const last = tr.at(-1); return (
        <g key={r.s}><path d={d} fill="none" stroke={QC[r.rot.quadrant]} strokeWidth="1" opacity="0.6" />{tr.slice(0, -1).map((p, i) => <circle key={i} cx={X(p.ratio)} cy={Y(p.mom)} r="1.6" fill={QC[r.rot.quadrant]} opacity="0.5" />)}<circle cx={X(last.ratio)} cy={Y(last.mom)} r="4" fill={QC[r.rot.quadrant]} /><text x={X(last.ratio) + 6} y={Y(last.mom) + 3} fontSize="10" fill="var(--text)">{r.name}</text></g>
      ); })}
    </svg>
  );
}

export default function Sectors({ go }) {
  const { api } = useTerminal();
  const [mkt, setMkt] = useState('us');
  const syms = mkt === 'us' ? [...US_SECTORS.map((x) => x[0]), 'SPY', ...STYLE.map((x) => x[0])] : [...IN_SECTORS.map((x) => x[0]), '^NSEI'];
  const H = useDataset(`hist2:sect:${mkt}`, () => api.terminal.history(syms, 2), { ttl: 30 * 60e3, deps: [mkt] });
  const rows = useMemo(() => (H.data ? sectorTable(mkt === 'us' ? US_SECTORS : IN_SECTORS, H.data, mkt === 'us' ? 'SPY' : '^NSEI') : null), [H.data, mkt]);
  const style = useMemo(() => (H.data && mkt === 'us' ? sectorTable(STYLE.map(([s, n]) => [s, n, '']), H.data, 'SPY') : null), [H.data, mkt]);
  const [sort, setSort] = useState('m3');
  const sorted = rows ? [...rows].sort((a, b) => (b[sort] ?? -999) - (a[sort] ?? -999)) : [];
  const bench = mkt === 'us' ? 'S&P 500 (SPY)' : 'NIFTY 50';
  return (
    <>
      <div className="t-title"><h1>SECT · Sectors & rotation</h1><p>Which industries have the strongest backdrop right now: returns, relative strength against the index, and where each sits in the rotation cycle.</p><div className="t-seg">{[['us', 'US'], ['in', 'INDIA']].map(([k, l]) => <button key={k} className={cx(mkt === k && 'on')} onClick={() => setMkt(k)}>{l}</button>)}</div></div>
      {H.loading && !H.data ? <Loading what="sector histories" note="First load fetches about 30 price histories; it is cached for 30 minutes." /> : H.error && !H.data ? <Err msg={H.error} retry={() => H.reload(true)} /> : (
        <div className="t-grid">
          <Panel className="c7" title={`Sector performance vs ${bench}`} info="rs" right={<span className="t-mut">click a column to sort · a row to analyse</span>}>
            <table className="t-tbl">
              <thead><tr><th>Sector</th>{[['w1', '1W'], ['m1', '1M'], ['m3', '3M'], ['m6', '6M'], ['ytd', 'YTD'], ['rel3', 'vs index 3M']].map(([k, l]) => <th key={k} onClick={() => setSort(k)} style={{ cursor: 'pointer', color: sort === k ? 'var(--t-amber)' : undefined }}>{l}</th>)}<th>RS, 6M</th><th>Rotation</th></tr></thead>
              <tbody>{sorted.map((r) => r.missing ? <tr key={r.s}><td className="txt">{r.name}</td><td colSpan={8} className="t-dim">no data</td></tr> : (
                <tr key={r.s} className="click" onClick={() => go('EQ', r.s)} title={`Drivers: ${r.drivers}`}>
                  <td className="txt"><b>{r.name}</b> <span className="t-dim mono">{r.s}</span></td>
                  <td><Chg v={r.w1} dp={1} /></td><td><Chg v={r.m1} dp={1} /></td><td><Chg v={r.m3} dp={1} /></td><td><Chg v={r.m6} dp={1} /></td><td><Chg v={r.ytd} dp={1} /></td><td><Chg v={r.rel3} dp={1} suffix=" pt" /></td>
                  <td><Spark data={r.rsLine} w={70} h={18} /></td>
                  <td>{r.rot ? <span style={{ color: QC[r.rot.quadrant], fontFamily: 'var(--mono)', fontSize: 11 }}>{r.rot.quadrant.toUpperCase()}</span> : '—'}</td>
                </tr>
              ))}</tbody>
            </table>
            <div className="t-note">“vs index” = sector return minus {bench} return. RS line = sector ÷ index over 6 months (up = outperforming).</div>
          </Panel>
          <Panel className="c5" title="Rotation map" info="rrg"><RRG rows={rows} /><div className="t-note">Across: relative strength vs the index. Up: its momentum. Tails show the last 6 weeks. Sectors usually travel clockwise: Improving → Leading → Weakening → Lagging.</div></Panel>
          <Panel className="c7" title="What drives each sector" info="sectorDrivers">
            <table className="t-tbl"><tbody>{(rows || []).map((r) => <tr key={r.s}><td className="txt" style={{ width: 170 }}><b>{r.name}</b></td><td className="txt t-mut">{r.drivers}</td><td>{r.rot && <Pill tone={r.rot.quadrant === 'Leading' ? 'up' : r.rot.quadrant === 'Lagging' ? 'dn' : r.rot.quadrant === 'Improving' ? 'cy' : 'amb'}>{r.rot.quadrant}</Pill>}</td></tr>)}</tbody></table>
            <div className="t-note">Look for sectors whose drivers line up with the regime (REGIME) and whose relative strength is improving, then pick the strongest companies inside them (EQ, SCORE).</div>
          </Panel>
          {style && <Panel className="c5" title="Styles, factors and cross-asset" info="styleFactors">
            <table className="t-tbl"><thead><tr><th>ETF</th><th>1M</th><th>3M</th><th>vs SPY 3M</th></tr></thead><tbody>{style.map((r) => r.missing ? null : <tr key={r.s} className="click" onClick={() => go('EQ', r.s)}><td className="txt">{r.name} <span className="t-dim mono">{r.s}</span></td><td><Chg v={r.m1} dp={1} /></td><td><Chg v={r.m3} dp={1} /></td><td><Chg v={r.rel3} dp={1} suffix=" pt" /></td></tr>)}</tbody></table>
            <div className="t-note">Equal weight and small caps beating SPY = broad participation. Quality and low-vol leading = caution. High beta leading = risk appetite.</div>
          </Panel>}
        </div>
      )}
    </>
  );
}
