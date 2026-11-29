import { useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Loading, Err, Pill, cx } from '../ui.jsx';
import { mean } from '../calc.js';

const PX = { gold: 'GC=F', silver: 'SI=F', copper: 'HG=F', crude: 'CL=F', natgas: 'NG=F', corn: 'ZC=F', sp500: '^GSPC', nasdaq: '^NDX', russell: '^RUT', ust10: 'ZN=F', ust2: 'ZT=F', dxy: 'DX-Y.NYB', eur: 'EURUSD=X', jpy: 'JPY=X', gbp: 'GBPUSD=X', btc: 'BTC-USD', vix: '^VIX' };
const TT = { contentStyle: { background: 'var(--t-tip)', border: '1px solid var(--line2)', borderRadius: 4, fontSize: 12 }, labelStyle: { color: 'var(--t-amber)' } };

/** Net positions, % of open interest, 3-year percentile and changes for every trader group */
export function cotGroups(m) {
  const i = (f) => m.fields.indexOf(f) + 1, oi = i('open_interest_all');
  const defs = m.type === 'dis' ? [['Hedge funds (managed money)', 'm_money_positions_long_all', 'm_money_positions_short_all']]
    : [['Hedge funds (leveraged funds)', 'lev_money_positions_long', 'lev_money_positions_short'], ['Asset managers', 'asset_mgr_positions_long', 'asset_mgr_positions_short'], ['Dealers (banks)', 'dealer_positions_long_all', 'dealer_positions_short_all']];
  return defs.map(([label, lf, sf]) => {
    const L = i(lf), S = i(sf);
    const h = m.rows.map((r) => ({ d: r[0], net: r[L] - r[S], pct: ((r[L] - r[S]) / r[oi]) * 100 }));
    h.forEach((x, k) => { const w = h.slice(Math.max(0, k - 156), k + 1).map((y) => y.pct); x.rank = w.length >= 52 ? (w.filter((y) => y < x.pct).length / (w.length - 1)) * 100 : null; });
    const now = h.at(-1);
    return { label, now, chg1: now.net - (h.at(-2)?.net ?? now.net), chg4: now.net - (h.at(-5)?.net ?? now.net), history: h };
  });
}
const crowd = (r) => (r == null ? null : r >= 90 ? 'Crowded long' : r <= 10 ? 'Crowded short' : null);

export default function Flows() {
  const { api } = useTerminal();
  const C = useDataset('cot', () => api.terminal.cot(), { ttl: 6 * 3600e3 });
  const [sel, setSel] = useState('gold');
  const markets = useMemo(() => (C.data ? C.data.markets.map((m) => ({ ...m, groups: cotGroups(m) })) : []), [C.data]);
  const m = markets.find((x) => x.key === sel) || markets[0];
  const H = useDataset(m ? `hist10:${PX[m.key]}` : null, () => api.terminal.history([PX[m.key]], 10), { ttl: 6 * 3600e3, deps: [m?.key] });
  const fwd = useMemo(() => {
    const c = H.data?.series?.[PX[m?.key]]?.closes; if (!c || !m) return null;
    const at = (d) => { let v = null; for (const r of c) { if (r[0] > d) break; v = r[1]; } return v; };
    const add = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
    const g = m.groups[0], last = c.at(-1)[0];
    const rows = g.history.filter((x) => x.rank != null).map((x) => { const k = add(x.d, 3), e = add(k, 91); const p0 = at(k), p1 = e <= last ? at(e) : null; return { rank: x.rank, f: p0 && p1 ? (p1 / p0 - 1) * 100 * (m.key === 'jpy' ? -1 : 1) : null }; }).filter((x) => x.f != null);
    const grp = (f) => { const xs = rows.filter(f).map((x) => x.f); return { n: xs.length, mean: mean(xs), up: xs.length ? (xs.filter((v) => v > 0).length / xs.length) * 100 : null }; };
    return { long: grp((x) => x.rank >= 90), mid: grp((x) => x.rank > 10 && x.rank < 90), short: grp((x) => x.rank <= 10), all: grp(() => true) };
  }, [H.data, m]);
  if (C.loading && !C.data) return <><Head /><Loading what="CFTC positioning for 17 futures markets" /></>;
  if (C.error && !C.data) return <><Head /><Err msg={C.error} retry={() => C.reload(true)} /></>;
  return (
    <>
      <Head />
      <div className="t-grid">
        <Panel className="c7" title="All markets · hedge funds" info="cot" right={<span className="t-mut">as of {markets[0]?.groups[0].now.d} (Tuesday) · click a row</span>}>
          <table className="t-tbl">
            <thead><tr><th>Market</th><th>Net % of OI <Info k="netPct" /></th><th>3y percentile <Info k="percentile" /></th><th>1 week</th><th>4 weeks</th><th>Signal</th></tr></thead>
            <tbody>{markets.map((x) => { const g = x.groups[0], r = g.now.rank; return (
              <tr key={x.key} className={cx('click', x.key === m?.key && 'sel')} onClick={() => setSel(x.key)}>
                <td className="txt"><b>{x.name}</b></td><td className={g.now.pct >= 0 ? 'up' : 'dn'}>{g.now.pct > 0 ? '+' : ''}{g.now.pct.toFixed(1)}%</td>
                <td><span className="t-bar" style={{ width: 90 }}><i style={{ width: `${r ?? 0}%`, background: r >= 90 ? 'var(--t-dn)' : r <= 10 ? 'var(--t-up)' : 'var(--t-cyan)' }} /></span> <span className="mono">{r == null ? '—' : Math.round(r)}</span></td>
                <td className={g.chg1 >= 0 ? 'up' : 'dn'}>{g.chg1 > 0 ? '+' : ''}{g.chg1.toLocaleString()}</td><td className={g.chg4 >= 0 ? 'up' : 'dn'}>{g.chg4 > 0 ? '+' : ''}{g.chg4.toLocaleString()}</td>
                <td>{crowd(r) ? <Pill tone={r >= 90 ? 'dn' : 'up'}>{crowd(r)}</Pill> : <span className="t-dim">—</span>}</td>
              </tr>
            ); })}</tbody>
          </table>
          {C.data?.missing?.length > 0 && <div className="t-note">Not available right now: {C.data.missing.join(', ')}.</div>}
          <div className="t-note">Hedge funds = managed money for commodities, leveraged funds for financial futures. Crowded = the most long (or short) in 3 years: a warning that a reversal could be violent, not a timing signal.</div>
        </Panel>
        {m && <Panel className="c5" title={`${m.name} · by trader group`} info="cot">
          <table className="t-tbl"><thead><tr><th>Group</th><th>Net</th><th>% OI</th><th>Pctile</th><th>4w</th></tr></thead><tbody>{m.groups.map((g) => <tr key={g.label}><td className="txt">{g.label}</td><td>{g.now.net.toLocaleString()}</td><td>{g.now.pct.toFixed(1)}%</td><td>{g.now.rank == null ? '—' : Math.round(g.now.rank)}</td><td className={g.chg4 >= 0 ? 'up' : 'dn'}>{g.chg4 > 0 ? '+' : ''}{g.chg4.toLocaleString()}</td></tr>)}</tbody></table>
          <div style={{ height: 190, marginTop: 8 }}><ResponsiveContainer><LineChart data={m.groups[0].history.slice(-260).map((x, k) => ({ d: x.d, ...Object.fromEntries(m.groups.map((g, j) => [`g${j}`, g.history[g.history.length - Math.min(260, g.history.length) + k]?.pct])) }))} margin={{ left: 0, right: 6, top: 6, bottom: 0 }}>
            <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10, fill: 'var(--muted)' }} minTickGap={40} tickFormatter={(d) => d.slice(0, 4)} /><YAxis tick={{ fontSize: 10, fill: 'var(--muted)' }} width={42} tickFormatter={(v) => `${v.toFixed(0)}%`} /><ReferenceLine y={0} stroke="var(--dim)" /><Tooltip {...TT} formatter={(v) => `${v?.toFixed(1)}%`} />
            {m.groups.map((g, j) => <Line key={g.label} dataKey={`g${j}`} name={g.label} stroke={['var(--t-amber)', 'var(--t-cyan)', 'var(--t-violet)'][j]} dot={false} strokeWidth={1.4} />)}
          </LineChart></ResponsiveContainer></div>
          <div className="t-note">{m.groups.map((g, j) => <span key={g.label} style={{ color: ['var(--t-amber)', 'var(--t-cyan)', 'var(--t-violet)'][j], marginRight: 10 }}>— {g.label}</span>)} (net % of open interest, 5 years)</div>
          {fwd && <><div className="t-pt" style={{ marginTop: 8 }}>What {m.name.toLowerCase()} did over the next 13 weeks</div>
            <table className="t-tbl"><tbody>{[['Hedge funds crowded long', fwd.long], ['In the middle', fwd.mid], ['Hedge funds crowded short', fwd.short], ['All weeks', fwd.all]].map(([l, s]) => <tr key={l}><td className="txt">{l}</td><td>{s.n} wks</td><td className={s.mean >= 0 ? 'up' : 'dn'}>{s.mean == null ? '—' : `${s.mean > 0 ? '+' : ''}${s.mean.toFixed(1)}%`}</td><td>{s.up == null ? '—' : `${Math.round(s.up)}% up`}</td></tr>)}</tbody></table>
            <div className="t-note">Since 2016, from the Friday the report came out. Overlapping weeks: the evidence is thinner than the counts suggest.</div></>}
        </Panel>}
      </div>
    </>
  );
}
const Head = () => <div className="t-title"><h1>FLOW · Positioning</h1><p>Who is long and short US futures, from the CFTC’s weekly Commitments of Traders report: metals, energy, grains, stock indices, Treasuries, currencies, bitcoin and VIX. India flows (FII/DII) aren’t available from a free feed <Info k="fiiDii" />.</p><Info k="cot" /></div>;
