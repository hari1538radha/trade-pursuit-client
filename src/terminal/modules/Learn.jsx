import { useState } from 'react';
import { Panel, Info, Pill } from '../ui.jsx';
import { G } from '../glossary.js';

const STEPS = [
  ['Determine the macro regime', 'Inflation, growth, central-bank policy, bond yields, credit spreads and liquidity.', 'Bullish, bearish or neutral environment, with the reason.', 'REGIME · ECO'],
  ['Identify strong sectors', 'Sector returns, earnings growth, relative strength and flows.', 'Three to five leading sectors, and the ones to avoid.', 'SECT · BRDTH'],
  ['Screen individual companies', 'Accelerating revenue, earnings growth, improving margins, cash flow, sensible debt, improving estimates.', 'A shortlist.', 'EQ (US fundamentals)'],
  ['Examine positioning', 'Ownership changes, FPI activity, derivatives positioning, short interest, volume.', 'Supportive or adverse positioning.', 'FLOW · EQ volume'],
  ['Technical analysis', 'Weekly and daily structure, liquidity levels, relative strength, moving averages, VWAP, volume profile.', 'Direction and the levels that matter.', 'EQ'],
  ['Build the trade', 'Entry, stop, invalidation, target, holding period, size, portfolio exposure.', 'A complete plan.', 'SCORE · RISK'],
  ['Monitor and review', 'Compare what happens with the thesis; update when earnings, data or price change the picture.', 'Hold, add, reduce or exit.', 'CAL · NEWS · journal'],
];
const SCHEDULE = [
  ['Daily', 'Index trends, Treasury and real yields, dollar, VIX, credit spreads, sector performance, breadth, relative strength, futures positioning, major company news', 'GLOBE · MON · HEAT · MOVE · SENT · SECT · BRDTH · NEWS'],
  ['Weekly', 'CFTC positioning, fund flows, sector rotation, breadth trend, volatility trend, liquidity (Fed balance sheet, TGA, reverse repo)', 'FLOW · SECT · PERF · ECO (liquidity)'],
  ['Monthly', 'CPI, PPI, jobs, retail sales, industrial production, regional surveys, money supply', 'ECO · REGIME'],
  ['Quarterly', 'GDP, earnings, guidance, filings, sector outlook', 'ECO · EQ (filings)'],
  ['Event-driven', 'Fed, ECB, RBI decisions, CPI and jobs days, earnings, budgets, central-bank speeches, geopolitics', 'CAL · DESK · NEWS'],
];
const LEVELS = [
  ['Level 1 · Essential', ['CPI, core CPI, PCE, PPI', 'GDP, PMI, industrial production, retail sales', 'Central-bank rates', 'US 2Y and 10Y yields and real yields', 'DXY and major currencies', 'Crude oil and copper', 'Revenue, EPS and earnings growth', 'EBITDA, operating margins, free cash flow', 'P/E, EV/EBITDA, ROIC', 'Market structure, support and resistance', 'VWAP, moving averages and volume', 'Relative strength and ATR']],
  ['Level 2 · Advanced', ['Yield-curve analysis', 'Liquidity and financial conditions', 'Credit spreads', 'Earnings revisions', 'Sector rotation', 'FII/DII and ETF flows', 'Futures and options positioning', 'Volume profile', 'Cumulative volume delta', 'Market breadth', 'Relative valuation', 'Multi-timeframe structure']],
  ['Level 3 · Professional / quant', ['Macro regime modelling', 'Factor investing', 'Quantitative screening', 'Covariance and correlation', 'Options volatility surfaces', 'Dealer gamma estimates', 'Statistical arbitrage', 'Cointegration', 'Risk parity', 'Volatility targeting', 'Stress testing', 'Event-driven analysis']],
];
const SOURCES = [
  ['FRED (St. Louis Fed)', 'https://fred.stlouisfed.org', 'Yields, inflation, jobs, growth, liquidity, credit, dollar, fiscal, global series', true],
  ['BLS', 'https://www.bls.gov', 'CPI and jobs release dates (and the data, via FRED)', true],
  ['Federal Reserve', 'https://www.federalreserve.gov', 'FOMC dates, press releases, balance sheet (via FRED)', true],
  ['SEC EDGAR', 'https://www.sec.gov/edgar/search/', 'US company financials (XBRL) and filings', true],
  ['CFTC', 'https://www.cftc.gov/MarketReports/CommitmentsofTraders/', 'Commitments of Traders positioning', true],
  ['US Treasury (TreasuryDirect)', 'https://home.treasury.gov', 'Auction results and schedule', true],
  ['Yahoo Finance', 'https://finance.yahoo.com', 'Prices for indices, stocks, ETFs, futures, FX, crypto (free; some delayed)', true],
  ['Forex Factory', 'https://www.forexfactory.com/calendar', 'Weekly economic calendar', true],
  ['News feeds', '', 'Fed, ECB, RBI press releases; Investing.com, MarketWatch, CNBC, BBC, FXStreet, Economic Times, Moneycontrol, Mint, Business Standard', true],
  ['BEA', 'https://www.bea.gov', 'GDP, PCE, corporate profits (used via FRED)', true],
  ['RBI DBIE', 'https://data.rbi.org.in', 'Indian rates, liquidity, banking, forex reserves: no free automated feed wired in', false],
  ['NSE India', 'https://www.nseindia.com', 'F&O open interest, participant positions, FII/DII: the site doesn’t allow automated access', false],
  ['SEBI / NSDL', 'https://www.fpi.nsdl.co.in', 'FPI investment data: not wired in yet', false],
  ['MoSPI', 'https://mospi.gov.in', 'India GDP, CPI, IIP: India CPI comes via FRED where available', false],
];

export default function Learn() {
  const [q, setQ] = useState('');
  const terms = Object.entries(G).filter(([, [t, d]]) => !q || t.toLowerCase().includes(q.toLowerCase()) || d.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a[1][0].localeCompare(b[1][0]));
  return (
    <>
      <div className="t-title"><h1>LEARN · Process & glossary</h1><p>Think like a portfolio manager, not an indicator collector: macro → sector → company → earnings → positioning → technicals → risk → execution.</p></div>
      <div className="t-grid">
        <Panel className="c6" title="Four layers, five questions" info="process">
          <table className="t-tbl"><tbody>{[['Macro', 'What is the environment: economy, inflation, rates, currencies, liquidity?', 'ECO · REGIME'], ['Fundamentals', 'Which companies will grow, generate cash and outperform?', 'EQ'], ['Positioning & flows', 'Where is money moving, and how crowded are trades?', 'FLOW · SENT · BRDTH'], ['Technicals', 'Where to enter, manage risk and exit?', 'EQ · SCORE']].map(([a, b, c]) => <tr key={a}><td className="txt"><b className="t-amb">{a}</b></td><td className="txt">{b}</td><td className="t-mut">{c}</td></tr>)}</tbody></table>
          <ol style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 12.5, lineHeight: 1.6 }}><li>What is the market environment?</li><li>Which sectors and stocks are likely to benefit?</li><li>What is the market already pricing in?</li><li>What would confirm or invalidate the trade?</li><li>Where is the best risk-adjusted entry?</li></ol>
        </Panel>
        <Panel className="c6" title="What to check, and when" info="schedule">
          <table className="t-tbl"><tbody>{SCHEDULE.map(([f, w, m]) => <tr key={f}><td className="txt"><b className="t-amb">{f}</b></td><td className="txt">{w}</td><td className="t-mut">{m}</td></tr>)}</tbody></table>
          <div className="t-note">Always check the next market-moving release before opening a position, and don’t trade on an old reading once a new one has changed the picture.</div>
        </Panel>
        <Panel className="c12" title="The seven-step process">
          <table className="t-tbl"><thead><tr><th>Step</th><th>Look at</th><th>Output</th><th>Where</th></tr></thead><tbody>{STEPS.map(([s, l, o, w], i) => <tr key={s}><td className="txt"><b className="t-amb">{i + 1}. {s}</b></td><td className="txt">{l}</td><td className="txt">{o}</td><td className="t-mut">{w}</td></tr>)}</tbody></table>
          <div className="t-note">Holding period changes the weights: a long-term investment, a 2–10 day swing and an intraday trade share the macro and company work, but the timing and the timeframes differ (monthly/weekly/daily vs daily/4H vs 1H/15M/5M). A lower-timeframe signal shouldn’t override a major higher-timeframe level.</div>
        </Panel>
        {LEVELS.map(([t, items]) => <Panel key={t} className="c4" title={t}><ol style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.6 }}>{items.map((x) => <li key={x}>{x}</li>)}</ol></Panel>)}
        <Panel className="c12" title="Data sources">
          <table className="t-tbl"><tbody>{SOURCES.map(([n, u, w, on]) => <tr key={n}><td className="txt">{u ? <a href={u} target="_blank" rel="noopener noreferrer">{n}</a> : n}</td><td className="txt t-mut">{w}</td><td>{on ? <Pill tone="up">in the Terminal</Pill> : <Pill>not wired in</Pill>}</td></tr>)}</tbody></table>
          <div className="t-note">All free, public sources. Paid data (Bloomberg, ISM PMIs, analyst estimates, options flow, NSE participant data) isn’t included; the panels that would need it say so.</div>
        </Panel>
        <Panel className="c12" title={`Glossary · ${terms.length} terms`} right={<input className="t-in" placeholder="Search terms" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 200 }} />}>
          <div style={{ columns: '340px 3', columnGap: 18 }}>{terms.map(([k, [t, d]]) => <div key={k} style={{ breakInside: 'avoid', marginBottom: 10, fontSize: 12.5, lineHeight: 1.5 }}><b className="t-cy">{t}</b><div className="t-mut">{d}</div></div>)}</div>
        </Panel>
      </div>
    </>
  );
}
void Info;
