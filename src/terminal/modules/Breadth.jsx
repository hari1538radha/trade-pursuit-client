import { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, ComposedChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Cell } from 'recharts';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Loading, Err, Pill, Chg, cx, fmt, Fresh } from '../ui.jsx';

const TT = { contentStyle: { background: 'var(--t-tip)', border: '1px solid var(--line2)', borderRadius: 8, fontSize: 12 }, labelStyle: { color: 'var(--t-amber)' } };
const day = (d) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '');

const GUIDE = [
  ['Advancing / declining', 'How many stocks closed up or down today. A rally where most stocks rise is healthier than one carried by a few giants.'],
  ['A/D line', 'Running total of advancers minus decliners. If the index makes new highs but the A/D line does not, fewer stocks are doing the lifting (a warning).'],
  ['% above 50 / 200-day', 'Share of stocks above their medium and long-term averages. Above 70% = broad strength; below 30% = washed out, often near lows.'],
  ['McClellan oscillator', 'Momentum of advances vs declines (19 vs 39-day averages). Above 0 = breadth improving; extremes (±100) often mark short-term turns. The summation is its running total: the longer-term trend of breadth.'],
  ['New 52-week highs vs lows', 'Leadership. Rising new highs confirm an uptrend; expanding new lows while the index holds up is a crack under the surface. Click any bar to see which stocks.'],
];

export default function Breadth() {
  const { api, openChart, quotes } = useTerminal();
  const [basket, setBasket] = useState('us');
  const B = useDataset(`breadth:${basket}`, () => api.terminal.breadth(basket), { ttl: 5 * 60e3, deps: [basket] });
  const U = useDataset('universe', () => api.terminal.universe(), { ttl: 24 * 3600e3 });
  const idx = basket === 'us' ? '^GSPC' : '^NSEI';
  const I = useDataset(`hist2:${idx}`, () => api.terminal.history([idx], 2), { ttl: 30 * 60e3, deps: [idx] });
  const [pick, setPick] = useState(null); // a day on the new highs/lows chart
  const [list, setList] = useState('nh');
  const [guide, setGuide] = useState(false);
  useEffect(() => { setPick(null); }, [basket]);
  // while the server builds the basket, check back every 15 seconds
  useEffect(() => { if (!B.data?.building) return undefined; const t = setTimeout(() => B.reload(true), 15000); return () => clearTimeout(t); }, [B.data]); // eslint-disable-line
  const names = useMemo(() => new Map([...(U.data?.us || []), ...(U.data?.in || [])].map(([s, n, sec]) => [s, { n, sec }])), [U.data]);
  const nm = (s) => names.get(s)?.n || quotes.get(s)?.n || s.replace(/\.NS$/, '');
  const h = B.data?.history;
  const chart = useMemo(() => {
    if (!h) return null;
    const c = I.data?.series?.[idx]?.closes; const m = c ? new Map(c.map((r) => [r[0], r[1]])) : new Map();
    return h.map((r) => ({ ...r, idx: m.get(r.d) ?? null, nlNeg: -r.nl }));
  }, [h, I.data, idx]);
  const last = h?.at(-1);
  const sel = (pick && h?.find((r) => r.d === pick)) || last;
  const div = useMemo(() => {
    if (!chart || chart.length < 25) return null;
    const a = chart.at(-1), b = chart.at(-21);
    if (a.idx == null || b.idx == null) return null;
    const ix = a.idx / b.idx - 1, ad = a.adLine - b.adLine;
    return ix > 0.01 && ad < 0 ? 'Index up over a month while the A/D line fell: narrowing participation.' : ix < -0.01 && ad > 0 ? 'Index down over a month while the A/D line rose: selling is narrow, breadth is holding up.' : null;
  }, [chart]);
  const L = B.data?.latest || [];
  const LISTS = [
    ['nh', 'New 52w highs', L.filter((x) => x.nh).sort((a, b) => b.chp - a.chp)],
    ['nl', 'New 52w lows', L.filter((x) => x.nl).sort((a, b) => a.chp - b.chp)],
    ['nearHi', 'Within 3% of high', L.filter((x) => !x.nh && x.offHi != null && x.offHi > -3).sort((a, b) => b.offHi - a.offHi)],
    ['nearLo', 'Within 5% of low', L.filter((x) => !x.nl && x.offLo != null && x.offLo < 5).sort((a, b) => a.offLo - b.offLo)],
    ['strong', 'Above 50 & 200-day', L.filter((x) => x.a50 && x.a200).sort((a, b) => b.offHi - a.offHi)],
    ['weak', 'Below 50 & 200-day', L.filter((x) => x.a50 === false && x.a200 === false).sort((a, b) => a.offLo - b.offLo)],
  ];
  const cur = LISTS.find((x) => x[0] === list) || LISTS[0];
  const total = B.data?.total;
  const label = basket === 'us' ? `US · ${total || ''} LARGE CAPS` : `INDIA · ${total || ''} LARGE CAPS`;
  const clickBar = (d) => { if (d?.payload?.d) setPick(d.payload.d); };
  const Chip = ({ s, extra }) => <button className="t-chip" onClick={() => openChart(s, nm(s))} title={s}><b>{nm(s)}</b>{extra}</button>;
  return (
    <>
      <div className="t-title"><h1>BRDTH · Market breadth</h1><p>Is the move broad, or carried by a handful of giants? Built from {total || 'the'} large {basket === 'us' ? 'US' : 'Indian'} stocks as a stand-in for the whole market.</p>
        <div className="t-seg">{[['us', basket === 'us' ? label : 'US'], ['in', basket === 'in' ? label : 'INDIA']].map(([k, l]) => <button key={k} className={cx(basket === k && 'on')} onClick={() => setBasket(k)}>{l}</button>)}</div>
        <button className="t-btn sm" onClick={() => setGuide((v) => !v)}>{guide ? 'Hide guide' : 'How to read this page'}</button><Fresh at={B.at} refreshing={B.refreshing} onRefresh={() => B.reload(true)} />
      </div>
      {guide && <Panel className="t-guide-panel" title="How to read this page"><div className="t-guide-grid">{GUIDE.map(([k, v]) => <div key={k}><b>{k}</b><span>{v}</span></div>)}</div></Panel>}
      {B.loading && !B.data ? <Loading what="breadth" /> : B.error && !B.data ? <Err msg={B.error} retry={() => B.reload(true)} /> : B.data?.building ? (
        <Panel title="Building the basket"><div className="t-mut">Loading {B.data.progress ? `${B.data.progress.done} of ${B.data.progress.total}` : ''} stock histories on the server (20 stocks per request; the first build takes a minute or two, then it refreshes every 2 hours). This page checks back every 15 seconds.{B.data.progress?.error ? ` Last attempt failed: ${B.data.progress.error}` : ''}</div>
          {B.data.progress && <div className="t-progress"><i style={{ width: `${(B.data.progress.done / B.data.progress.total) * 100}%` }} /></div>}</Panel>
      ) : last && (
        <div className="t-grid">
          <Panel className="c12" title="Today" right={<span className="t-mut">{B.data.used} of {B.data.total} stocks · {last.d}{B.data.refreshing ? ' · refreshing' : ''}</span>}>
            <div className="t-stats">
              {[['Advancing', last.adv, 'up'], ['Declining', last.dec, 'dn'], ['Above 50-day', `${last.pct50?.toFixed(0)}%`, last.pct50 >= 50 ? 'up' : 'dn', 'pct50'], ['Above 200-day', `${last.pct200?.toFixed(0)}%`, last.pct200 >= 50 ? 'up' : 'dn', 'pct200'], ['New 52w highs', last.nh, 'up', 'newHighs', 'nh'], ['New 52w lows', last.nl, 'dn', 'newHighs', 'nl'], ['McClellan', last.mco.toFixed(1), last.mco >= 0 ? 'up' : 'dn', 'mcclellan']].map(([l, v, c, k, lk]) => (
                <div key={l} className={cx('t-stat', lk && 'click')} onClick={lk ? () => { setList(lk); setPick(null); document.getElementById('brdth-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } : undefined}><span>{l} {k && <Info k={k} />}</span><b className={c}>{v}</b></div>
              ))}
              <div className="t-stat wide"><span>Advance / decline split</span><div className="t-split"><i className="up" style={{ flex: last.adv }} /><i className="dn" style={{ flex: last.dec }} /></div></div>
            </div>
            {div && <div style={{ marginTop: 8 }}><Pill tone="amb">{div}</Pill></div>}
          </Panel>
          <Panel className="c6" title="Advance/decline line vs the index" info="adLine">
            <div style={{ height: 230 }}><ResponsiveContainer><LineChart data={chart} margin={{ left: 0, right: 6, top: 6, bottom: 0 }}>
              <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10, fill: 'var(--muted)' }} minTickGap={50} tickFormatter={(d) => d.slice(2, 7)} /><YAxis yAxisId="a" tick={{ fontSize: 10, fill: 'var(--muted)' }} width={40} /><YAxis yAxisId="i" orientation="right" domain={['auto', 'auto']} tick={{ fontSize: 10, fill: 'var(--muted)' }} width={50} tickFormatter={(v) => v.toLocaleString()} /><Tooltip {...TT} />
              <Line yAxisId="a" dataKey="adLine" name="A/D line" stroke="var(--t-amber)" dot={false} strokeWidth={1.8} /><Line yAxisId="i" dataKey="idx" name={idx === '^GSPC' ? 'S&P 500' : 'NIFTY 50'} stroke="var(--t-cyan)" dot={false} strokeWidth={1.3} />
            </LineChart></ResponsiveContainer></div>
            <div className="t-note"><span className="t-amb">— A/D line</span> (left) · <span className="t-cy">— index</span> (right). Healthy rallies have both rising.</div>
          </Panel>
          <Panel className="c6" title="% of stocks above their 50- and 200-day averages" info="pct50">
            <div style={{ height: 230 }}><ResponsiveContainer><LineChart data={chart} margin={{ left: 0, right: 6, top: 6, bottom: 0 }}>
              <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10, fill: 'var(--muted)' }} minTickGap={50} tickFormatter={(d) => d.slice(2, 7)} /><YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: 'var(--muted)' }} width={30} /><ReferenceLine y={70} stroke="var(--t-up)" strokeDasharray="3 4" /><ReferenceLine y={30} stroke="var(--t-dn)" strokeDasharray="3 4" /><Tooltip {...TT} formatter={(v) => `${v?.toFixed(0)}%`} />
              <Line dataKey="pct50" name="Above 50-day" stroke="var(--t-amber)" dot={false} strokeWidth={1.6} /><Line dataKey="pct200" name="Above 200-day" stroke="var(--t-violet)" dot={false} strokeWidth={1.6} />
            </LineChart></ResponsiveContainer></div>
            <div className="t-note"><span className="t-amb">— 50-day</span> · <span style={{ color: 'var(--t-violet)' }}>— 200-day</span>. Above 70% = strong participation; below 30% = washed out (often near lows).</div>
          </Panel>
          <Panel className="c6" title="McClellan oscillator & summation" info="mcclellan">
            <div style={{ height: 220 }}><ResponsiveContainer><ComposedChart data={chart} margin={{ left: 0, right: 6, top: 6, bottom: 0 }}>
              <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10, fill: 'var(--muted)' }} minTickGap={50} tickFormatter={(d) => d.slice(2, 7)} /><YAxis yAxisId="o" tick={{ fontSize: 10, fill: 'var(--muted)' }} width={40} /><YAxis yAxisId="s" orientation="right" tick={{ fontSize: 10, fill: 'var(--muted)' }} width={50} /><ReferenceLine yAxisId="o" y={0} stroke="var(--dim)" /><Tooltip {...TT} formatter={(v) => v?.toFixed(1)} />
              <Bar yAxisId="o" dataKey="mco" name="Oscillator">{chart.map((r) => <Cell key={r.d} fill={r.mco >= 0 ? 'var(--t-up)' : 'var(--t-dn)'} fillOpacity={0.75} />)}</Bar><Line yAxisId="s" dataKey="mcs" name="Summation" stroke="var(--t-amber)" dot={false} strokeWidth={1.5} />
            </ComposedChart></ResponsiveContainer></div>
            <div className="t-note">Green bars = breadth improving, red = deteriorating. Worked out on ratio-adjusted net advances so a basket of this size scales like a full index.</div>
          </Panel>
          <Panel className="c6" title="New 52-week highs vs lows · click a bar for the names" info="newHighs">
            <div style={{ height: 220 }}><ResponsiveContainer><ComposedChart data={chart} margin={{ left: 0, right: 6, top: 6, bottom: 0 }} stackOffset="sign">
              <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10, fill: 'var(--muted)' }} minTickGap={50} tickFormatter={(d) => d.slice(2, 7)} /><YAxis tick={{ fontSize: 10, fill: 'var(--muted)' }} width={30} tickFormatter={(v) => Math.abs(v)} /><ReferenceLine y={0} stroke="var(--dim)" />
              <Tooltip {...TT} formatter={(v, n) => [Math.abs(v), n]} cursor={{ fill: 'var(--t-amber-soft)' }} />
              <Bar dataKey="nh" name="New highs" stackId="x" onClick={clickBar} style={{ cursor: 'pointer' }}>{chart.map((r) => <Cell key={r.d} fill="var(--t-up)" fillOpacity={sel?.d === r.d ? 1 : 0.65} />)}</Bar>
              <Bar dataKey="nlNeg" name="New lows" stackId="x" onClick={clickBar} style={{ cursor: 'pointer' }}>{chart.map((r) => <Cell key={r.d} fill="var(--t-dn)" fillOpacity={sel?.d === r.d ? 1 : 0.65} />)}</Bar>
            </ComposedChart></ResponsiveContainer></div>
            {sel && <div className="t-picked">
              <div className="t-row" style={{ justifyContent: 'space-between' }}><b>{day(sel.d)}</b>{pick && <button className="t-btn sm" onClick={() => setPick(null)}>Back to the latest day</button>}</div>
              {sel.hiS ? <>
                <div className="t-picked-h up">▲ {sel.hiS.length} new 52-week high{sel.hiS.length === 1 ? '' : 's'}</div>
                <div className="t-chips">{sel.hiS.length ? sel.hiS.map((s) => <Chip key={s} s={s} />) : <span className="t-dim">None</span>}</div>
                <div className="t-picked-h dn">▼ {sel.loS.length} new 52-week low{sel.loS.length === 1 ? '' : 's'}</div>
                <div className="t-chips">{sel.loS.length ? sel.loS.map((s) => <Chip key={s} s={s} />) : <span className="t-dim">None</span>}</div>
              </> : <div className="t-dim">Names appear after the server's next breadth refresh.</div>}
            </div>}
            {B.data.failed?.length > 0 && <div className="t-note">Couldn’t load: {B.data.failed.slice(0, 12).join(', ')}{B.data.failed.length > 12 ? '…' : ''}</div>}
          </Panel>
          {L.length > 0 && <Panel className="c12" title="Stocks behind the numbers · latest close" right={<div className="t-seg">{LISTS.map(([k, l, xs]) => <button key={k} className={cx(list === k && 'on')} onClick={() => setList(k)}>{l} <span className="t-badge">{xs.length}</span></button>)}</div>}>
            <div id="brdth-list" />
            {cur[2].length ? <table className="t-tbl">
              <thead><tr><th className="txt">Stock</th><th className="txt">Sector</th><th>Close</th><th>Day</th><th>From 52w high</th><th>From 52w low</th><th>50-day</th><th>200-day</th></tr></thead>
              <tbody>{cur[2].slice(0, 60).map((x) => <tr key={x.s} className="click" onClick={() => openChart(x.s, nm(x.s))}>
                <td className="txt"><b>{nm(x.s)}</b> <span className="t-dim mono" style={{ fontSize: 10.5 }}>{x.s}</span></td><td className="txt t-mut">{names.get(x.s)?.sec || ''}</td>
                <td>{fmt(x.c)}</td><td><Chg v={x.chp} /></td><td className={x.offHi > -3 ? 'up' : ''}>{x.offHi == null ? '—' : `${x.offHi.toFixed(1)}%`}</td><td className={x.offLo < 5 ? 'dn' : ''}>{x.offLo == null ? '—' : `+${x.offLo.toFixed(1)}%`}</td>
                <td>{x.a50 == null ? '—' : <span className={x.a50 ? 'up' : 'dn'}>{x.a50 ? 'above' : 'below'}</span>}</td><td>{x.a200 == null ? '—' : <span className={x.a200 ? 'up' : 'dn'}>{x.a200 ? 'above' : 'below'}</span>}</td>
              </tr>)}</tbody>
            </table> : <div className="t-dim">No stocks in this list today.</div>}
            {cur[2].length > 60 && <div className="t-note">Showing 60 of {cur[2].length}.</div>}
          </Panel>}
        </div>
      )}
    </>
  );
}
