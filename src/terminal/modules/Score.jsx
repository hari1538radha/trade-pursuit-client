import { useEffect, useMemo, useState } from 'react';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Loading, Err, Pill, fmt, cx } from '../ui.jsx';
import { technicals, fundamentalsView, autoScores, weighted, tradePlan, rotation, SCORE_WEIGHTS } from '../calc.js';
import { regimeHistory } from '../regime.js';
import { benchFor } from './Equity.jsx';
import { US_SECTORS, IN_SECTORS } from './Sectors.jsx';

const LABELS = { macro: 'Macro environment', sector: 'Sector strength', fundamentals: 'Company fundamentals', revisions: 'Earnings revisions', positioning: 'Institutional positioning', technicals: 'Technical structure & relative strength', valuation: 'Valuation & risk' };
const INFO = { macro: 'regime', sector: 'rrg', fundamentals: 'margins', revisions: 'revisions', positioning: 'obv', technicals: 'structureTrend', valuation: 'erp' };
export const CHECKLIST = [
  ['1. Macro', ['Economic growth direction', 'Inflation direction', 'Central-bank policy and rate expectations', 'Treasury yields and real yields', 'Credit spreads and liquidity', 'Currency and commodity exposure']],
  ['2. Sector', ['Sector versus benchmark performance', 'Sector earnings revisions', 'Industry growth and demand', 'Sector fund flows']],
  ['3. Fundamentals', ['Revenue and EPS growth', 'Operating and gross margins', 'Free cash flow and cash conversion', 'ROIC and balance sheet', 'Valuation against peers', 'Management guidance and risks']],
  ['4. Positioning', ['FII/DII or institutional ownership changes', 'Futures and options positioning', 'Short interest and borrow costs', 'Relative volume and sentiment']],
  ['5. Technicals', ['Weekly and daily structure', 'Higher highs / higher lows or lower highs / lower lows', 'Major liquidity and support/resistance', 'VWAP and moving averages', 'Volume profile and relative strength', 'Entry confirmation and invalidation']],
  ['6. Risk & execution', ['Trade thesis and catalyst', 'Entry and stop-loss', 'Risk per share and position size', 'Target and reward-to-risk', 'Portfolio and correlation exposure', 'Exit conditions']],
];
const SIC = [[/semiconductor/i, 'SMH'], [/software|computer|data processing|prepackaged|electronic/i, 'XLK'], [/pharmaceutical|biolog|medical|surgical|health|hospital|diagnostic/i, 'XLV'], [/bank|savings|finance|insurance|security brokers|investment|credit/i, 'XLF'], [/petroleum|crude|oil|natural gas|drilling/i, 'XLE'], [/retail|restaurant|motor vehicle|apparel|hotel|auto|home build/i, 'XLY'], [/food|beverage|tobacco|soap|household|grocery/i, 'XLP'], [/electric services|utilit|water supply|gas distribution/i, 'XLU'], [/real estate|reit/i, 'XLRE'], [/telephone|communication|cable|broadcast|advertis|motion picture/i, 'XLC'], [/chemical|steel|metal|mining|paper|glass|cement/i, 'XLB'], [/aircraft|machinery|construction|railroad|trucking|air courier|industrial|engineering|defense/i, 'XLI']];
const sectorGuess = (sym, sic) => (/\.(NS|BO)$/.test(sym) ? '^NSEI' : (SIC.find(([re]) => re.test(sic || ''))?.[1] || 'SPY'));
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

export default function Score({ arg, go }) {
  const { api } = useTerminal();
  const sym = (arg || 'AAPL').toUpperCase();
  const [input, setInput] = useState(sym);
  useEffect(() => setInput(sym), [sym]);
  const E = useDataset(`eq:${sym}`, () => api.terminal.equity(sym), { ttl: 10 * 60e3, deps: [sym] });
  const bench = benchFor(sym);
  const [sector, setSector] = useState(null);
  const sic = E.data?.fundamentals?.sic;
  const sec = sector || sectorGuess(sym, sic);
  const H = useDataset(`hist2:score:${bench}:${sec}`, () => api.terminal.history([...new Set([bench, sec, 'SPY', '^NSEI'])], 2), { ttl: 30 * 60e3, deps: [bench, sec] });
  const M = useDataset('macro', () => api.terminal.macro(), { ttl: 6 * 3600e3 });
  const tech = useMemo(() => (E.data?.bars ? technicals(E.data.bars, H.data?.series?.[bench]?.closes) : null), [E.data, H.data, bench]);
  const fund = useMemo(() => (E.data?.fundamentals && tech ? fundamentalsView(E.data.fundamentals, tech.price) : null), [E.data, tech]);
  const regime = useMemo(() => (M.data ? regimeHistory(M.data, new Date().toISOString().slice(0, 10)).at(-1) : null), [M.data]);
  const rot = useMemo(() => { const s = H.data?.series; const b = sec === '^NSEI' || sec === 'SPY' ? null : s?.[sec]?.closes; return b && s?.[bench === '^NSEI' ? '^NSEI' : 'SPY']?.closes ? rotation(b, s[bench === '^NSEI' ? '^NSEI' : 'SPY'].closes) : null; }, [H.data, sec, bench]);
  const tenYear = M.data?.series?.DGS10?.last?.[1];
  const auto = useMemo(() => autoScores({ regime, rotation: rot, fund, tech, tenYear }), [regime, rot, fund, tech, tenYear]);
  const key = `tp.term.score.${sym}`;
  const [over, setOver] = useState(() => read(key, {}));
  const [weights, setWeights] = useState(() => read('tp.term.weights', SCORE_WEIGHTS));
  const [checks, setChecks] = useState(() => read(`tp.term.check.${sym}`, {}));
  const [notes, setNotes] = useState(() => read(`tp.term.notes.${sym}`, ''));
  const [risk, setRisk] = useState(() => read('tp.term.planrisk', { capital: 100000, riskPct: 0.5, pv: 1 }));
  useEffect(() => { setOver(read(key, {})); setChecks(read(`tp.term.check.${sym}`, {})); setNotes(read(`tp.term.notes.${sym}`, '')); setSector(null); }, [sym]); // eslint-disable-line
  useEffect(() => store(key, over), [over]); // eslint-disable-line
  useEffect(() => store('tp.term.weights', weights), [weights]);
  useEffect(() => store(`tp.term.check.${sym}`, checks), [checks]); // eslint-disable-line
  useEffect(() => store(`tp.term.notes.${sym}`, notes), [notes]); // eslint-disable-line
  useEffect(() => store('tp.term.planrisk', risk), [risk]);
  const scores = Object.fromEntries(Object.keys(SCORE_WEIGHTS).map((k) => [k, over[k] ?? auto.scores[k] ?? (k === 'revisions' ? 5 : null)]));
  const total = weighted(scores, weights);
  const plan = useMemo(() => tradePlan({ score: total, tech, capital: risk.capital, riskPct: risk.riskPct, pointValue: risk.pv }), [total, tech, risk]);
  const done = Object.values(checks).filter(Boolean).length;
  const wsum = Object.values(weights).reduce((a, b) => a + b, 0);
  return (
    <>
      <div className="t-title"><h1>SCORE · Scorecard & plan</h1><form className="t-row" onSubmit={(e) => { e.preventDefault(); if (input.trim()) go('SCORE', input.trim().toUpperCase()); }}><input className="t-in" value={input} onChange={(e) => setInput(e.target.value.toUpperCase())} style={{ width: 160 }} /><button className="t-btn" type="submit">GO</button></form><p>Score each layer of the research process, then turn it into a plan with entry, invalidation, target and size.</p><button className="t-btn" onClick={() => go('EQ', sym)}>EQ {sym} ›</button></div>
      {E.loading && !E.data ? <Loading what={sym} /> : E.error && !E.data ? <Err msg={E.error} retry={() => E.reload(true)} /> : (
        <div className="t-grid">
          <Panel className="c7" title={`Research scorecard · ${E.data.meta?.name || sym}`} info="scorecard" right={<span className="t-row">sector <select className="t-sel" value={sec} onChange={(e) => setSector(e.target.value)}>{[['SPY', 'US market (SPY)'], ...US_SECTORS.map(([s, n]) => [s, `US ${n} (${s})`]), ['^NSEI', 'India market (NIFTY)'], ...IN_SECTORS.map(([s, n]) => [s, `India ${n}`])].map(([s, n]) => <option key={s} value={s}>{n}</option>)}</select></span>}>
            <table className="t-tbl">
              <thead><tr><th>Category</th><th>Weight %</th><th>Score 0–10</th><th></th><th>Why</th></tr></thead>
              <tbody>{Object.keys(SCORE_WEIGHTS).map((k) => (
                <tr key={k}>
                  <td className="txt">{LABELS[k]} <Info k={INFO[k]} /></td>
                  <td><input className="t-in" type="number" value={weights[k]} onChange={(e) => setWeights((w) => ({ ...w, [k]: Math.max(0, +e.target.value || 0) }))} style={{ width: 52, textAlign: 'right' }} /></td>
                  <td><input type="range" min="0" max="10" step="0.5" value={scores[k] ?? 5} onChange={(e) => setOver((o) => ({ ...o, [k]: +e.target.value }))} style={{ width: 110, accentColor: 'var(--t-amber)' }} /> <b className="mono" style={{ display: 'inline-block', width: 30 }}>{scores[k] == null ? '—' : scores[k].toFixed(1)}</b></td>
                  <td>{over[k] != null ? <button className="t-btn sm" onClick={() => setOver((o) => { const n = { ...o }; delete n[k]; return n; })} title="Back to the automatic score">AUTO</button> : auto.scores[k] != null ? <Pill tone="cy">auto</Pill> : <Pill>manual</Pill>}</td>
                  <td className="txt t-mut" style={{ fontSize: 11.5 }}>{over[k] != null ? 'Your score' : auto.why[k] || (k === 'revisions' ? 'Analyst estimates aren’t free data: set this yourself' : k === 'fundamentals' ? 'No SEC filings for this listing: set this yourself' : '')}</td>
                </tr>
              ))}</tbody>
            </table>
            <div className="t-row" style={{ marginTop: 12, gap: 18, alignItems: 'center' }}>
              <div><div className="t-mut" style={{ fontSize: 11 }}>Weighted score</div><div className="t-big t-amb" style={{ fontSize: 30 }}>{total == null ? '—' : total.toFixed(1)}<span className="t-dim" style={{ fontSize: 14 }}> / 10</span></div></div>
              <div style={{ flex: 1, minWidth: 200 }}><div className="t-gauge"><b style={{ left: `${((total ?? 5) / 10) * 100}%` }} /></div><div className="t-row t-dim" style={{ justifyContent: 'space-between', fontSize: 10.5, marginTop: 3 }}><span>0 weak</span><span>5</span><span>strong 10</span></div></div>
              {wsum !== 100 && <Pill tone="amb">weights add to {wsum}% (scaled)</Pill>}
            </div>
            <div className="t-note">A screening score, not a probability of success or a recommendation. A poor reward-to-risk or a thesis-breaking event overrides it.</div>
          </Panel>
          <Panel className="c5" title="Trade plan" info="plan">
            <div className="t-row" style={{ marginBottom: 8 }}>
              {[['capital', 'Account'], ['riskPct', 'Risk %'], ['pv', 'Point value']].map(([k, l]) => <label key={k} className="t-mut" style={{ fontSize: 11 }}>{l}<br /><input className="t-in" type="number" step="any" value={risk[k]} onChange={(e) => setRisk((r) => ({ ...r, [k]: +e.target.value || 0 }))} style={{ width: 90 }} /></label>)}
            </div>
            {!plan ? <div className="t-dim">Waiting for data…</div> : plan.dir === 'wait' ? <><Pill tone="amb">WAIT</Pill><div className="t-note" style={{ fontSize: 12.5 }}>{plan.reason}</div></> : (
              <>
                <div className="t-row" style={{ gap: 10, marginBottom: 8 }}><Pill tone={plan.dir === 'long' ? 'up' : 'dn'}>{plan.dir === 'long' ? 'LONG BIAS' : 'SHORT BIAS'}</Pill><span className="t-mut">conviction {total >= 8 || total <= 2 ? 'high' : 'moderate'}</span></div>
                <div className="t-kv" style={{ fontSize: 13 }}>
                  <span>Entry (current price)</span><b>{fmt(plan.entry)}</b>
                  <span>Invalidation (stop)</span><b className="dn">{fmt(plan.stop)}</b>
                  <span>Target (nearest level)</span><b className="up">{fmt(plan.target)}</b>
                  <span>Reward : risk</span><b className={plan.rr >= 2 ? 'up' : 'dn'}>{plan.rr?.toFixed(2)} : 1</b>
                  <span>Size at {risk.riskPct}% risk</span><b className="t-amb">{plan.size == null ? '—' : Math.floor(plan.size).toLocaleString()}</b>
                  <span>Money at risk</span><b>{plan.riskMoney.toLocaleString(undefined, { maximumFractionDigits: 0 })}</b>
                </div>
                {plan.reason && <div className="t-note t-amb">{plan.reason}</div>}
              </>
            )}
            <div className="t-note">Rules: long bias at 6.5+ unless the chart is in a downtrend, short bias at 3.5 or less unless it’s in an uptrend. Stop = beyond the last swing (and at least 1 ATR) plus a quarter ATR. Target = nearest swing, 52-week, value-area or monthly level beyond 1R. Rules you can check, not advice.</div>
            <label className="t-mut" style={{ fontSize: 11, display: 'block', marginTop: 10 }}>Thesis, catalyst and exit conditions (saved for {sym})<textarea className="t-in" value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} style={{ width: '100%', marginTop: 4, fontFamily: 'var(--font)' }} placeholder="What is the thesis? What would prove it wrong? When do you exit early?" /></label>
          </Panel>
          <Panel className="c12" title={`Research checklist · ${done}/32`} info="checklist" right={<button className="t-btn sm" onClick={() => setChecks({})}>RESET</button>}>
            <div className="t-grid">{CHECKLIST.map(([g, items]) => (
              <div key={g} className="c4">
                <div className="t-pt" style={{ marginBottom: 4 }}>{g}</div>
                {items.map((it) => { const id = `${g}|${it}`; return <label key={id} className="t-check"><input type="checkbox" checked={!!checks[id]} onChange={(e) => setChecks((c) => ({ ...c, [id]: e.target.checked }))} /><span className={cx(checks[id] && 't-mut')} style={checks[id] ? { textDecoration: 'line-through' } : null}>{it}</span></label>; })}
              </div>
            ))}</div>
          </Panel>
        </div>
      )}
    </>
  );
}
