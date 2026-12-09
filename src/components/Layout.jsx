import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Home, PlusCircle, UserRound, X, PanelsTopLeft, LayoutGrid, BookOpen, Target, BarChart3, Building2, NotebookPen, GraduationCap, Leaf, FileDown, Activity, LineChart, Newspaper, Gem, Sigma, Monitor, Users, HandCoins, Wallet, HeartPulse, Sun, Moon, ChevronsLeft, ChevronsRight, Trophy, ChevronDown, Settings, KeyRound, Plus, Pencil, ArrowUpRight, ArrowDownRight, ShieldAlert, LogOut, SlidersHorizontal, LayoutDashboard, Check, RotateCcw } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { Logo, Seg, Toggle, Money, Dialog, Field, Toast, SymbolIcon, ease, TOUCH } from './ui.jsx';
import SwipeBack from './SwipeBack.jsx';
import IslandSync from './IslandSync.jsx';
import { cls, initials, money, usd, kfmt } from '../lib/format.js';
import { today, dayMonth, shortDate } from '../lib/dates.js';
import { accountMetrics } from '../lib/firms.js';
import Modals from '../features/Modals.jsx';
import DailyNudge from './DailyNudge.jsx';
import MistakePop from './MistakePop.jsx';
import WeekTicker from './WeekTicker.jsx';
import AutoPass from './AutoPass.jsx';
import QuotePop from './QuotePop.jsx';
import { LayoutEdit, useResetLayout } from './Board.jsx';
import { ScopeSwitch } from './Scope.jsx';
import { DuePayouts } from '../features/PayoutsPlus.jsx';
import { NAV, pageByPath } from '../lib/pages.js';

// Menu entries live in lib/pages.js (shared with My pages)

export function ThemeToggle() {
  const { theme, toggleTheme } = useApp();
  const light = theme === 'light';
  return (
    <button className="theme-btn" onClick={toggleTheme} title={light ? 'Switch to dark mode' : 'Switch to light mode'} aria-label="Toggle light and dark mode">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={theme} initial={{ y: -14, opacity: 0, rotate: -60 }} animate={{ y: 0, opacity: 1, rotate: 0 }} exit={{ y: 14, opacity: 0, rotate: 60 }} transition={{ duration: 0.2 }} style={{ display: 'grid' }}>
          {light ? <Moon size={16} /> : <Sun size={16} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

const useMedia = (q) => {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, [q]);
  return m;
};
// (Money has its own phone layout, so it isn't listed here)
const ADMIN_PATHS = /^\/(options|stocks|goldbach|levels|notes|quiz|calm|payouts|lifestyle|traders)(\/|$)/;
export const boardIdFor = (path) => (path.split('/')[1] || 'dashboard');

export default function Layout() {
  const { user, mode, setMode, openModal, api, settings, isAdmin, isSuper, can, canTerminal, notify } = useApp();
  const { track } = useApp();
  const pageKey = useLocation().pathname.split('/')[1] || 'dashboard';
  useEffect(() => { track(pageKey); }, [pageKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const { hiddenPages } = useApp();
  const showNav = (n) => !n.menuOnly && !hiddenPages.has(n.key) && (!n.perm || (n.perm === 'super' ? isSuper : can(n.perm)));
  const loc = useLocation();
  const navigate = useNavigate();
  const big = useMedia('(min-width:1025px)');
  // Admin-only pages keep the desktop layout on phones and tablets (scroll sideways)
  const forceDesktop = !big && ADMIN_PATHS.test(loc.pathname);
  const [editing, setEditing] = useState(false);
  useEffect(() => { if (!big) setEditing(false); }, [big]);
  const resetLayout = useResetLayout();
  const edit = useMemo(() => ({ editing: editing && big, setEditing, desktop: big || forceDesktop }), [editing, big, forceDesktop]);
  const [deskOpen, setDesk] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [railOpen, setRail] = useState(true);
  const mainRef = useRef(null);
  // Data-heavy pages use the whole screen: no desk on the left, no rail on the right
  const wide = /^\/(options|stocks|goldbach|levels|traders|payouts|money|lifestyle|india|discipline|body)(\/|$)/.test(loc.pathname);
  useEffect(() => { mainRef.current?.scrollTo(0, 0); window.scrollTo(0, 0); }, [loc.pathname]);

  // Global shortcuts: Q = quick log, N = log trade
  useEffect(() => {
    const k = (e) => {
      if (e.target.closest('input,textarea,select,[contenteditable]') || e.metaKey || e.ctrlKey) return;
      if (document.querySelector('.overlay')) return;
      if (e.key === 'q') { e.preventDefault(); openModal('quick'); }
      if (e.key === 'n') { e.preventDefault(); openModal('log'); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [openModal]);

  return (
    <LayoutEdit.Provider value={edit}>
    <div className={cls('shell', forceDesktop && 'force-desktop', edit.editing && 'layout-editing')}>
      <AppHeader onMenu={() => setDrawer(true)} />
      <header className="topnav">
        <Logo />
        <span className="brand">Trade Pursuit</span>
        {api.demo && <span className="chip-top preview">Preview</span>}
        <nav className={cls('navlinks', isAdmin && 'many')}>
          {NAV.filter(showNav).map(({ to, label, icon: I, end }) => (
            <NavLink key={to} to={to} end={end} title={label} className={({ isActive }) => cls('navlink', isActive && 'active')}>
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="navpill" className="pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <I size={16} /> <span className="lbl">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <ScopeSwitch />
        {canTerminal && <button className="btn sm top-term" onClick={() => navigate('/terminal')} title="Switch to the Terminal: live markets, macro, research"><Monitor size={15} /> <span className="lbl-t">Terminal</span></button>}
        {can('calm') && <NavLink to="/calm" className={({ isActive }) => cls('btn sm top-calm', isActive && 'primary')} title="Mind Calm"><Leaf size={15} /> <span className="lbl-c">Calm</span></NavLink>}
        <button className="btn sm top-quick" onClick={() => openModal('quick')} title="Quick log (Q)"><Plus size={15} /> Quick log</button>
        <button className={cls('icon-btn top-layout', editing && 'on')} onClick={() => setEditing((v) => !v)} title="Customize layout: drag and resize the blocks on this page" aria-pressed={editing}><LayoutDashboard size={17} /></button>
        <NavLink to="/pages" className={({ isActive }) => cls('icon-btn top-pages', isActive && 'on')} title="My pages: choose which pages show" aria-label="My pages"><PanelsTopLeft size={17} /></NavLink>
        <ThemeToggle />
        <button className="icon-btn top-settings" onClick={() => openModal('settings')} title="Settings"><Settings size={18} /></button>
        <button className="row" onClick={() => openModal('settings')} style={{ gap: 10 }} aria-label="Settings and profile">
          <span className="uname" style={{ fontWeight: 600 }}>{user.displayName}</span>
          <span className="avatar">{initials(user.displayName)}</span>
        </button>
      </header>

      <div className={cls('body', wide && 'wide')}>
        {!wide && <Desk open={deskOpen} toggle={() => setDesk((o) => !o)} />}
        <main className="main">
          <div className="main-card" ref={mainRef}>
            {/* Plain keyed fade-in (no exit animation): AnimatePresence "wait" could leave a page blank */}
            {TOUCH ? (
              // Phones: a quick GPU fade, nothing that fights the swipe-back
              <div key={loc.pathname} className="page-in" style={{ position: 'relative', zIndex: 1 }}><Outlet /></div>
            ) : (
              <motion.div key={loc.pathname} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease }} style={{ position: 'relative', zIndex: 1 }}>
                <Outlet />
              </motion.div>
            )}
          </div>
        </main>
        {!wide && <Rail open={railOpen} toggle={() => setRail((o) => !o)} />}
      </div>

      <WeekTicker />

      <footer className="footer">
        <Seg options={[{ value: 'live', label: 'Live money' }, { value: 'paper', label: 'Paper money' }]} value={mode} onChange={setMode} />
        <span className="dim">Press <b className="muted">Q</b> quick log · <b className="muted">N</b> full log</span>
        <span className="row" style={{ gap: 16 }}>
          {api.demo ? <span>Preview mode · data stays in this browser</span> : <span>{user.username}</span>}
        </span>
      </footer>
      <TabBar drawer={drawer} setDrawer={setDrawer} />
      <AutoPass />
      <Modals />
      <DailyNudge />
      <DuePayouts />
      <MistakePop />
      <SwipeBack target={mainRef} />
      <IslandSync />
      <QuotePop />
      <Toast />
      <AnimatePresence>
        {edit.editing && (
          <motion.div className="edit-bar" initial={{ y: 30, opacity: 0, x: '-50%' }} animate={{ y: 0, opacity: 1, x: '-50%' }} exit={{ y: 30, opacity: 0, x: '-50%' }}>
            <LayoutDashboard size={16} />
            <span><b>Customize layout</b> <span className="muted">· drag ⠿ to move · drag a corner to resize</span></span>
            <button className="btn sm ghost" onClick={async () => { await resetLayout(boardIdFor(loc.pathname)); notify('Layout reset for this page'); }}><RotateCcw size={13} /> Reset page</button>
            <button className="btn sm primary" onClick={() => setEditing(false)}><Check size={14} /> Done</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </LayoutEdit.Provider>
  );
}

/**
 * Phones and iPads (up to 1024px), in the app style: a header (menu · page title · settings),
 * five icon tabs at the bottom, and a side drawer with every other page.
 */
function AppHeader({ onMenu }) {
  const { openModal } = useApp();
  const loc = useLocation();
  const page = loc.pathname.startsWith('/profile') ? { label: 'Profile' } : pageByPath(loc.pathname);
  const title = page ? (page.key === 'today' ? 'Home' : page.label) : loc.pathname === '/pages' ? 'My pages' : 'Trade Pursuit';
  return (
    <header className="apphead">
      <button className="icon-btn ghost-ico" onClick={onMenu} aria-label="Open menu"><Menu size={22} /></button>
      <h2 className="apphead-title">{title}</h2>
      <button className="icon-btn ghost-ico" onClick={() => openModal('settings')} aria-label="Settings"><Settings size={22} /></button>
    </header>
  );
}

function TabBar({ drawer, setDrawer }) {
  const { user, isSuper, can, canTerminal, openModal, mode, setMode, hiddenPages, toggleTheme, theme } = useApp();
  const showNav = (n) => !hiddenPages.has(n.key) && (!n.perm || (n.perm === 'super' ? isSuper : can(n.perm)));
  const loc = useLocation();
  useEffect(() => { setDrawer(false); }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (key) => NAV.find((n) => n.key === key);
  const disc = showNav(pick('discipline')) ? pick('discipline') : pick('analytics');
  const Tab = ({ to, label, icon: I, end }) => (
    <NavLink to={to} end={end} aria-label={label} title={label} className={({ isActive }) => cls('tab', isActive && 'active')}><I size={25} strokeWidth={1.6} /><span className="sr-only">{label}</span></NavLink>
  );
  const rest = NAV.filter(showNav);
  return (
    <>
      <nav className="tabbar" aria-label="Main">
        <Tab to="/today" label="Home" icon={Home} />
        <Tab to="/journal" label="Journal" icon={BookOpen} />
        <button className="tab" onClick={() => openModal('quick')} aria-label="Quick log a trade" title="Quick log"><PlusCircle size={27} strokeWidth={1.6} /></button>
        <Tab to={disc.to} label={disc.label} icon={disc.key === 'discipline' ? Moon : disc.icon} />
        <Tab to="/profile" label="Profile" icon={UserRound} />
      </nav>
      <AnimatePresence>
        {drawer && (
          <motion.div className="overlay drawer-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)}>
            <motion.aside className="drawer" initial={{ x: -320 }} animate={{ x: 0 }} exit={{ x: -320 }} transition={{ type: 'spring', stiffness: 380, damping: 38 }} onClick={(e) => e.stopPropagation()} aria-label="All pages">
              <div className="drawer-head">
                <span className="avatar">{user.settings?.avatar ? <img src={user.settings.avatar} alt="" /> : initials(user.displayName)}</span>
                <div style={{ minWidth: 0 }}><b>{user.displayName}</b><div className="muted small">@{user.username}</div></div>
                <button className="icon-btn ghost-ico" onClick={() => setDrawer(false)} aria-label="Close menu" style={{ marginLeft: 'auto' }}><X size={20} /></button>
              </div>
              <div className="drawer-scope"><ScopeSwitch /></div>
              <nav className="drawer-list">
                {rest.map(({ to, label, icon: I, end }) => (
                  <NavLink key={to} to={to} end={end} className={({ isActive }) => cls('drawer-item', isActive && 'active')}><I size={19} strokeWidth={1.7} /><span>{label}</span></NavLink>
                ))}
                {canTerminal && <NavLink to="/terminal" className="drawer-item"><Monitor size={19} strokeWidth={1.7} /><span>Terminal</span></NavLink>}
                <NavLink to="/pages" className={({ isActive }) => cls('drawer-item', isActive && 'active')}><PanelsTopLeft size={19} strokeWidth={1.7} /><span>My pages</span></NavLink>
              </nav>
              <div className="drawer-foot">
                <Seg options={[{ value: 'live', label: 'Live money' }, { value: 'paper', label: 'Paper money' }]} value={mode} onChange={setMode} />
                <div className="row" style={{ gap: 8, marginTop: 10 }}>
                  <button className="btn grow" onClick={() => { setDrawer(false); openModal('log'); }}><Plus size={15} /> Full trade log</button>
                  <button className="btn" onClick={() => { setDrawer(false); openModal('report'); }} aria-label="Report"><FileDown size={16} /></button>
                  <button className="btn" onClick={toggleTheme} aria-label={theme === 'light' ? 'Night theme' : 'Day theme'}>{theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}</button>
                </div>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Desk({ open, toggle }) {
  const { scopeAccounts, scope, allTrades, openModal, user, trades, updateUser } = useApp();
  const nav = useNavigate();
  const g = user.settings?.guardrails || {};
  const rulesOn = [g.dailyLossLimit > 0, g.maxTradesPerDay > 0].filter(Boolean).length;
  const active = scopeAccounts.filter((a) => a.status === 'active');
  const td = trades.filter((t) => t.date === today() && !t.noTrade);
  const dayPnl = td.reduce((s, t) => s + (t.pnl || 0), 0);
  if (!open) return <aside className="desk collapsed"><button className="icon-btn" style={{ margin: '14px 5px' }} onClick={toggle}><ChevronsRight size={16} /></button></aside>;
  return (
    <aside className="desk">
      <div className="desk-inner">
        <div className="row between"><span className="eyebrow">Desk</span><button className="icon-btn" onClick={toggle}><ChevronsLeft size={16} /></button></div>
        <div className="row between" style={{ margin: '18px 0 12px' }}>
          <span className="eyebrow">{scope === 'funded' ? 'Funded accounts' : 'Accounts'}</span>
          <button className="row muted" style={{ fontSize: 12, gap: 4 }} onClick={() => openModal('addAccount')}>{active.length} · Open <Plus size={13} /></button>
        </div>
        {active.length === 0 ? (
          scope === 'funded'
            ? <p className="muted" style={{ textAlign: 'center', lineHeight: 1.6 }}>No active funded accounts. Passed evaluations show up here.</p>
            : <p className="muted" style={{ textAlign: 'center', lineHeight: 1.6 }}>No accounts yet. <button style={{ textDecoration: 'underline' }} onClick={() => nav('/propfirm')}>Pick a firm</button> to add one.</p>
        ) : (
          <AnimatePresence initial={false}>
            {active.map((a) => {
              const m = accountMetrics(a, allTrades);
              return (
                <motion.div layout key={a.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} className="acct" onClick={() => openModal('account', { id: a.id })}>
                  <div className="row between">
                    <b style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '.02em' }}>{a.name}</b>
                    <Money value={m.pnl} cents={false} className="mono" />
                  </div>
                  {m.progress != null && <div className="bar" style={{ margin: '9px 0 6px' }}><motion.i initial={{ width: 0 }} animate={{ width: `${m.progress * 100}%` }} transition={{ duration: 0.8, ease }} /></div>}
                  <div className="row between dim" style={{ fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', marginTop: m.progress == null ? 8 : 0 }}>
                    <span>{a.kind === 'funded' ? 'Funded' : a.phase}</span>
                    <span>{m.breached ? <span className="neg">Breached</span> : m.hit ? <span className="pos">Target hit</span> : m.targetBal ? `${money(m.targetBal - m.balance, { sign: false, cents: false })} left` : m.buffer != null ? `${usd(m.buffer)} buffer` : usd(m.balance)}</span>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
      <div style={{ padding: '12px 16px 0' }}>
        <button className="btn" style={{ width: '100%' }} onClick={() => openModal('report')}><FileDown size={15} /> Download report (PDF)</button>
      </div>
      <div className="desk-foot" style={{ marginTop: 12 }}>
        <div className="row between">
          <button className="eyebrow row" style={{ gap: 6 }} onClick={() => openModal('settings', { tab: 'Guardrails' })}>Guardrails <SlidersHorizontal size={12} /></button>
          <span className="muted mono" style={{ fontSize: 12 }}>{rulesOn}/2</span>
        </div>
        <div className="row" style={{ gap: 4, margin: '10px 0' }}>
          {[0, 1].map((i) => <div key={i} className="bar grow"><i style={{ width: i < rulesOn ? '100%' : 0, background: g.enabled ? 'var(--blue)' : 'var(--dim)' }} /></div>)}
        </div>
        <div className="row between">
          <span className="muted" style={{ fontSize: 13 }}>
            {g.enabled ? (g.dailyLossLimit ? `Today ${money(dayPnl, { cents: false })} of -$${g.dailyLossLimit}` : 'On. Set your limits.') : 'Off. Losses never lock the app.'}
          </span>
          <Toggle on={!!g.enabled} onChange={(v) => updateUser({ settings: { guardrails: { ...g, enabled: v } } })} />
        </div>
        {g.enabled && td.length > 0 && ((g.dailyLossLimit && dayPnl <= -g.dailyLossLimit) || (g.maxTradesPerDay && td.length >= g.maxTradesPerDay)) && (
          <div className="row neg" style={{ marginTop: 10, fontSize: 13, gap: 6 }}><ShieldAlert size={15} /> Limit reached. Walk away for today.</div>
        )}
      </div>
    </aside>
  );
}

function Rail({ open, toggle }) {
  const { trades, user, api, openModal, settings } = useApp();
  const nav = useNavigate();
  const [plan, setPlan] = useState(null);
  const [editing, setEditing] = useState(false);
  const [openSec, setOpenSec] = useState({ plan: true, check: true, session: true, recent: true });
  const date = today();
  const { pathname } = useLocation();
  useEffect(() => { api.plans.get(date).then((r) => setPlan(r.plan)).catch(() => {}); }, [api, date, pathname]);
  useEffect(() => { const h = (e) => setPlan(e.detail); window.addEventListener('tp-plan', h); return () => window.removeEventListener('tp-plan', h); }, []);
  const checklist = settings.checklist || [];
  const checks = plan?.checks || [];
  const setCheck = async (i) => {
    const next = checklist.map((_, k) => (k === i ? !checks[k] : !!checks[k]));
    setPlan((p) => ({ ...(p || {}), checks: next }));
    const r = await api.plans.put(date, { checks: next });
    window.dispatchEvent(new CustomEvent('tp-plan-rail', { detail: r.plan }));
  };
  const td = trades.filter((t) => t.date === date && !t.noTrade);
  const pnl = td.reduce((s, t) => s + (t.pnl || 0), 0);
  const w = td.filter((t) => t.pnl > 0).length, l = td.filter((t) => t.pnl < 0).length;
  const kept = td.every((t) => t.followedPlan !== false);
  const recent = useMemo(() => trades.filter((t) => !t.noTrade).slice(0, 6), [trades]);
  const Sec = ({ k, title, right, children }) => (
    <div className="rail-sec">
      <div className="row between">
        <button className="eyebrow row" style={{ gap: 6 }} onClick={() => setOpenSec((s) => ({ ...s, [k]: !s[k] }))}>
          <motion.span animate={{ rotate: openSec[k] ? 0 : -90 }}><ChevronDown size={13} /></motion.span>{title}
        </button>{right}
      </div>
      <AnimatePresence initial={false}>
        {openSec[k] && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}><div style={{ paddingTop: 12 }}>{children}</div></motion.div>}
      </AnimatePresence>
    </div>
  );
  if (!open) return <aside className="rail collapsed"><button className="icon-btn" style={{ margin: '14px 5px' }} onClick={toggle}><ChevronsLeft size={16} /></button></aside>;
  const hasPlan = plan && (plan.bias || plan.keyLevels || plan.ruleReminder || plan.avoid);
  return (
    <aside className="rail">
      <div className="rail-inner">
        <div className="row between"><button className="icon-btn" onClick={toggle}><ChevronsRight size={16} /></button><span className="mono muted">{dayMonth(date)}</span></div>
        <Sec k="plan" title="The plan" right={<button style={{ fontSize: 13 }} onClick={() => setEditing(true)}>Write</button>}>
          {hasPlan ? (
            <div className="col" style={{ gap: 10, fontSize: 13 }}>
              {plan.bias && <div className="row between"><span className="muted">Bias</span><b>{plan.bias}</b></div>}
              {[['Key levels', 'keyLevels'], ['Rule reminder', 'ruleReminder'], ['Avoid', 'avoid']].map(([l, k]) => plan[k] && <div key={k}><div className="eyebrow" style={{ fontSize: 10, marginBottom: 3 }}>{l}</div><div style={{ color: 'var(--text2)', lineHeight: 1.45 }}>{plan[k]}</div></div>)}
            </div>
          ) : (
            <button onClick={() => setEditing(true)} className="dashed">No pre-market plan yet</button>
          )}
        </Sec>
        <Sec k="check" title="Checklist" right={<button className="row muted mono" style={{ fontSize: 12, gap: 6 }} onClick={() => openModal('settings', { tab: 'Checklist' })}>{checklist.filter((_, i) => checks[i]).length}/{checklist.length} <Pencil size={12} /></button>}>
          <div className="col" style={{ gap: 10 }}>
            {checklist.map((c, i) => (
              <button key={i} className="row" style={{ alignItems: 'flex-start', gap: 10, textAlign: 'left', fontSize: 13.5, color: checks[i] ? 'var(--muted)' : 'var(--text2)' }} onClick={() => setCheck(i)}>
                <motion.span animate={{ scale: checks[i] ? [1, 1.25, 1] : 1 }} style={{ background: checks[i] ? 'var(--blue)' : 'transparent', transition: 'background .2s, border-color .2s', width: 17, height: 17, borderRadius: '50%', border: `1.5px solid ${checks[i] ? 'var(--blue)' : 'var(--dim)'}`, flex: 'none', marginTop: 1, display: 'grid', placeItems: 'center', color: '#fff', fontSize: 11 }}>{checks[i] ? '✓' : ''}</motion.span>
                <span style={{ textDecoration: checks[i] ? 'line-through' : 'none' }}>{c}</span>
              </button>
            ))}
          </div>
        </Sec>
        <Sec k="session" title="Session" right={<span className="mono muted" style={{ fontSize: 12 }}>{w}W / {l}L</span>}>
          <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-.03em' }}><Money value={pnl} animated /></div>
          <div className="row between muted" style={{ fontSize: 13, marginTop: 6 }}><span>{td.length ? (kept ? 'Rules kept' : <span className="neg">Rule broken</span>) : 'No trades today'}</span><span>{td.length} trades</span></div>
        </Sec>
        <Sec k="recent" title="Recent trades" right={<button style={{ fontSize: 13 }} onClick={() => nav('/journal')}>All</button>}>
          {recent.length === 0 && <p className="muted" style={{ fontSize: 13 }}>Nothing logged yet.</p>}
          <div className="col" style={{ gap: 14 }}>
            {recent.map((t) => (
              <button key={t.id} className="row between" style={{ textAlign: 'left' }} onClick={() => openModal('log', { trade: t })}>
                <span className="row" style={{ gap: 8 }}>
                  {t.direction === 'short' ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}
                  <span><b>{t.symbol || '—'}</b><div className="dim" style={{ fontSize: 12 }}>{t.playbook || t.session || ''} {Number.isFinite(t.realizedRR) ? `· ${t.realizedRR > 0 ? '+' : ''}${t.realizedRR}R` : ''}</div></span>
                </span>
                <span style={{ textAlign: 'right' }}><Money value={t.pnl} className="mono" /><div className="dim" style={{ fontSize: 12 }}>{t.date === date ? 'Today' : shortDate(t.date).replace(/, \d{4}/, '')}</div></span>
              </button>
            ))}
          </div>
        </Sec>
      </div>
      <PlanDialog open={editing} onClose={() => setEditing(false)} plan={plan} onSave={async (b) => { const r = await api.plans.put(date, b); setPlan(r.plan); setEditing(false); window.dispatchEvent(new CustomEvent('tp-plan-rail', { detail: r.plan })); }} />
    </aside>
  );
}

function PlanDialog({ open, onClose, plan, onSave }) {
  const [f, setF] = useState({});
  useEffect(() => { if (open) setF({ bias: plan?.bias || '', keyLevels: plan?.keyLevels || '', ruleReminder: plan?.ruleReminder || '', avoid: plan?.avoid || '' }); }, [open, plan]);
  return (
    <Dialog open={open} onClose={onClose} title="Pre-market plan">
      <div className="col" style={{ gap: 16 }}>
        <Field label="Bias"><Seg options={['Bullish', 'Bearish', 'Neutral', 'No bias']} value={f.bias} onChange={(bias) => setF({ ...f, bias })} /></Field>
        <Field label="Key levels"><textarea className="textarea" style={{ minHeight: 70 }} value={f.keyLevels} onChange={(e) => setF({ ...f, keyLevels: e.target.value })} placeholder="Asia high 25,954 · Asia low 25,916" /></Field>
        <Field label="Rule reminder"><textarea className="textarea" style={{ minHeight: 60 }} value={f.ruleReminder} onChange={(e) => setF({ ...f, ruleReminder: e.target.value })} placeholder="Asia is for levels. The trade is in New York." /></Field>
        <Field label="Avoid"><textarea className="textarea" style={{ minHeight: 60 }} value={f.avoid} onChange={(e) => setF({ ...f, avoid: e.target.value })} placeholder="Trading the Asia chop because I am awake." /></Field>
        <button className="btn primary" onClick={() => onSave(f)}>Save plan</button>
      </div>
    </Dialog>
  );
}
