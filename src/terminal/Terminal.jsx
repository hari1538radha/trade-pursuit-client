import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import './terminal.css';
import { TerminalProvider, useTerminal, useNow } from './live.jsx';
import { Info, cx, fmt, Chg, EXCHANGES, exchangeState, globexOpen } from './ui.jsx';
import World from './modules/World.jsx';
import Economy from './modules/Economy.jsx';
import Regime from './modules/Regime.jsx';
import Sectors from './modules/Sectors.jsx';
import Equity from './modules/Equity.jsx';
import Flows from './modules/Flows.jsx';
import Sentiment from './modules/Sentiment.jsx';
import Breadth from './modules/Breadth.jsx';
import Quant from './modules/Quant.jsx';
import Risk from './modules/Risk.jsx';
import Score from './modules/Score.jsx';
import Calendar from './modules/Calendar.jsx';
import NewsMod from './modules/News.jsx';
import Desk from './modules/Desk.jsx';
import Learn from './modules/Learn.jsx';

export const MODULES = [
  { code: 'WORLD', label: 'Market monitor', group: 'Markets', C: World, desc: 'Global indices, rates, FX, commodities, crypto, volatility; risk-on / risk-off' },
  { code: 'ECO', label: 'Economy', group: 'Macro', C: Economy, desc: 'Inflation, growth, jobs, rates, liquidity, credit, FX, commodities, fiscal, global' },
  { code: 'REGIME', label: 'Regime & outlook', group: 'Macro', C: Regime, desc: 'Growth × inflation regime, policy, conditions; what followed in the past' },
  { code: 'CAL', label: 'Calendar', group: 'Macro', C: Calendar, desc: 'Economic releases, US release dates, Treasury auctions' },
  { code: 'DESK', label: 'Gold & Nasdaq desk', group: 'Macro', C: Desk, desc: 'The Macro desk: outlook, events, drivers, regimes, positioning and news for XAUUSD and NQ' },
  { code: 'SECT', label: 'Sectors & rotation', group: 'Markets', C: Sectors, desc: 'US and India sector performance, relative strength and rotation' },
  { code: 'BRDTH', label: 'Breadth', group: 'Markets', C: Breadth, desc: 'Advance/decline, % above 50/200-day, new highs/lows, McClellan' },
  { code: 'SENT', label: 'Risk appetite', group: 'Markets', C: Sentiment, desc: 'VIX term structure, credit, cyclicals vs defensives, safe havens' },
  { code: 'FLOW', label: 'Positioning', group: 'Markets', C: Flows, desc: 'CFTC Commitments of Traders across futures' },
  { code: 'EQ', label: 'Security analysis', group: 'Research', C: Equity, desc: 'Any symbol: chart, structure, technicals, volume, quant, US fundamentals and filings' },
  { code: 'SCORE', label: 'Scorecard & plan', group: 'Research', C: Score, desc: 'Weighted research score, 32-point checklist, rules-based trade plan' },
  { code: 'QUANT', label: 'Quant lab', group: 'Research', C: Quant, desc: 'Correlation matrix, risk statistics, cointegration, risk parity' },
  { code: 'RISK', label: 'Sizing & portfolio', group: 'Research', C: Risk, desc: 'Position sizing, portfolio exposure, beta and value at risk' },
  { code: 'NEWS', label: 'Live news', group: 'Markets', C: NewsMod, desc: 'Central banks, US, India and global headlines as they arrive' },
  { code: 'LEARN', label: 'Process & glossary', group: 'Research', C: Learn, desc: 'The institutional process, what to check when, and every term explained' },
];
const ALIAS = { HOME: 'WORLD', WEI: 'WORLD', MON: 'WORLD', MACRO: 'ECO', ECON: 'ECO', CURVE: 'ECO', GC: 'DESK', XAU: 'DESK', GOLD: 'DESK', SECTOR: 'SECT', ROT: 'SECT', COT: 'FLOW', POS: 'FLOW', VIX: 'SENT', RISKON: 'SENT', CORR: 'QUANT', SIZE: 'RISK', PLAN: 'SCORE', CHECK: 'SCORE', TOP: 'NEWS', N: 'NEWS', HELP: 'LEARN', GLOSS: 'LEARN', BREADTH: 'BRDTH' };
const TAPE = ['^GSPC', '^NDX', '^DJI', '^NSEI', '^BSESN', '^NSEBANK', '^GDAXI', '^FTSE', '^N225', '^HSI', 'GC=F', 'SI=F', 'CL=F', 'DX-Y.NYB', 'EURUSD=X', 'USDJPY=X', 'USDINR=X', '^TNX', '^VIX', 'BTC-USD'];
const TAPE_NAME = { '^GSPC': 'SPX', '^NDX': 'NDX', '^DJI': 'DOW', '^NSEI': 'NIFTY', '^BSESN': 'SENSEX', '^NSEBANK': 'BANKNIFTY', '^GDAXI': 'DAX', '^FTSE': 'FTSE', '^N225': 'NIKKEI', '^HSI': 'HSI', 'GC=F': 'GOLD', 'SI=F': 'SILVER', 'CL=F': 'WTI', 'DX-Y.NYB': 'DXY', 'EURUSD=X': 'EURUSD', 'USDJPY=X': 'USDJPY', 'USDINR=X': 'USDINR', '^TNX': 'UST10Y', '^VIX': 'VIX', 'BTC-USD': 'BTC' };

export function parseCommand(raw) {
  const s = raw.trim().toUpperCase().replace(/\s+GO$/, '');
  if (!s) return null;
  const [a, ...rest] = s.split(/\s+/);
  const code = ALIAS[a] || a;
  if (MODULES.some((m) => m.code === code)) return { fn: code, arg: rest.join(' ') || null };
  if (/^[A-Z0-9^.\-=&_]{1,25}$/.test(a)) return { fn: 'EQ', arg: a }; // a bare symbol opens security analysis
  return null;
}

export default function Terminal() {
  return <TerminalProvider><Shell /></TerminalProvider>;
}

function Shell() {
  const params = useParams();
  const nav = useNavigate();
  const [fnRaw, ...argParts] = (params['*'] || '').split('/');
  const fn = (fnRaw || 'WORLD').toUpperCase();
  const arg = argParts.length ? decodeURIComponent(argParts.join('/')) : null;
  const mod = MODULES.find((m) => m.code === fn) || MODULES[0];
  const go = (f, a) => nav(`/terminal/${f.toLowerCase()}${a ? `/${encodeURIComponent(a)}` : ''}`);
  const main = useRef(null);
  useEffect(() => { main.current?.scrollTo(0, 0); }, [fn, arg]);
  useEffect(() => { document.title = `${mod.code}${arg ? ` ${arg}` : ''} · Terminal`; return () => { document.title = 'Trade Pursuit'; }; }, [mod.code, arg]);
  const groups = ['Markets', 'Macro', 'Research'];
  return (
    <div className="term">
      <TopBar go={go} current={mod.code} />
      <Tape go={go} />
      <div className="t-body">
        <nav className="t-nav" aria-label="Terminal functions">
          {groups.map((g) => (
            <div key={g}>
              <div className="t-navh">{g}</div>
              {MODULES.filter((m) => m.group === g).map((m) => (
                <button key={m.code} className={cx(m.code === mod.code && 'on')} onClick={() => go(m.code)} title={m.desc}><b>{m.code}</b>{m.label}</button>
              ))}
            </div>
          ))}
        </nav>
        <main className="t-main" ref={main}><mod.C arg={arg} go={go} /></main>
      </div>
      <Footer />
    </div>
  );
}

function TopBar({ go, current }) {
  const nav = useNavigate();
  const now = useNow();
  const { conn, lastEvent, demo } = useTerminal();
  const [cmd, setCmd] = useState('');
  const [focus, setFocus] = useState(false);
  const [hi, setHi] = useState(0);
  const inp = useRef(null);
  useEffect(() => {
    const key = (e) => { if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') { e.preventDefault(); inp.current?.focus(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const sug = useMemo(() => {
    const q = cmd.trim().toUpperCase();
    const list = MODULES.filter((m) => !q || m.code.startsWith(q.split(' ')[0]) || m.label.toUpperCase().includes(q)).map((m) => ({ code: m.code, label: m.label, run: () => go(m.code) }));
    if (q && /^[A-Z0-9^.\-=&_]{1,25}$/.test(q) && !MODULES.some((m) => m.code === q)) list.unshift({ code: q, label: `Security analysis for ${q}`, run: () => go('EQ', q) });
    return list.slice(0, 9);
  }, [cmd, go]);
  const submit = (e) => {
    e.preventDefault();
    if (focus && sug[hi] && cmd.trim() && !parseCommand(cmd)) { sug[hi].run(); }
    else { const p = parseCommand(cmd); if (p) go(p.fn, p.arg); else if (sug[hi]) sug[hi].run(); }
    setCmd(''); inp.current?.blur();
  };
  const live = conn === 'live';
  return (
    <header className="t-top">
      <div className="t-logo"><i />TP TERMINAL</div>
      <form className="t-cmd" onSubmit={submit}>
        <input ref={inp} value={cmd} placeholder={`${current} · type a function or symbol (AAPL, RELIANCE.NS, ECO)  /`} onChange={(e) => { setCmd(e.target.value); setHi(0); }}
          onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} spellCheck={false} aria-label="Command"
          onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(sug.length - 1, h + 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); } if (e.key === 'Escape') inp.current?.blur(); }} />
        <button className="go" type="submit">GO</button>
        {focus && sug.length > 0 && <div className="t-sug">{sug.map((s, i) => <button type="button" key={s.code + s.label} className={cx(i === hi && 'on')} onMouseDown={(e) => { e.preventDefault(); s.run(); setCmd(''); inp.current?.blur(); }}><b>{s.code}</b>{s.label}</button>)}</div>}
      </form>
      <div className="t-clocks">
        {EXCHANGES.map((x) => { const st = exchangeState(x, now); return <div key={x.code} className="t-clock" title={`${x.name}: ${st.open ? 'open' : 'closed'} (exchange holidays not included)`}><b>{st.time}</b><span><i className={cx('t-dot', st.open && 'on')} />{x.code}</span></div>; })}
        <div className="t-clock" title="CME Globex futures (gold, Nasdaq, S&P): Sunday 18:00 to Friday 17:00 New York, daily break 17:00–18:00"><b>{globexOpen(now) ? 'OPEN' : 'SHUT'}</b><span><i className={cx('t-dot', globexOpen(now) && 'on')} />CME</span></div>
        <Info k="session" />
      </div>
      <div className="t-conn" title={demo ? 'Preview: prices are sample data and the ticks are simulated' : 'Live connection to the server feed'}>
        <i className={cx('t-dot', live && 'on')} />{demo ? 'SAMPLE' : { live: 'LIVE', connecting: 'CONNECTING', reconnecting: 'RECONNECTING', denied: 'NO ACCESS', closed: 'OFFLINE' }[conn] || conn.toUpperCase()}
        {lastEvent && <span className="t-dim">· {Math.max(0, Math.round((now - lastEvent) / 1000))}s</span>}
        <Info k="live" />
      </div>
      <button className="t-switch" onClick={() => nav('/')} title="Back to the journal"><BookOpen size={14} /> Journal</button>
    </header>
  );
}

function Tape({ go }) {
  const { quotes, version } = useTerminal();
  const items = useMemo(() => TAPE.map((s) => quotes.get(s)).filter(Boolean), [version]); // eslint-disable-line
  if (!items.length) return <div className="t-tape"><span className="t-dim" style={{ paddingLeft: 12 }}>Waiting for prices…</span></div>;
  const row = items.map((q) => <span key={q.s} onClick={() => go('EQ', q.s)} style={{ cursor: 'pointer' }}><b>{TAPE_NAME[q.s] || q.s}</b>{fmt(q.p)} <Chg v={q.chp} /></span>);
  return <div className="t-tape"><div className="t-tape-in">{row}{row}</div></div>;
}

function Footer() {
  const { status, conn, demo, news } = useTerminal();
  return (
    <footer className="t-foot">
      <span><b>FEED</b> {demo ? 'sample (preview)' : conn}</span>
      {status && <span><b>QUOTES</b> {status.quotes}/{status.symbols} · {status.mode === 'batch' ? `batch, ~${Math.round((status.symbols / 20) * (status.stepSeconds || 5) * 1.5)}s cycle` : status.mode === 'single' ? 'single-symbol mode (slower)' : status.mode}</span>}
      {status?.budget && <span><b>YAHOO</b> {status.budget.usedLastMinute}/{status.budget.limit} req/min{status.budget.paused ? ' · paused (rate limit)' : ''}</span>}
      <span><b>NEWS</b> {news.length} headlines{status?.news?.failed ? ` · ${status.news.failed} feeds down` : ''}</span>
      <span style={{ marginLeft: 'auto' }}>Free sources can be delayed by the exchange · statistics, not financial advice · press / to type a command</span>
    </footer>
  );
}
