import { useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Loading, Err, DBar, Pill, cx } from '../ui.jsx';
import { regimeHistory, forwardByRegime, QUAD, SIGNALS } from '../regime.js';

const ASSETS = [['^GSPC', 'S&P 500'], ['^NDX', 'Nasdaq 100'], ['^NSEI', 'NIFTY 50'], ['GC=F', 'Gold']];
const COL = { goldilocks: 'var(--t-up)', reflation: 'var(--t-amber)', slowdown: 'var(--t-cyan)', stagflation: 'var(--t-dn)' };
const TT = { contentStyle: { background: 'var(--t-tip)', border: '1px solid var(--line2)', borderRadius: 4, fontSize: 12 }, labelStyle: { color: 'var(--t-amber)' } };
const sp = (x) => (x == null ? '—' : `${x > 0 ? '+' : ''}${x.toFixed(1)}%`);

export default function Regime() {
  const { api } = useTerminal();
  const M = useDataset('macro', () => api.terminal.macro(), { ttl: 6 * 3600e3 });
  const H = useDataset('hist20:regime', () => api.terminal.history(ASSETS.map((a) => a[0]), 20), { ttl: 6 * 3600e3 });
  const [h, setH] = useState(3);
  const today = new Date().toISOString().slice(0, 10);
  const rows = useMemo(() => (M.data ? regimeHistory(M.data, today) : null), [M.data]); // eslint-disable-line
  const fwd = useMemo(() => (rows && H.data ? Object.fromEntries(ASSETS.map(([s]) => [s, forwardByRegime(rows, H.data.series[s]?.closes)])) : null), [rows, H.data]);
  if (M.loading && !M.data) return <><Head /><Loading what="the macro data" /></>;
  if (M.error && !M.data) return <><Head /><Err msg={M.error} retry={() => M.reload(true)} /></>;
  if (!rows?.length) return <><Head /><Err msg="Not enough data to classify the regime yet." /></>;
  const cur = rows.at(-1);
  const verdict = (s) => {
    const f = fwd?.[s]; if (!f?.regime?.[cur.key]?.[h] || !f.all?.[h]) return null;
    const r = f.regime[cur.key][h], a = f.all[h], edge = r.mean - a.mean;
    return { r, a, edge, tone: edge > 0.75 ? 'up' : edge < -0.75 ? 'dn' : 'amb', text: edge > 0.75 ? 'Supportive' : edge < -0.75 ? 'Unfavourable' : 'Neutral' };
  };
  return (
    <>
      <Head />
      <div className="t-grid">
        <Panel className="c5" title="Where we are" info="regime" right={<span className="t-mut">as of {cur.d}</span>}>
          <div className="t-quad" style={{ height: 230, marginBottom: 8 }}>
            <span className="lbl" style={{ left: 6, top: 4, color: COL.stagflation }}>Stagflation</span><span className="lbl" style={{ right: 6, top: 4, color: COL.reflation }}>Reflation</span>
            <span className="lbl" style={{ left: 6, bottom: 4, color: COL.slowdown }}>Disinflationary slowdown</span><span className="lbl" style={{ right: 6, bottom: 4, color: COL.goldilocks }}>Goldilocks</span>
            <span className="lbl t-dim" style={{ left: '50%', bottom: -16, transform: 'translateX(-50%)' }}>growth →</span><span className="lbl t-dim" style={{ left: -4, top: '50%', transform: 'rotate(-90deg) translateX(-50%)', transformOrigin: 'left' }}>inflation →</span>
            {rows.slice(-12).map((r, i, a) => <i key={r.d} title={`${r.d}: ${QUAD[r.key].label}`} style={{ position: 'absolute', left: `${50 + Math.max(-2.4, Math.min(2.4, r.growth)) * 20}%`, top: `${50 - Math.max(-2.4, Math.min(2.4, r.inflation)) * 20}%`, width: i === a.length - 1 ? 14 : 6, height: i === a.length - 1 ? 14 : 6, marginLeft: i === a.length - 1 ? -7 : -3, marginTop: i === a.length - 1 ? -7 : -3, borderRadius: '50%', background: i === a.length - 1 ? COL[r.key] : 'var(--muted)', opacity: 0.35 + (i / a.length) * 0.65, boxShadow: i === a.length - 1 ? `0 0 12px ${COL[r.key]}` : 'none' }} />)}
          </div>
          <div className="t-row" style={{ justifyContent: 'space-between', marginTop: 18 }}><span className="t-big" style={{ color: COL[cur.key], fontSize: 20 }}>{QUAD[cur.key].label}</span><Pill tone="cy">Fed {cur.fed === 1 ? 'cutting' : cur.fed === -1 ? 'hiking' : 'on hold'}</Pill></div>
          <div className="t-mut">{QUAD[cur.key].text}. Tends to favour: {QUAD[cur.key].favours}.</div>
          <div className="t-note">Dots: the last 12 months, newest brightest. Scores are z-scores: 0 = normal for the last 10 years.</div>
        </Panel>
        <Panel className="c7" title="The signals behind it" info="growthScore">
          <table className="t-tbl">
            <thead><tr><th>Signal</th><th>Now</th><th>vs 10 years</th></tr></thead>
            <tbody>{[['growth', 'Growth', cur.growth], ['inflation', 'Inflation', cur.inflation], ['conditions', 'Financial conditions (+ = easing)', cur.conditions]].map(([g, label, score]) => [
              <tr key={g} className="grp"><td colSpan={2}>{label}</td><td><DBar v={score ?? 0} /> <span className="mono">{score?.toFixed(2) ?? '—'}</span></td></tr>,
              ...SIGNALS[g].map((s) => { const p = cur.parts[g].find((x) => x.key === s.key); return <tr key={s.key}><td className="txt">{s.label}</td><td>{p?.raw == null ? '—' : p.raw.toFixed(2)}</td><td>{p ? <><DBar v={p.z} /> <span className="mono">{p.z.toFixed(2)}</span></> : <span className="t-dim">no data</span>}</td></tr>; }),
            ])}</tbody>
          </table>
          <div className="t-note">2-year yield {cur.y2chg == null ? '—' : `${cur.y2chg > 0 ? 'up' : 'down'} ${Math.abs(cur.y2chg * 100).toFixed(0)}bp`} over 3 months: the market’s read on where policy is heading. Credit conditions: {cur.credit}.</div>
        </Panel>

        <Panel className="c12" title="What happened next in each regime" info="fwdReturns" right={<div className="t-seg">{[1, 3, 6].map((x) => <button key={x} className={cx(h === x && 'on')} onClick={() => setH(x)}>{x}M</button>)}</div>}>
          {H.loading && !H.data ? <Loading what="20 years of prices" /> : H.error && !H.data ? <Err msg={H.error} retry={() => H.reload(true)} /> : (
            <table className="t-tbl">
              <thead><tr><th>Market</th><th>Now: {QUAD[cur.key].label}</th>{Object.keys(QUAD).map((k) => <th key={k} style={{ color: COL[k] }}>{QUAD[k].label}</th>)}<th>All months</th><th>Fed cutting</th><th>Fed hiking</th></tr></thead>
              <tbody>{ASSETS.map(([s, name]) => {
                const f = fwd?.[s], v = verdict(s);
                if (!f) return <tr key={s}><td className="txt">{name}</td><td colSpan={8} className="t-dim">no price history</td></tr>;
                const cell = (x) => (x ? <span>{sp(x.mean)} <span className="t-dim">· {Math.round(x.up)}% up · {x.n}</span></span> : '—');
                return <tr key={s}><td className="txt"><b>{name}</b></td><td>{v ? <Pill tone={v.tone}>{v.text}</Pill> : '—'}</td>{Object.keys(QUAD).map((k) => <td key={k} style={k === cur.key ? { background: 'var(--t-amber-soft)' } : null}>{cell(f.regime[k]?.[h])}</td>)}<td>{cell(f.all?.[h])}</td><td>{cell(f.fed?.[1]?.[h])}</td><td>{cell(f.fed?.[-1]?.[h])}</td></tr>;
              })}</tbody>
            </table>
          )}
          <div className="t-note">Average return over the next {h} month{h > 1 ? 's' : ''} from every month-end since about 2008, the share of times it was higher, and the number of months. “Supportive” = at least 0.75 points better than the all-months average. Windows overlap and regimes cluster, so samples are smaller than they look. A framework, not a forecast.</div>
        </Panel>

        <Panel className="c8" title="Growth and inflation scores, last 10 years" info="inflationScore">
          <div style={{ height: 230 }}><ResponsiveContainer><LineChart data={rows.slice(-121)} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10.5, fill: 'var(--muted)' }} minTickGap={50} tickFormatter={(d) => d.slice(0, 4)} /><YAxis domain={[-2.5, 2.5]} tick={{ fontSize: 11, fill: 'var(--muted)' }} width={30} /><ReferenceLine y={0} stroke="var(--dim)" /><Tooltip {...TT} formatter={(v) => v?.toFixed(2)} />
            <Line dataKey="growth" name="Growth" stroke="var(--t-up)" dot={false} strokeWidth={1.6} /><Line dataKey="inflation" name="Inflation" stroke="var(--t-dn)" dot={false} strokeWidth={1.6} /><Line dataKey="conditions" name="Conditions" stroke="var(--t-cyan)" dot={false} strokeWidth={1.1} />
          </LineChart></ResponsiveContainer></div>
          <div className="t-note"><span className="up">— growth</span> · <span className="dn">— inflation</span> · <span className="t-cy">— financial conditions</span></div>
        </Panel>
        <Panel className="c4" title="Regime by month" info="regime">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 2 }}>{rows.slice(-120).map((r) => <i key={r.d} title={`${r.d.slice(0, 7)}: ${QUAD[r.key].label}`} style={{ height: 14, background: COL[r.key], opacity: 0.85, borderRadius: 1 }} />)}</div>
          <div className="t-row" style={{ marginTop: 8, fontSize: 11 }}>{Object.keys(QUAD).map((k) => <span key={k} className="t-row" style={{ gap: 4 }}><i style={{ width: 9, height: 9, background: COL[k], display: 'inline-block' }} />{QUAD[k].label}</span>)}</div>
          <div className="t-note">Last 10 years, one square per month, left to right. Regimes rarely flip in a single month; look for persistence across several readings.</div>
        </Panel>
      </div>
    </>
  );
}
const Head = () => <div className="t-title"><h1>REGIME · Regime & outlook</h1><p>Growth direction × inflation direction, plus policy and financial conditions, built from several signals each, using only data that was public at the time. Then: what US stocks, the Nasdaq, NIFTY and gold did next in each regime.</p><Info k="regime" /></div>;
