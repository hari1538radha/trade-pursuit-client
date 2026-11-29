import { useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Spark, Loading, Err, DBar, cx, fmt, Pill } from '../ui.jsx';
import { mean, sd } from '../calc.js';

export const SECTIONS = [
  ['inflation', 'A · Inflation', 'Is inflation accelerating or decelerating?'],
  ['growth', 'B · Growth', 'Is the economy expanding or contracting?'],
  ['labour', 'C · Labour market', 'Is the job market tightening or cooling?'],
  ['rates', 'D · Rates & central banks', 'Is policy restrictive or easing?'],
  ['liquidity', 'E · Liquidity & financial conditions', 'Is money entering or leaving markets?'],
  ['credit', 'F · Credit', 'Are credit conditions improving or deteriorating?'],
  ['fx', 'G · Currencies', 'Where is the dollar going, and the rupee?'],
  ['commodities', 'H · Commodities', 'What are input costs doing?'],
  ['fiscal', 'I · Fiscal', 'How much is the government borrowing?'],
  ['global', 'J · Global', 'What is happening outside the US?'],
];
const TT = { contentStyle: { background: 'var(--t-tip)', border: '1px solid var(--line2)', borderRadius: 4, fontSize: 12 }, labelStyle: { color: 'var(--t-amber)' } };
const per = (pts) => { if (pts.length < 3) return 12; const d = (Date.parse(pts.at(-1)[0]) - Date.parse(pts.at(-3)[0])) / 2 / 864e5; return d < 10 ? 52 : d < 45 ? 12 : d < 120 ? 4 : 1; };

/** The series as shown (level, % on a year, or change), oldest first */
export function shown(s) {
  const pts = s.points, k = per(pts);
  if (s.show === 'yoy') return pts.map((p, i) => (i >= k ? [p[0], (p[1] / pts[i - k][1] - 1) * 100] : null)).filter(Boolean);
  if (s.show === 'diff') return pts.map((p, i) => (i ? [p[0], p[1] - pts[i - 1][1]] : null)).filter(Boolean);
  return pts;
}
export function rowFor(id, s) {
  const x = shown(s); if (!x.length) return null;
  const k = per(s.points), last = x.at(-1), prev = x.at(-2), yr = x[Math.max(0, x.length - 1 - k)];
  const hist = x.slice(-10 * k).map((p) => p[1]);
  const z = hist.length > 8 && sd(hist) ? (last[1] - mean(hist)) / sd(hist) : null;
  return { id, src: s, name: s.name, unit: s.show === 'yoy' ? '%' : s.unit, show: s.show, hot: s.hot, date: last[0], v: last[1], prev: prev?.[1], d: prev ? last[1] - prev[1] : null, y: yr ? last[1] - yr[1] : null, z, spark: x.slice(-3 * k), freq: k };
}
const unitTxt = (r, v) => (v == null ? '—' : r.unit === '%' ? `${v.toFixed(2)}%` : r.unit === 'k' ? `${Math.round(v).toLocaleString()}k` : r.unit === '$bn' ? `$${Math.round(v).toLocaleString()}bn` : r.unit === '₹' ? `₹${v.toFixed(2)}` : r.unit === '$' ? `$${v.toFixed(2)}` : r.unit === '$/t' ? `$${Math.round(v).toLocaleString()}` : fmt(v, 2));
const fmtD = (d, f) => (f >= 52 ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : f >= 12 ? d.slice(0, 7) : `${d.slice(0, 4)} Q${Math.floor(+d.slice(5, 7) / 3) + 1}`);

function SectionTable({ rows }) {
  const { openSeries } = useTerminal();
  return (
    <table className="t-tbl">
      <thead><tr><th>Indicator</th><th>Latest</th><th>Prev.</th><th>Chg</th><th>1y chg</th><th>vs 10y</th><th>3 years</th><th>As of</th></tr></thead>
      <tbody>{rows.map((r) => {
        const dir = r.d == null ? 0 : Math.sign(r.d);
        return (
          <tr key={r.id} className="click" title="Click for the full history" onClick={(e) => { if (e.target.closest('.t-info')) return; openSeries(r.id, { name: r.name, unit: r.unit, show: r.show, points: shown(r.src) }); }}>
            <td className="txt"><span className="t-row" style={{ gap: 4, flexWrap: 'nowrap' }}>{r.name}<Info k={r.id} /></span></td>
            <td><b>{unitTxt(r, r.v)}</b></td>
            <td className="t-mut">{unitTxt(r, r.prev)}</td>
            <td className={cx(dir * r.hot > 0 ? 'amb-up' : '', dir === 0 ? 't-dim' : dir > 0 ? 't-amb' : 't-cy')}>{r.d == null ? '—' : `${r.d > 0 ? '▲' : r.d < 0 ? '▼' : '='} ${Math.abs(r.d) < 10 ? Math.abs(r.d).toFixed(2) : Math.round(Math.abs(r.d)).toLocaleString()}`}</td>
            <td className="t-mut">{r.y == null ? '—' : `${r.y > 0 ? '+' : ''}${Math.abs(r.y) < 10 ? r.y.toFixed(2) : Math.round(r.y).toLocaleString()}`}</td>
            <td title={r.z == null ? '' : `${r.z.toFixed(2)} standard deviations from its 10-year average`}><DBar v={r.z ?? 0} /></td>
            <td><Spark data={r.spark} w={84} h={20} color="var(--t-cyan)" /></td>
            <td className="t-mut">{fmtD(r.date, r.freq)}</td>
          </tr>
        );
      })}</tbody>
    </table>
  );
}

function read(sec, R) {
  const g = (id) => R[id];
  const out = [];
  if (sec === 'inflation' && g('CPILFESL')) {
    const c = g('CPILFESL'), pts = c.spark; const a3 = pts.length > 3 ? ((1 + (pts.at(-1)[1] - pts.at(-4)[1]) / 100) ** 4 - 1) * 100 : null;
    out.push(`Core CPI ${c.v.toFixed(2)}% on a year, ${c.d > 0 ? 'up' : c.d < 0 ? 'down' : 'flat'} from ${c.prev?.toFixed(2)}%.`);
    if (g('PCEPILFE')) out.push(`Core PCE (the Fed’s target measure) ${g('PCEPILFE').v.toFixed(1)}% vs the 2% goal.`);
    if (g('T10YIE')) out.push(`Markets expect ${g('T10YIE').v.toFixed(2)}% inflation over 10 years.`);
  }
  if (sec === 'growth' && g('CFNAI')) out.push(`Activity index ${g('CFNAI').v.toFixed(2)} (0 = trend growth; below −0.7 on average has signalled recession).`);
  if (sec === 'labour' && g('UNRATE')) { out.push(`Unemployment ${g('UNRATE').v.toFixed(1)}%${g('UNRATE').y != null ? `, ${g('UNRATE').y > 0 ? 'up' : 'down'} ${Math.abs(g('UNRATE').y).toFixed(1)} pt on a year` : ''}.`); if (g('SAHMREALTIME')) out.push(`Sahm indicator ${g('SAHMREALTIME').v.toFixed(2)} (recession signal at 0.50).`); }
  if (sec === 'rates' && g('DFEDTARU') && g('DGS10')) { out.push(`Fed funds ${g('DFEDTARU').v.toFixed(2)}%, 10-year ${g('DGS10').v.toFixed(2)}%, real 10-year ${g('DFII10')?.v.toFixed(2) ?? '—'}%.`); if (g('T10Y2Y')) out.push(`Curve 10y−2y ${(g('T10Y2Y').v * 100).toFixed(0)}bp: ${g('T10Y2Y').v < 0 ? 'inverted' : 'positive'}.`); }
  if (sec === 'liquidity' && g('NFCI')) out.push(`Financial conditions ${g('NFCI').v.toFixed(2)}: ${g('NFCI').v < 0 ? 'looser than average' : 'tighter than average'}.`);
  if (sec === 'credit' && g('BAMLH0A0HYM2')) out.push(`High-yield spread ${g('BAMLH0A0HYM2').v.toFixed(2)}%, ${g('BAMLH0A0HYM2').y > 0 ? 'wider' : 'tighter'} than a year ago.`);
  if (sec === 'fx' && g('DTWEXBGS')) out.push(`Broad dollar ${g('DTWEXBGS').y > 0 ? 'stronger' : 'weaker'} than a year ago (${g('DTWEXBGS').y > 0 ? '+' : ''}${g('DTWEXBGS').y.toFixed(1)}).${g('DEXINUS') ? ` Rupee ₹${g('DEXINUS').v.toFixed(2)} per dollar.` : ''}`);
  return out;
}

export default function Economy() {
  const { api } = useTerminal();
  const M = useDataset('macro', () => api.terminal.macro(), { ttl: 6 * 3600e3 });
  const [sec, setSec] = useState('all');
  const R = useMemo(() => { if (!M.data) return {}; const o = {}; for (const [id, s] of Object.entries(M.data.series)) { const r = rowFor(id, s); if (r) o[id] = { ...r, section: s.section }; } return o; }, [M.data]);
  const liq = useMemo(() => {
    const S = M.data?.series; if (!S?.WALCL || !S?.WTREGEN) return null;
    const m = (s) => new Map(s.points.map((p) => [p[0], p[1]]));
    const tga = S.WTREGEN.points, rrp = S.RRPONTSYD ? S.RRPONTSYD.points : [];
    const at = (pts, d) => { let v = null; for (const p of pts) { if (p[0] > d) break; v = p[1]; } return v; };
    void m;
    return S.WALCL.points.slice(-260).map(([d, w]) => ({ d, v: w - (at(tga, d) ?? 0) - (at(rrp, d) ?? 0) }));
  }, [M.data]);
  const curve = useMemo(() => {
    const S = M.data?.series; if (!S) return null;
    const ten = [['1M', 'DGS1MO'], ['3M', 'DGS3MO'], ['6M', 'DGS6MO'], ['1Y', 'DGS1'], ['2Y', 'DGS2'], ['3Y', 'DGS3'], ['5Y', 'DGS5'], ['7Y', 'DGS7'], ['10Y', 'DGS10'], ['20Y', 'DGS20'], ['30Y', 'DGS30']].filter(([, id]) => S[id]);
    const at = (pts, back) => pts[Math.max(0, pts.length - 1 - back)]?.[1];
    return ten.map(([m, id]) => ({ m, now: S[id].last?.[1] ?? at(S[id].points, 0), m1: at(S[id].points, 4), y1: at(S[id].points, 52) }));
  }, [M.data]);
  const spreads = useMemo(() => { const S = M.data?.series; if (!S?.T10Y2Y) return null; const b = new Map((S.T10Y3M?.points || []).map((p) => [p[0], p[1]])); const r = new Map((S.DFII10?.points || []).map((p) => [p[0], p[1]])), n = new Map((S.DGS10?.points || []).map((p) => [p[0], p[1]])); return S.T10Y2Y.points.slice(-520).map(([d, v]) => ({ d, s2: v, s3: b.get(d) ?? null, real: r.get(d) ?? null, nom: n.get(d) ?? null })); }, [M.data]);
  if (M.loading && !M.data) return <><Head /><Loading what="about 90 economic series from FRED" note="First load can take 20–30 seconds; it is cached for 6 hours after that." /></>;
  if (M.error && !M.data) return <><Head /><Err msg={M.error} retry={() => M.reload(true)} /></>;
  const list = sec === 'all' ? SECTIONS : SECTIONS.filter((s) => s[0] === sec);
  return (
    <>
      <Head />
      <div className="t-row" style={{ marginBottom: 8 }}>
        <div className="t-seg">{[['all', 'ALL'], ...SECTIONS.map(([k, l]) => [k, l.split(' · ')[0]])].map(([k, l]) => <button key={k} className={cx(sec === k && 'on')} onClick={() => setSec(k)} title={SECTIONS.find((s) => s[0] === k)?.[1]}>{l}</button>)}</div>
        <span className="t-mut" style={{ fontSize: 11.5 }}>{Object.keys(R).length} series · source FRED (St. Louis Fed){M.data?.missing?.length ? ` · not available: ${M.data.missing.length}` : ''}{M.data?.stale ? ' · showing last good copy' : ''}</span>
        <Info k="surprise" />
      </div>
      <div className="t-grid">
        {list.map(([k, title, q]) => {
          const rows = Object.values(R).filter((r) => r.section === k);
          if (!rows.length) return <Panel key={k} className="c6" title={title}><div className="t-dim">No series available for this section right now.</div></Panel>;
          const notes = read(k, R);
          return (
            <Panel key={k} className={rows.length > 8 ? 'c12' : 'c6'} title={title} info={k === 'global' ? 'global' : k === 'rates' ? 'curve' : k === 'liquidity' ? 'netLiquidity' : k === 'credit' ? 'creditDivergence' : k === 'fiscal' ? 'auctions' : k === 'inflation' ? 'disinflation' : k === 'growth' ? 'PMI' : k === 'fx' ? 'DXY' : k === 'commodities' ? 'copperGold' : 'UNRATE'} right={<span className="t-mut">{q}</span>}>
              <SectionTable rows={rows} />
              {notes.length > 0 && <div className="t-note">{notes.join(' ')}</div>}
            </Panel>
          );
        })}
        {(sec === 'all' || sec === 'rates') && curve?.length > 3 && (
          <Panel className="c6" title="US Treasury yield curve" info="curve" right={<span className="t-mut">now · 1 month ago · 1 year ago</span>}>
            <div style={{ height: 230 }}><ResponsiveContainer><LineChart data={curve} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="m" tick={{ fontSize: 11, fill: 'var(--muted)' }} /><YAxis domain={['auto', 'auto']} tick={{ fontSize: 11, fill: 'var(--muted)' }} width={36} tickFormatter={(v) => `${v.toFixed(1)}%`} /><Tooltip {...TT} formatter={(v) => `${v?.toFixed(2)}%`} />
              <Line dataKey="y1" name="1 year ago" stroke="var(--dim)" strokeDasharray="4 4" dot={false} /><Line dataKey="m1" name="1 month ago" stroke="var(--t-cyan)" strokeWidth={1.2} dot={false} /><Line dataKey="now" name="Now" stroke="var(--t-amber)" strokeWidth={2.2} dot />
            </LineChart></ResponsiveContainer></div>
            <div className="t-note">Shape change matters more than level: short rates falling fastest = cuts priced (bull steepening); long rates rising fastest = inflation or debt worries (bear steepening).</div>
          </Panel>
        )}
        {(sec === 'all' || sec === 'rates') && spreads && (
          <Panel className="c6" title="Curve spreads and real vs nominal" info="T10Y2Y">
            <div style={{ height: 230 }}><ResponsiveContainer><LineChart data={spreads} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10.5, fill: 'var(--muted)' }} minTickGap={50} tickFormatter={(d) => d.slice(0, 4)} /><YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} width={34} tickFormatter={(v) => `${v.toFixed(1)}`} /><Tooltip {...TT} formatter={(v) => `${v?.toFixed(2)}%`} /><ReferenceLine y={0} stroke="var(--dim)" />
              <Line dataKey="s2" name="10y − 2y" stroke="var(--t-amber)" dot={false} strokeWidth={1.5} /><Line dataKey="s3" name="10y − 3m" stroke="var(--t-violet)" dot={false} strokeWidth={1.2} /><Line dataKey="real" name="10y real" stroke="var(--t-up)" dot={false} strokeWidth={1.2} /><Line dataKey="nom" name="10y nominal" stroke="var(--t-cyan)" dot={false} strokeWidth={1.2} />
            </LineChart></ResponsiveContainer></div>
            <div className="t-note"><span className="t-amb">— 10y−2y</span> · <span style={{ color: 'var(--t-violet)' }}>— 10y−3m</span> · <span className="up">— 10y real</span> · <span className="t-cy">— 10y nominal</span> (last 10 years). The gap between nominal and real is market inflation expectations.</div>
          </Panel>
        )}
        {(sec === 'all' || sec === 'liquidity') && liq?.length > 10 && (
          <Panel className="c6" title="Fed net liquidity" info="netLiquidity" right={<Pill tone={liq.at(-1).v > liq[Math.max(0, liq.length - 14)].v ? 'up' : 'dn'}>{liq.at(-1).v > liq[Math.max(0, liq.length - 14)].v ? 'Rising over 3 months' : 'Falling over 3 months'}</Pill>}>
            <div style={{ height: 200 }}><ResponsiveContainer><LineChart data={liq} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid stroke="var(--t-grid)" /><XAxis dataKey="d" tick={{ fontSize: 10.5, fill: 'var(--muted)' }} minTickGap={50} tickFormatter={(d) => d.slice(0, 4)} /><YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} width={46} tickFormatter={(v) => `${(v / 1000).toFixed(1)}T`} /><Tooltip {...TT} formatter={(v) => `$${Math.round(v).toLocaleString()}bn`} />
              <Line dataKey="v" name="Net liquidity" stroke="var(--t-amber)" dot={false} strokeWidth={1.6} />
            </LineChart></ResponsiveContainer></div>
            <div className="t-note">Fed balance sheet − Treasury cash account − reverse repo, last 5 years. A proxy, not the whole story.</div>
          </Panel>
        )}
      </div>
    </>
  );
}
const Head = () => <div className="t-title"><h1>ECO · Economy</h1><p>The top-down picture: inflation, growth, jobs, rates, liquidity, credit, currencies, commodities, fiscal and global. Monthly figures appear only once published. The bar shows how unusual the latest reading is against its last 10 years.</p><Info k="process" /></div>;
