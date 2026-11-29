import { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, ComposedChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Loading, Err, Pill, cx } from '../ui.jsx';
import { align } from '../calc.js';

const TT = { contentStyle: { background: 'var(--t-tip)', border: '1px solid var(--line2)', borderRadius: 4, fontSize: 12 }, labelStyle: { color: 'var(--t-amber)' } };

export default function Breadth() {
  const { api } = useTerminal();
  const [basket, setBasket] = useState('us');
  const B = useDataset(`breadth:${basket}`, () => api.terminal.breadth(basket), { ttl: 5 * 60e3, deps: [basket] });
  const idx = basket === 'us' ? '^GSPC' : '^NSEI';
  const I = useDataset(`hist2:${idx}`, () => api.terminal.history([idx], 2), { ttl: 30 * 60e3, deps: [idx] });
  // while the server builds the basket, check back every 15 seconds
  useEffect(() => { if (!B.data?.building) return; const t = setTimeout(() => B.reload(true), 15000); return () => clearTimeout(t); }, [B.data]); // eslint-disable-line
  const h = B.data?.history;
  const chart = useMemo(() => {
    if (!h) return null;
    const c = I.data?.series?.[idx]?.closes; const m = c ? new Map(c.map((r) => [r[0], r[1]])) : new Map();
    return h.map((r) => ({ ...r, idx: m.get(r.d) ?? null }));
  }, [h, I.data, idx]);
  const last = h?.at(-1);
  const div = useMemo(() => {
    if (!chart || chart.length < 25) return null;
    const a = chart.at(-1), b = chart.at(-21);
    if (a.idx == null || b.idx == null) return null;
    const ix = a.idx / b.idx - 1, ad = a.adLine - b.adLine;
    return ix > 0.01 && ad < 0 ? 'Index up over a month while the A/D line fell: narrowing participation.' : ix < -0.01 && ad > 0 ? 'Index down over a month while the A/D line rose: selling is narrow — breadth is holding up.' : null;
  }, [chart]);
  void align;
  return (
    <>
      <div className="t-title"><h1>BRDTH · Market breadth</h1><p>Is the move broad or carried by a handful of giants? Built from {basket === 'us' ? '98 large US stocks' : 'the NIFTY 50 stocks'} as a stand-in for the full index.</p><div className="t-seg">{[['us', 'US · 98 LARGE CAPS'], ['in', 'INDIA · NIFTY 50']].map(([k, l]) => <button key={k} className={cx(basket === k && 'on')} onClick={() => setBasket(k)}>{l}</button>)}</div><Info k="breadth" /></div>
      {B.loading && !B.data ? <Loading what="breadth" /> : B.error && !B.data ? <Err msg={B.error} retry={() => B.reload(true)} /> : B.data?.building ? (
        <Panel title="Building the basket"><div className="t-mut">Loading {B.data.progress ? `${B.data.progress.done} of ${B.data.progress.total}` : ''} stock histories on the server (within the shared request budget, so it takes a few minutes the first time; then it refreshes every 2 hours). This page checks back every 15 seconds.{B.data.progress?.error ? ` Last attempt failed: ${B.data.progress.error}` : ''}</div></Panel>
      ) : last && (
        <div className="t-grid">
          <Panel className="c12" title="Today" right={<span className="t-mut">{B.data.used} of {B.data.total} stocks · {last.d}{B.data.refreshing ? ' · refreshing' : ''}</span>}>
            <div className="t-row" style={{ gap: 26 }}>
              {[['Advancing', last.adv, 'up'], ['Declining', last.dec, 'dn'], ['Above 50-day', `${last.pct50?.toFixed(0)}%`, last.pct50 >= 50 ? 'up' : 'dn', 'pct50'], ['Above 200-day', `${last.pct200?.toFixed(0)}%`, last.pct200 >= 50 ? 'up' : 'dn', 'pct200'], ['New 52w highs', last.nh, 'up', 'newHighs'], ['New 52w lows', last.nl, 'dn', 'newHighs'], ['McClellan', last.mco.toFixed(1), last.mco >= 0 ? 'up' : 'dn', 'mcclellan']].map(([l, v, c, k]) => (
                <div key={l}><div className="t-mut" style={{ fontSize: 11 }}>{l} {k && <Info k={k} />}</div><div className={cx('t-big', c)} style={{ fontSize: 20 }}>{v}</div></div>
              ))}
              {div && <Pill tone="amb">{div}</Pill>}
            </div>
          </Panel>
          <Panel className="c6" title="Advance/decline line vs the index" info="adLine">
            <div style={{ height: 220 }}><ResponsiveContainer><LineChart data={chart} margin={{ left: 0, right: 6, top: 6, bottom: 0 }}>
              <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10, fill: 'var(--muted)' }} minTickGap={50} tickFormatter={(d) => d.slice(2, 7)} /><YAxis yAxisId="a" tick={{ fontSize: 10, fill: 'var(--muted)' }} width={40} /><YAxis yAxisId="i" orientation="right" domain={['auto', 'auto']} tick={{ fontSize: 10, fill: 'var(--muted)' }} width={50} tickFormatter={(v) => v.toLocaleString()} /><Tooltip {...TT} />
              <Line yAxisId="a" dataKey="adLine" name="A/D line" stroke="var(--t-amber)" dot={false} strokeWidth={1.6} /><Line yAxisId="i" dataKey="idx" name={idx === '^GSPC' ? 'S&P 500' : 'NIFTY 50'} stroke="var(--t-cyan)" dot={false} strokeWidth={1.2} />
            </LineChart></ResponsiveContainer></div>
            <div className="t-note"><span className="t-amb">— A/D line</span> (left) · <span className="t-cy">— index</span> (right). Healthy rallies have both rising.</div>
          </Panel>
          <Panel className="c6" title="% of stocks above their 50- and 200-day averages" info="pct50">
            <div style={{ height: 220 }}><ResponsiveContainer><LineChart data={chart} margin={{ left: 0, right: 6, top: 6, bottom: 0 }}>
              <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10, fill: 'var(--muted)' }} minTickGap={50} tickFormatter={(d) => d.slice(2, 7)} /><YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: 'var(--muted)' }} width={30} /><ReferenceLine y={70} stroke="var(--t-up)" strokeDasharray="3 4" /><ReferenceLine y={30} stroke="var(--t-dn)" strokeDasharray="3 4" /><Tooltip {...TT} formatter={(v) => `${v?.toFixed(0)}%`} />
              <Line dataKey="pct50" name="Above 50-day" stroke="var(--t-amber)" dot={false} strokeWidth={1.5} /><Line dataKey="pct200" name="Above 200-day" stroke="var(--t-violet)" dot={false} strokeWidth={1.5} />
            </LineChart></ResponsiveContainer></div>
            <div className="t-note"><span className="t-amb">— 50-day</span> · <span style={{ color: 'var(--t-violet)' }}>— 200-day</span>. Above 70% = strong participation; below 30% = washed out (often near lows).</div>
          </Panel>
          <Panel className="c6" title="McClellan oscillator & summation" info="mcclellan">
            <div style={{ height: 200 }}><ResponsiveContainer><ComposedChart data={chart} margin={{ left: 0, right: 6, top: 6, bottom: 0 }}>
              <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10, fill: 'var(--muted)' }} minTickGap={50} tickFormatter={(d) => d.slice(2, 7)} /><YAxis yAxisId="o" tick={{ fontSize: 10, fill: 'var(--muted)' }} width={40} /><YAxis yAxisId="s" orientation="right" tick={{ fontSize: 10, fill: 'var(--muted)' }} width={50} /><ReferenceLine yAxisId="o" y={0} stroke="var(--dim)" /><Tooltip {...TT} formatter={(v) => v?.toFixed(1)} />
              <Bar yAxisId="o" dataKey="mco" name="Oscillator" fill="var(--t-cyan)" /><Line yAxisId="s" dataKey="mcs" name="Summation" stroke="var(--t-amber)" dot={false} strokeWidth={1.4} />
            </ComposedChart></ResponsiveContainer></div>
            <div className="t-note">Calculated on ratio-adjusted net advances so a 50–100 stock basket scales like a full index. Approximate.</div>
          </Panel>
          <Panel className="c6" title="New 52-week highs vs lows" info="newHighs">
            <div style={{ height: 200 }}><ResponsiveContainer><ComposedChart data={chart} margin={{ left: 0, right: 6, top: 6, bottom: 0 }}>
              <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10, fill: 'var(--muted)' }} minTickGap={50} tickFormatter={(d) => d.slice(2, 7)} /><YAxis tick={{ fontSize: 10, fill: 'var(--muted)' }} width={30} /><Tooltip {...TT} />
              <Bar dataKey="nh" name="New highs" fill="var(--t-up)" /><Bar dataKey="nl" name="New lows" fill="var(--t-dn)" />
            </ComposedChart></ResponsiveContainer></div>
            {B.data.failed?.length > 0 && <div className="t-note">Couldn’t load: {B.data.failed.slice(0, 12).join(', ')}{B.data.failed.length > 12 ? '…' : ''}</div>}
          </Panel>
        </div>
      )}
    </>
  );
}
