import { useMemo } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Loading, Err, Chg, Pill, fmt } from '../ui.jsx';
import { QuoteTable, riskGauge } from './World.jsx';
import { align, perf } from '../calc.js';

const RATIOS = [
  ['HYG', 'IEF', 'Junk bonds vs Treasuries', 'Credit appetite: rising = investors happy to take credit risk', 'creditDivergence'],
  ['XLY', 'XLP', 'Cyclicals vs defensives', 'Consumer discretionary vs staples: rising = confidence in the consumer', 'riskOnOff'],
  ['IWM', 'SPY', 'Small caps vs large caps', 'Rising = broad risk appetite and easier financing', 'riskOnOff'],
  ['SPHB', 'SPLV', 'High beta vs low volatility', 'Rising = investors reaching for risk', 'riskOnOff'],
  ['RSP', 'SPY', 'Equal weight vs cap weight', 'Rising = broad participation; falling = a few giants carry the index', 'equalWeight'],
  ['HG=F', 'GC=F', 'Copper vs gold', 'Growth metal vs safe haven: rising = growth optimism, usually with higher yields', 'copperGold'],
  ['EEM', 'SPY', 'Emerging markets vs US', 'Rising = global risk appetite and a softer dollar', 'riskOnOff'],
  ['SMH', 'SPY', 'Semiconductors vs S&P 500', 'The cycle’s leaders: rising = growth and AI appetite', 'riskOnOff'],
];
const TT = { contentStyle: { background: 'var(--t-tip)', border: '1px solid var(--line2)', borderRadius: 4, fontSize: 12 }, labelStyle: { color: 'var(--t-amber)' } };

export default function Sentiment({ go }) {
  const { api, quotes, version } = useTerminal();
  const syms = [...new Set(RATIOS.flatMap((r) => [r[0], r[1]]))];
  const H = useDataset('hist2:sent', () => api.terminal.history(syms, 2), { ttl: 30 * 60e3 });
  const rg = useMemo(() => riskGauge(quotes), [version]); // eslint-disable-line
  const q = (s) => quotes.get(s)?.p;
  const term = q('^VIX') && q('^VIX3M') ? q('^VIX') / q('^VIX3M') : null, term9 = q('^VIX9D') && q('^VIX') ? q('^VIX9D') / q('^VIX') : null;
  const ratios = useMemo(() => {
    if (!H.data) return null;
    return RATIOS.map(([a, b, name, why, info]) => {
      const A = H.data.series[a]?.closes, B = H.data.series[b]?.closes; if (!A || !B) return { a, b, name, why, info, missing: true };
      const r = align(A, B).map(([d, x, y]) => [d, x / y]);
      return { a, b, name, why, info, line: r.slice(-252).map(([d, v]) => ({ d, v })), m1: perf(r, 21), m3: perf(r, 63) };
    });
  }, [H.data]);
  const score = ratios ? ratios.filter((r) => !r.missing).reduce((s, r) => s + Math.sign(r.m1 || 0), 0) / ratios.filter((r) => !r.missing).length : null;
  return (
    <>
      <div className="t-title"><h1>SENT · Risk appetite</h1><p>Are investors reaching for risk or hiding? Volatility, its term structure, credit, and the ratios that turn first at turning points.</p><Info k="riskOnOff" /></div>
      <div className="t-grid">
        <Panel className="c4" title="Volatility & term structure" info="vixTerm">
          <QuoteTable symbols={['^VIX9D', '^VIX', '^VIX3M', '^VVIX', '^VXN', '^MOVE', '^INDIAVIX']} go={go} compact />
          <div className="t-kv" style={{ marginTop: 8 }}>
            <span>VIX ÷ VIX 3-month</span><b className={term > 1 ? 'dn' : 'up'}>{term ? term.toFixed(2) : '—'}</b>
            <span>VIX 9-day ÷ VIX</span><b className={term9 > 1 ? 'dn' : 'up'}>{term9 ? term9.toFixed(2) : '—'}</b>
          </div>
          <div className="t-note">{term == null ? '' : term > 1 ? 'Backwardation: short-term fear is above long-term — markets are paying up for immediate protection.' : term > 0.9 ? 'Flat term structure: some nerves.' : 'Contango (normal): no acute stress priced.'} <Info k="MOVE" /> <Info k="VVIX" /></div>
        </Panel>
        <Panel className="c4" title="Today · cross-asset" info="riskOnOff" right={rg.score != null && <Pill tone={rg.score > 0.2 ? 'up' : rg.score < -0.2 ? 'dn' : 'amb'}>{rg.score > 0.2 ? 'Risk-on' : rg.score < -0.2 ? 'Risk-off' : 'Mixed'}</Pill>}>
          {rg.score != null && <><div className="t-gauge" style={{ margin: '8px 0' }}><b style={{ left: `${((rg.score + 1) / 2) * 100}%` }} /></div>
            <table className="t-tbl"><tbody>{rg.sig.map((x) => <tr key={x.label}><td className="txt">{x.label}</td><td><Chg v={x.v} /></td><td>{x.on > 0 ? <span className="up">ON</span> : <span className="dn">OFF</span>}</td></tr>)}</tbody></table></>}
        </Panel>
        <Panel className="c4" title="Safe havens today" info="riskOnOff">
          <QuoteTable symbols={['GC=F', 'TLT', 'GLD', 'USDJPY=X', 'USDCHF=X', 'DX-Y.NYB', 'BTC-USD']} go={go} compact />
          <div className="t-note">Gold, Treasuries, yen and franc rising together (USD/JPY and USD/CHF falling) is the classic flight to safety.</div>
        </Panel>
        <Panel className="c12" title="Risk ratios · 1 year" info="riskOnOff" right={score != null && <Pill tone={score > 0.25 ? 'up' : score < -0.25 ? 'dn' : 'amb'}>{score > 0.25 ? 'Appetite rising' : score < -0.25 ? 'Appetite falling' : 'Mixed'} over a month</Pill>}>
          {H.loading && !H.data ? <Loading what="ratio histories" /> : H.error && !H.data ? <Err msg={H.error} retry={() => H.reload(true)} /> : (
            <div className="t-grid">{ratios.map((r) => (
              <div key={r.name} className="c3" style={{ border: '1px solid var(--line)', borderRadius: 3, padding: 8 }}>
                <div className="t-row" style={{ justifyContent: 'space-between' }}><b style={{ fontSize: 12 }}>{r.name}</b><Info k={r.info} text={r.why} title={r.name} /></div>
                <div className="mono t-dim" style={{ fontSize: 10.5 }}>{r.a} ÷ {r.b}</div>
                {r.missing ? <div className="t-dim">no data</div> : <>
                  <div style={{ height: 70 }}><ResponsiveContainer><LineChart data={r.line} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}><XAxis dataKey="d" hide /><YAxis hide domain={['auto', 'auto']} /><Tooltip {...TT} formatter={(v) => fmt(v, 4)} /><Line dataKey="v" stroke={r.m1 >= 0 ? 'var(--t-up)' : 'var(--t-dn)'} dot={false} strokeWidth={1.4} /></LineChart></ResponsiveContainer></div>
                  <div className="t-row mono" style={{ fontSize: 11, justifyContent: 'space-between' }}><span>1M <Chg v={r.m1} dp={1} /></span><span>3M <Chg v={r.m3} dp={1} /></span></div>
                </>}
              </div>
            ))}</div>
          )}
          <div className="t-note">Each line is one asset divided by another. Rising = the riskier side is winning. When several turn together, the market’s mood is changing. Put/call ratios aren’t available from a free feed <Info k="putCall" />.</div>
        </Panel>
      </div>
    </>
  );
}
