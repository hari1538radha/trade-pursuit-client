import PageDownload from '../components/PageDownload.jsx';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BookOpen, Sun, Moon, Settings2, ChevronsLeft, ChevronsRight, Globe2, Monitor, LayoutGrid, Flame, Star, LineChart as LineIcon, BarChart3, Coins, Newspaper, Landmark, Compass, CalendarDays, Gem, PieChart, Activity, Gauge, Users, Search as SearchIcon, ClipboardCheck, FlaskConical, Scale, GraduationCap } from 'lucide-react';
import './terminal.css';
import { TerminalProvider, useTerminal, useNow } from './live.jsx';
import { useApp } from '../store/AppContext.jsx';
import { Info, cx, fmt, Chg, EXCHANGES, exchangeState, globexOpen, useTermTheme, Loading } from './ui.jsx';
import { Drawer } from './charts.jsx';
const GlobeMod = lazy(() => import('./modules/Globe.jsx')); // three.js is large: load it only for the globe
const Heat = lazy(() => import('./modules/Heat.jsx'));
const Movers = lazy(() => import('./modules/Movers.jsx'));
const ChartWall = lazy(() => import('./modules/ChartWall.jsx'));
const Watch = lazy(() => import('./modules/Watch.jsx'));
import { useSymbolSearch } from './search.jsx';
const Perf = lazy(() => import('./modules/Perf.jsx'));
const FXC = lazy(() => import('./modules/FXC.jsx'));
const World = lazy(() => import('./modules/World.jsx'));
const Economy = lazy(() => import('./modules/Economy.jsx'));
const Regime = lazy(() => import('./modules/Regime.jsx'));
const Sectors = lazy(() => import('./modules/Sectors.jsx'));
const Equity = lazy(() => import('./modules/Equity.jsx'));
const Flows = lazy(() => import('./modules/Flows.jsx'));
const Sentiment = lazy(() => import('./modules/Sentiment.jsx'));
const Breadth = lazy(() => import('./modules/Breadth.jsx'));
const Quant = lazy(() => import('./modules/Quant.jsx'));
const Risk = lazy(() => import('./modules/Risk.jsx'));
const Score = lazy(() => import('./modules/Score.jsx'));
const Calendar = lazy(() => import('./modules/Calendar.jsx'));
const NewsMod = lazy(() => import('./modules/News.jsx'));
const Desk = lazy(() => import('./modules/Desk.jsx'));
const Learn = lazy(() => import('./modules/Learn.jsx'));

export const MODULES = [
  { code: 'GLOBE', label: '3D world', group: 'Live', C: GlobeMod, I: Globe2, desc: 'Rotating globe: every market, currency and commodity on the map, pulsing as prices tick' },
  { code: 'MON', label: 'Market monitor', group: 'Live', C: World, I: Monitor, desc: 'Global indices, rates, FX, commodities, crypto, volatility; risk-on / risk-off' },
  { code: 'HEAT', label: 'Heat maps', group: 'Live', C: Heat, I: LayoutGrid, desc: 'World → index → sector → stock heat maps, live' },
  { code: 'MOVE', label: 'Top movers', group: 'Live', C: Movers, I: Flame, desc: 'Biggest gainers and losers across every tracked market, live' },
  { code: 'WATCH', label: 'Watchlists', group: 'Live', C: Watch, I: Star, desc: 'Your own lists of any market in the world, saved to your account' },
  { code: 'CHART', label: 'Chart wall', group: 'Live', C: ChartWall, I: LineIcon, desc: 'Up to 9 live charts side by side, 15-minute to weekly' },
  { code: 'PERF', label: 'Performance', group: 'Live', C: Perf, I: BarChart3, desc: 'Every market’s return over 1 day to 3 years, as a heat matrix' },
  { code: 'FXC', label: 'Currency strength', group: 'Live', C: FXC, I: Coins, desc: 'Intraday currency strength, cross rates and the strongest pairing' },
  { code: 'NEWS', label: 'Live news', group: 'Live', C: NewsMod, I: Newspaper, desc: 'Central banks, US, India and global headlines as they arrive' },
  { code: 'ECO', label: 'Economy', group: 'Macro', C: Economy, I: Landmark, desc: 'Inflation, growth, jobs, rates, liquidity, credit, FX, commodities, fiscal, global' },
  { code: 'REGIME', label: 'Regime & outlook', group: 'Macro', C: Regime, I: Compass, desc: 'Growth × inflation regime, policy, conditions; what followed in the past' },
  { code: 'CAL', label: 'Calendar', group: 'Macro', C: Calendar, I: CalendarDays, desc: 'Economic releases, US release dates, Treasury auctions' },
  { code: 'DESK', label: 'Gold & Nasdaq desk', group: 'Macro', C: Desk, I: Gem, desc: 'XAUUSD and NQ: outlook, events, drivers, regimes, positioning and news' },
  { code: 'SECT', label: 'Sectors & rotation', group: 'Markets', C: Sectors, I: PieChart, desc: 'US and India sector performance, relative strength and rotation' },
  { code: 'BRDTH', label: 'Breadth', group: 'Markets', C: Breadth, I: Activity, desc: 'Advance/decline, % above 50/200-day, new highs/lows with names, McClellan' },
  { code: 'SENT', label: 'Risk appetite', group: 'Markets', C: Sentiment, I: Gauge, desc: 'VIX term structure, credit, cyclicals vs defensives, safe havens' },
  { code: 'FLOW', label: 'Positioning', group: 'Markets', C: Flows, I: Users, desc: 'CFTC Commitments of Traders across futures' },
  { code: 'EQ', label: 'Security analysis', group: 'Research', C: Equity, I: SearchIcon, desc: 'Any symbol: 1H/4H/D/W charts, structure, Ichimoku, volume profile, quant, fundamentals' },
  { code: 'SCORE', label: 'Scorecard & plan', group: 'Research', C: Score, I: ClipboardCheck, desc: 'Weighted research score, 32-point checklist, rules-based trade plan' },
  { code: 'QUANT', label: 'Quant lab', group: 'Research', C: Quant, I: FlaskConical, desc: 'Correlation matrix, risk statistics, cointegration, risk parity' },
  { code: 'RISK', label: 'Sizing & portfolio', group: 'Research', C: Risk, I: Scale, desc: 'Position sizing, portfolio exposure, beta and value at risk' },
  { code: 'LEARN', label: 'Process & glossary', group: 'Research', C: Learn, I: GraduationCap, desc: 'The institutional process, what to check when, and every term explained' },
];
const ALIAS = { WL: 'WATCH', WATCHLIST: 'WATCH', LIST: 'WATCH', STRENGTH: 'FXC', CSM: 'FXC', HOME: 'MON', WORLD: 'GLOBE', MAP: 'GLOBE', WEI: 'MON', MONITOR: 'MON', TREE: 'HEAT', HEATMAP: 'HEAT', IMAP: 'HEAT', MOVERS: 'MOVE', MOV: 'MOVE', CHARTS: 'CHART', WALL: 'CHART', G: 'CHART', PERFORMANCE: 'PERF', RET: 'PERF', FX: 'FXC', FXIP: 'FXC', CCY: 'FXC', MACRO: 'ECO', ECON: 'ECO', CURVE: 'ECO', GC: 'DESK', XAU: 'DESK', GOLD: 'DESK', SECTOR: 'SECT', ROT: 'SECT', COT: 'FLOW', POS: 'FLOW', VIX: 'SENT', RISKON: 'SENT', CORR: 'QUANT', SIZE: 'RISK', PLAN: 'SCORE', CHECK: 'SCORE', TOP: 'NEWS', N: 'NEWS', HELP: 'LEARN', GLOSS: 'LEARN', BREADTH: 'BRDTH' };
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

const PREFS_KEY = 'tp.term.prefs';
const DEFAULT_PREFS = { home: 'MON', density: 'cozy', text: 'm', motion: true, tape: true, nav: 'full' };
function usePrefs() {
  const [p, setP] = useState(() => { try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; } catch { return DEFAULT_PREFS; } });
  useEffect(() => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* ignore */ } }, [p]);
  return [p, (patch) => setP((x) => ({ ...x, ...patch }))];
}

function Shell() {
  const params = useParams();
  const { go } = useTerminal();
  const [theme, setTheme] = useTermTheme();
  const [prefs, setPrefs] = usePrefs();
  const [fnRaw, ...argParts] = (params['*'] || '').split('/');
  const raw = (fnRaw || prefs.home || 'MON').toUpperCase();
  const fn = ALIAS[raw] || raw;
  const arg = argParts.length ? decodeURIComponent(argParts.join('/')) : null;
  // each admin sees only the screens the super admin gave them
  const { can } = useApp();
  const allowed = useMemo(() => MODULES.filter((m) => can(`terminal:${m.code}`)), [can]);
  const mod = allowed.find((m) => m.code === fn) || allowed.find((m) => m.code === prefs.home) || allowed[0];
  const main = useRef(null);
  useEffect(() => { main.current?.scrollTo(0, 0); }, [fn, arg]);
  useEffect(() => { document.title = `${mod.code}${arg ? ` ${arg}` : ''} · Terminal`; return () => { document.title = 'Trade Pursuit'; }; }, [mod.code, arg]);
  const core = ['MON','WATCH','CHART','DESK','SECT','NEWS','CAL','RISK'];
  const visible = prefs.allTools ? allowed : allowed.filter(m => core.includes(m.code) || m.code === mod.code);
  const groups = ['Live', 'Macro', 'Markets', 'Research'].filter((g) => visible.some((m) => m.group === g));
  const slim = prefs.nav === 'slim';
  return (
    <div className={cx('term', theme === 'dark' && 'dark', `d-${prefs.density}`, `x-${prefs.text}`, !prefs.motion && 'still')}>
      <TopBar go={go} current={mod} theme={theme} setTheme={setTheme} allowed={allowed} prefs={prefs} setPrefs={setPrefs} />
      {prefs.tape && <Tape />}
      <div className="t-body">
        <nav className={cx('t-nav', slim && 'slim')} aria-label="Terminal functions">
          {groups.map((g) => (
            <div key={g} className="t-navg">
              <div className="t-navh">{slim ? g[0] : g}</div>
              {visible.filter((m) => m.group === g).map((m) => (
                <button key={m.code} className={cx(m.code === mod.code && 'on')} onClick={() => go(m.code)} title={`${m.code} · ${m.label}: ${m.desc}`}><m.I size={15} strokeWidth={1.8} />{!slim && <><span className="lbl">{m.label}</span><b>{m.code}</b></>}</button>
              ))}
            </div>
          ))}
          <button className="t-more-tools" onClick={()=>setPrefs({allTools:!prefs.allTools})} aria-pressed={!!prefs.allTools} title="Toggle full terminal menu">{slim?(prefs.allTools?'−':'+'):prefs.allTools?'Show essentials':'All tools ('+allowed.length+')'}</button>
          <button className="t-navtoggle"  onClick={() => setPrefs({ nav: slim ? 'full' : 'slim' })} title={slim ? 'Expand the menu' : 'Collapse the menu'}>{slim ? <ChevronsRight size={15} /> : <><ChevronsLeft size={15} /> <span className="lbl">Collapse</span></>}</button>
        </nav>
        <main className="t-main" ref={main}>
          <select className="t-sel tp-mobile-module" aria-label="Market module" value={mod.code} onChange={e=>go(e.target.value)}>
            {allowed.map(m=><option key={m.code} value={m.code}>{m.label}</option>)}
          </select>
          <div className="t-screen" key={mod.code + (arg || '')}><Suspense fallback={<Loading what={mod.label} />}><mod.C arg={arg} go={go} /></Suspense></div>
        </main>
      </div>
      <Footer />
      <Drawer />
    </div>
  );
}

function SettingsMenu({ prefs, setPrefs, allowed, onClose }) {
  const box = useRef(null);
  useEffect(() => { const f = (e) => { if (box.current && !box.current.contains(e.target)) onClose(); }; setTimeout(() => document.addEventListener('mousedown', f), 0); return () => document.removeEventListener('mousedown', f); }, [onClose]);
  const Opt = ({ k, opts }) => <div className="t-seg">{opts.map(([v, l]) => <button key={String(v)} className={cx(prefs[k] === v && 'on')} onClick={() => setPrefs({ [k]: v })}>{l}</button>)}</div>;
  return (
    <div className="t-menu" ref={box}>
      <div className="t-menu-h">Terminal settings</div>
      <label>Opens on<select className="t-sel" value={prefs.home} onChange={(e) => setPrefs({ home: e.target.value })}>{allowed.map((m) => <option key={m.code} value={m.code}>{m.code} · {m.label}</option>)}</select></label>
      <label>Density<Opt k="density" opts={[['compact', 'Compact'], ['cozy', 'Cozy'], ['roomy', 'Roomy']]} /></label>
      <label>Text size<Opt k="text" opts={[['s', 'S'], ['m', 'M'], ['l', 'L']]} /></label>
      <label>Ticker tape<Opt k="tape" opts={[[true, 'On'], [false, 'Off']]} /></label>
      <label>Animations<Opt k="motion" opts={[[true, 'On'], [false, 'Off']]} /></label>
      <div className="t-note">Saved in this browser. Watchlists are saved to your account.</div>
    </div>
  );
}

function TopBar({ go, current, theme, setTheme, allowed, prefs, setPrefs }) {
  const nav = useNavigate();
  const now = useNow();
  const { conn, lastEvent, demo, openChart } = useTerminal();
  const [menu, setMenu] = useState(false);
  const [cmd, setCmd] = useState('');
  const [focus, setFocus] = useState(false);
  const [hi, setHi] = useState(0);
  const inp = useRef(null);
  const looksLikeFn = /^[A-Z]{2,6}$/.test(cmd.trim().toUpperCase()) && (MODULES.some((m) => m.code === cmd.trim().toUpperCase()) || ALIAS[cmd.trim().toUpperCase()]);
  const { results: found } = useSymbolSearch(looksLikeFn ? '' : cmd);
  useEffect(() => {
    const key = (e) => { if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) { e.preventDefault(); inp.current?.focus(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const sug = useMemo(() => {
    const q = cmd.trim().toUpperCase();
    const list = allowed.filter((m) => !q || m.code.startsWith(q.split(' ')[0]) || m.label.toUpperCase().includes(q)).map((m) => ({ code: m.code, label: m.label, run: () => go(m.code) }));
    const canEq = allowed.some((m) => m.code === 'EQ');
    if (q && /^[A-Z0-9^.\-=&_]{1,25}$/.test(q) && !MODULES.some((m) => m.code === q) && !ALIAS[q]) list.unshift({ code: q, label: canEq ? `Security analysis for ${q}` : `Chart of ${q}`, run: () => (canEq ? go('EQ', q) : openChart(q)) });
    const hits = found.filter((r) => r.s !== q).map((r) => ({ code: r.s, label: r.n, tag: `${r.type}${r.ex ? ` · ${r.ex}` : ''}`, run: () => openChart(r.s, r.n) }));
    return [...list.slice(0, hits.length ? 4 : 10), ...hits].slice(0, 14);
  }, [cmd, go, allowed, found, openChart]);
  const submit = (e) => {
    e.preventDefault();
    const p = parseCommand(cmd);
    if (p) go(p.fn, p.arg); else if (sug[hi]) sug[hi].run();
    setCmd(''); inp.current?.blur();
  };
  const live = conn === 'live';
  return (
    <header className="t-top">
      <div className="t-logo"><i />TP TERMINAL</div>
      <form className="t-cmd" onSubmit={submit}>
        <input ref={inp} value={cmd} placeholder={`${current.code} · search any market or type a function (Apple, TATASTEEL, gold, HEAT)   /`} onChange={(e) => { setCmd(e.target.value); setHi(0); }}
          onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} spellCheck={false} aria-label="Command"
          onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(sug.length - 1, h + 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); } if (e.key === 'Escape') inp.current?.blur(); }} />
        <button className="go" type="submit">GO</button>
        {focus && sug.length > 0 && <div className="t-sug">{sug.map((s, i) => <button type="button" key={s.code + s.label} className={cx(i === hi && 'on')} onMouseDown={(e) => { e.preventDefault(); s.run(); setCmd(''); inp.current?.blur(); }}><b>{s.code}</b><span>{s.label}</span>{s.tag && <em>{s.tag}</em>}</button>)}</div>}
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
      <div style={{ position: 'relative' }}><button className="t-theme" onClick={() => setMenu((v) => !v)} title="Terminal settings" aria-label="Terminal settings"><Settings2 size={15} /></button>{menu && <SettingsMenu prefs={prefs} setPrefs={setPrefs} allowed={allowed} onClose={() => setMenu(false)} />}</div>
      <PageDownload name={current.label} className="t-theme" selector=".t-main"/>
      <button className="t-theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} title={theme === 'dark' ? 'Light theme' : 'Dark theme'} aria-label="Switch theme">{theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}</button>
      <button className="t-switch" onClick={() => nav('/')} title="Back to the journal"><BookOpen size={14} /> Journal</button>
    </header>
  );
}

function Tape() {
  const { quotes, version, openChart } = useTerminal();
  const items = useMemo(() => TAPE.map((s) => quotes.get(s)).filter(Boolean), [version]); // eslint-disable-line
  if (!items.length) return <div className="t-tape"><span style={{ paddingLeft: 12, opacity: 0.6 }}>Waiting for prices…</span></div>;
  const row = items.map((q) => <span key={q.s} onClick={() => openChart(q.s, q.n)} style={{ cursor: 'pointer' }}><b>{TAPE_NAME[q.s] || q.s}</b>{fmt(q.p)} <Chg v={q.chp} /></span>);
  return <div className="t-tape"><div className="t-tape-in">{row}{row}</div></div>;
}

function Footer() {
  const { status, conn, demo, news } = useTerminal();
  return (
    <footer className="t-foot">
      <span><b>FEED</b> {demo ? 'sample (preview)' : conn}</span>
      {status && <span><b>QUOTES</b> {status.quotes}/{status.symbols} · {status.mode === 'batch' ? 'batch mode' : status.mode === 'single' ? 'single-symbol mode (slower)' : status.mode}</span>}
      {status?.budget && <span><b>YAHOO</b> {status.budget.usedLastMinute}/{status.budget.limit} req/min{status.budget.paused ? ' · paused (rate limit)' : ''}</span>}
      <span><b>NEWS</b> {news.length} headlines{status?.news?.failed ? ` · ${status.news.failed} feeds down` : ''}</span>
      <span style={{ marginLeft: 'auto' }}>Click any price for its chart · free sources can be delayed · statistics, not financial advice · / to type a command</span>
    </footer>
  );
}
