import { Link } from 'react-router-dom';
import { useApp } from '../../store/AppContext.jsx';
import { useMemo, useState } from 'react';
import { useTerminal, useNow, useDataset } from '../live.jsx';
import { Panel, Info, Chg, Spark, Age, fmt, cx, Pill, heat, heatText, AnimNum } from '../ui.jsx';
import { regimeHistory, QUAD } from '../regime.js';

export const GROUPS = {
  US: ['^GSPC', '^NDX', '^IXIC', '^DJI', '^RUT', 'ES=F', 'NQ=F', 'YM=F'],
  India: ['^NSEI', '^BSESN', '^NSEBANK', '^CNXIT', '^NSEMDCP50', '^INDIAVIX'],
  Europe: ['^STOXX50E', '^GDAXI', '^FTSE', '^FCHI'],
  Asia: ['^N225', '^HSI', '000001.SS', '^KS11', '^TWII', '^AXJO'],
  Rates: ['^IRX', '^FVX', '^TNX', '^TYX', 'ZN=F'],
  FX: ['DX-Y.NYB', 'EURUSD=X', 'USDJPY=X', 'GBPUSD=X', 'USDINR=X', 'USDCNY=X', 'AUDUSD=X', 'USDCHF=X'],
  Commodities: ['GC=F', 'SI=F', 'CL=F', 'BZ=F', 'NG=F', 'HG=F', 'PL=F', 'ZW=F', 'ZC=F', 'ZS=F'],
  Crypto: ['BTC-USD', 'ETH-USD'],
  Volatility: ['^VIX', '^VIX9D', '^VIX3M', '^VVIX', '^VXN', '^MOVE'],
};
const isYield = (s) => /^\^(IRX|FVX|TNX|TYX)$/.test(s);

/** Live quote table; rows flash green/red when the price changes */
export function QuoteTable({ symbols, go, compact, showSpark = true }) {
  const { quotes, openChart } = useTerminal();
  useNow();
  return (
    <table className="t-tbl t-quotes">
      <thead><tr><th>Name</th><th>Last</th><th>Chg</th><th>%</th>{showSpark && !compact && <th>Today</th>}<th>Age</th></tr></thead>
      <tbody>{symbols.map((s) => {
        const q = quotes.get(s);
        if (!q) return <tr key={s}><td className="txt t-dim">{s}</td><td colSpan={showSpark && !compact ? 5 : 4} className="t-dim">waiting…</td></tr>;
        const y = isYield(s);
        return (
          <tr key={s} className={cx('click', Date.now() - (q.changedAt || 0) < 1300 && (q.dir > 0 ? 'flash-up' : q.dir < 0 ? 'flash-dn' : ''))} onClick={() => openChart(s, q.n)} title={`${q.n} (${s}) · click for chart`}>
            <td className="txt" style={{ maxWidth: 170, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{q.n}</td>
            <td className="px" key={q.changedAt}>{fmt(q.p, y ? 3 : undefined)}{y ? '%' : ''}</td>
            <td><Chg v={y ? q.ch * 100 : q.ch} dp={y ? 1 : q.p > 1000 ? 1 : 2} suffix={y ? 'bp' : ''} /></td>
            <td><Chg v={q.chp} /></td>
            {showSpark && !compact && <td><Spark data={q.spark} w={70} h={18} /></td>}
            <td><Age t={q.t} /></td>
          </tr>
        );
      })}</tbody>
    </table>
  );
}

/** Risk-on / risk-off from today's cross-asset moves */
export function riskGauge(quotes) {
  const q = (s) => quotes.get(s)?.chp;
  const pair = (a, b) => (q(a) != null && q(b) != null ? q(a) - q(b) : null);
  const audjpy = q('AUDUSD=X') != null && q('USDJPY=X') != null ? q('AUDUSD=X') + q('USDJPY=X') : null;
  const sig = [
    ['S&P 500 up', q('^GSPC'), 1], ['VIX down', q('^VIX'), -1], ['High-yield bonds up', q('HYG'), 1], ['Small caps beat large', pair('IWM', 'SPY'), 1],
    ['Cyclicals beat defensives', pair('XLY', 'XLP'), 1], ['High beta beats low vol', pair('SPHB', 'SPLV'), 1], ['Copper beats gold', pair('HG=F', 'GC=F'), 1],
    ['AUD/JPY up', audjpy, 1], ['Emerging markets up', q('EEM'), 1], ['Treasuries down (TLT)', q('TLT'), -1], ['Dollar down', q('DX-Y.NYB'), -1], ['Bitcoin up', q('BTC-USD'), 1],
  ].filter(([, v]) => v != null).map(([label, v, sign]) => ({ label, v, on: Math.sign(v * sign) }));
  const score = sig.length ? sig.reduce((s, x) => s + x.on, 0) / sig.length : null;
  return { score, sig };
}

export default function World({ go }) {
  const [region, choose] = useState('Both');
  const [expanded, setExpanded] = useState(false);
  const { contractPlans, mode } = useApp();
  const { quotes, version, news, api, openChart } = useTerminal();
  const now = useNow();
  const macro = useDataset('macro', () => api.terminal.macro(), { ttl: 6 * 3600e3 });
  const cal = useDataset('calendar', () => api.terminal.calendar(), { ttl: 20 * 60e3 });
  const regime = useMemo(() => (macro.data ? regimeHistory(macro.data, new Date().toISOString().slice(0, 10)).at(-1) : null), [macro.data]);
  const rg = useMemo(() => riskGauge(quotes), [version]); // eslint-disable-line
  const tiles = useMemo(() => (region!=='Both'?GROUPS[region]:[...GROUPS.US.slice(0, 5), ...GROUPS.India.slice(0, 5), 'XLK', 'SMH', 'XLC', 'XLY', 'XLF', 'XLI', 'XLB', 'XLE', 'XLV', 'XLP', 'XLU', 'XLRE']).map((s) => quotes.get(s)).filter(Boolean), [version,region]); // eslint-disable-line
  const upcoming = (cal.data?.events || []).filter((e) => Date.parse(e.date) > now - 3600e3 && e.impact === 'high' && ['INR', 'USD'].includes(e.currency)).slice(0, 7);
  const g = rg.score;
  return (
    <>
      <div className="t-title"><h1>MON · Market monitor</h1><p>India and US indices, futures and market breadth. Select a row to open its chart.</p><Info k="process" /></div>
      <div className="t-row t-focus">
        {['Both','India','US'].map(v=><button key={v} className="t-btn" aria-pressed={v===region} onClick={()=>choose(v)}>{v}</button>)}
        <Link className="t-btn" to="/markets">Market Tools</Link>
        {['India', 'US'].filter(name => region === 'Both' || region === name).map(name => {
          const code = name === 'India' ? 'IN' : 'US';
          const count = contractPlans.filter(t => t.market === code).length;
          return <Link key={code} className="t-btn" to={'/derivatives?market=' + code + '&tab=plans'}>Plans · {name} ({count} {mode})</Link>;
        })}
      </div>
      <div className="t-grid t-monitor">
        {region!=='India' && <Panel className={region==='US'?'c8':'c6'} title="United States"  info="heat"><QuoteTable symbols={GROUPS.US} go={go} /></Panel>}
        {region!=='US' && <Panel className={region==='India'?'c8':'c6'} title="India" info="INDIAVIX"><QuoteTable symbols={GROUPS.India} go={go} /></Panel>}
        <Panel className="c4" title="Risk-on / risk-off" info="riskOnOff" right={g != null && <Pill tone={g > 0.2 ? 'up' : g < -0.2 ? 'dn' : 'amb'}>{g > 0.2 ? 'Risk-on' : g < -0.2 ? 'Risk-off' : 'Mixed'}</Pill>}>
          {g == null ? <div className="t-dim">Waiting for prices…</div> : <>
            <div className="t-gauge" style={{ margin: '8px 0 4px' }}><b style={{ left: `${((g + 1) / 2) * 100}%` }} /></div>
            <div className="t-row t-dim" style={{ justifyContent: 'space-between', fontSize: 10.5 }}><span>RISK-OFF</span><span className="mono">{(g * 100).toFixed(0)}</span><span>RISK-ON</span></div>
            <table className="t-tbl" style={{ marginTop: 6 }}><tbody>{rg.sig.map((x) => <tr key={x.label}><td className="txt">{x.label}</td><td><Chg v={x.v} /></td><td>{x.on > 0 ? <span className="up">ON</span> : x.on < 0 ? <span className="dn">OFF</span> : '—'}</td></tr>)}</tbody></table>
            <div className="t-note">Today’s % moves (pairs: the difference). {rg.sig.length} signals. More in SENT.</div>
          </>}
        </Panel>
        <Panel className={region === 'Both' ? 'c4' : 'c8'} title={'Heat map · ' + (region === 'Both' ? 'indices and US sectors' : region)} info="heat">
          <div className="t-heat">{tiles.map((q) => { const v = q.chp ?? 0; return <div key={q.s} onClick={() => openChart(q.s, q.n)} style={{ background: heat(v, 2.5), color: heatText(v, 2.5) }} title={`${q.n} · click for chart`}><b>{q.n}</b><span>{v > 0 ? '+' : ''}{v.toFixed(2)}%</span></div>; })}</div>
        </Panel>
        <Panel className="c4" title="Macro regime" info="regime" right={<button className="t-btn sm" onClick={() => go('REGIME')}>REGIME ›</button>}>
          {!regime ? <div className="t-dim">{macro.error ? `Macro data unavailable: ${macro.error}` : 'Loading macro data…'}</div> : <>
            <div className="t-big t-amb" style={{ fontSize: 18 }}>{QUAD[regime.key].label}</div>
            <div className="t-mut" style={{ marginBottom: 8 }}>{QUAD[regime.key].text}</div>
            <div className="t-kv">
              <span>Growth score <Info k="growthScore" /></span><b className={regime.growth >= 0 ? 'up' : 'dn'}>{regime.growth.toFixed(2)}</b>
              <span>Inflation score <Info k="inflationScore" /></span><b className={regime.inflation >= 0 ? 'dn' : 'up'}>{regime.inflation.toFixed(2)}</b>
              <span>Financial conditions <Info k="conditionsScore" /></span><b className={regime.conditions >= 0 ? 'up' : 'dn'}>{regime.conditions?.toFixed(2) ?? '—'}</b>
              <span>Fed</span><b>{regime.fed === 1 ? 'Cutting' : regime.fed === -1 ? 'Hiking' : 'On hold'}</b>
            </div>
            <div className="t-note">Tends to favour: {QUAD[regime.key].favours}.</div>
          </>}
        </Panel>
        <Panel className="c6" title="High impact · India and US" info="calendar" right={<button className="t-btn sm" onClick={() => go('CAL')}>CAL ›</button>}>
          {cal.loading && !cal.data ? <div className="t-dim">Loading…</div> : !upcoming.length ? <div className="t-dim">No upcoming high-impact events in this feed{cal.data?.errors?.calendar ? ` (calendar feed: ${cal.data.errors.calendar})` : ''}.</div> :
            <table className="t-tbl"><tbody>{upcoming.map((e) => <tr key={e.id}><td className="txt"><span className="t-amb mono">{e.currency}</span> {e.title}</td><td className="t-mut">{new Date(e.date).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td><td>{e.forecast ? `f ${e.forecast}` : ''}</td></tr>)}</tbody></table>}
        </Panel>
        <Panel className="c6" title="Latest headlines" info="news" right={<button className="t-btn sm" onClick={() => go('NEWS')}>NEWS ›</button>}>
          <div className="t-news">{news.slice(0, 8).map((h) => <div key={h.id || h.title} className={cx(h.fresh && now - h.fresh < 6000 && 'fresh')}><span className="meta"><i>{h.source}</i><Age t={h.at} /></span><span>{h.link ? <a href={h.link} target="_blank" rel="noopener noreferrer">{h.title}</a> : h.title}</span><span /></div>)}{!news.length && <div className="t-dim" style={{ display: 'block' }}>Waiting for headlines…</div>}</div>
        </Panel>
        <button className="t-btn c12" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Hide global markets' : 'Show global markets, commodities and currencies'}
        </button>
        {expanded && <>
        <Panel className="c6" title="Europe"><QuoteTable symbols={GROUPS.Europe} go={go} /></Panel>
        <Panel className="c6" title="Asia-Pacific"><QuoteTable symbols={GROUPS.Asia} go={go} /></Panel>
        <Panel className="c6" title="US rates" info="DGS10"><QuoteTable symbols={GROUPS.Rates} go={go} /><div className="t-note">Yields in %, changes in basis points (1bp = 0.01%). Full curve in ECO.</div></Panel>
        <Panel className="c6" title="Currencies" info="DTWEXBGS"><QuoteTable symbols={GROUPS.FX} go={go} /></Panel>
        <Panel className="c6" title="Commodities" info="DCOILWTICO"><QuoteTable symbols={GROUPS.Commodities} go={go} /></Panel>
        <Panel className="c6" title="Volatility & crypto" info="vixTerm"><QuoteTable symbols={[...GROUPS.Volatility, ...GROUPS.Crypto]} go={go} /></Panel>
        </>}
      </div>
    </>
  );
}
