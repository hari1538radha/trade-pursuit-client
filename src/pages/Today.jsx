import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, Clock3, HeartPulse, ListChecks, ChevronRight, Flame, CheckCircle2, BookOpenCheck, IndianRupee, SlidersHorizontal, ArrowUp, ArrowDown, Eye, EyeOff, Check } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { useGuard } from '../components/Guard.jsx';
import { useMonk, useLearn } from './Discipline.jsx';
import { useTodos } from '../store/useTodos.js';
import { useDays } from './Body.jsx';
import { monkProgress, todoOn, todoDone, learnStats, intakeOf, bodyJourney, calorieTarget, GUARD_LABEL } from '../lib/discipline.js';
import { inr } from '../lib/india.js';
import { today } from '../lib/dates.js';
import { cls, money } from '../lib/format.js';

const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const when = (iso) => new Date(iso).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

/** Home: news, daily tasks, overall progress and the cards that need you today */
export default function Today() {
  const { user, settings, can, hiddenPages, api } = useApp();
  const nav = useNavigate();
  const personal = can('lifestyle') && !hiddenPages.has('discipline');
  const showBody = can('lifestyle') && !hiddenPages.has('body');
  const showTasks = can('lifestyle') && !hiddenPages.has('todos');
  const day = today();
  const monk = useMonkSafe(personal);
  const todos = useTodosSafe(showTasks);
  const learn = useLearnSafe(personal);
  const body = useDaysSafe(showBody);
  const usdGuard = useGuard('GLOBAL');
  const usGuard = useGuard('US');
  const inGuard = useGuard('IN');
  const [news, setNews] = useState(null);
  useEffect(() => {
    api.news('thisweek').then((r) => {
      const now = Date.now();
      setNews((r.events || []).filter((e) => e.impact === 'high' && new Date(e.date).getTime() > now - 3600_000).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6));
    }).catch(() => setNews([]));
  }, []); // eslint-disable-line

  const mp = monkProgress(monk.active);
  const inRun = mp?.started && !mp.finished;
  const list = (todos.items || []).filter((t) => todoOn(t, day));
  const open = list.filter((t) => !todoDone(t, day));
  const goal = settings.learnGoal || 60;
  const ls = learnStats(learn.items || [], new Date(), goal);
  const d = body.byDate?.get(day) || {};
  const profile = settings.life?.body || {};
  const j = useMemo(() => bodyJourney(body.days || [], profile), [body.days, profile]);
  const target = profile.kcalTarget || calorieTarget(profile, j.now?.trend, d.activeKcal ?? 300, profile.rate ?? 0.5);

  // Overall progress: the average of what you're tracking today
  const parts = [];
  if (inRun) parts.push(mp.todayKept.length / Math.max(1, monk.active.rules.length));
  if (list.length) parts.push((list.length - open.length) / list.length);
  if (personal) parts.push(Math.min(1, ls.today / goal));
  parts.push(usdGuard.ruleBreaks + inGuard.ruleBreaks + usGuard.ruleBreaks > 0 ? 0 : 1);
  const progress = Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100);
  const showIndia = !hiddenPages.has('india');
  const worst = [usdGuard, usGuard, ...(showIndia ? [inGuard] : [])].sort((a, b) => ['locked', 'cooldown', 'caution', 'clear', 'off'].indexOf(a.state) - ['locked', 'cooldown', 'caution', 'clear', 'off'].indexOf(b.state))[0];

  const sections = {
    news: { label: 'News', el: (
      <>
        <h2 className="section-title" style={{ marginTop: 6 }}>News</h2>
        <div className="news-strip" role="list">
          {news == null && [0, 1].map((i) => <div key={i} className="news-card skeleton" role="listitem" />)}
          {news?.length === 0 && <Link to="/news" className="news-card" role="listitem"><Stars /><b>No high-impact news left this week</b><span>Open the calendar</span></Link>}
          {news?.map((e) => (
            <Link key={`${e.date}${e.title}`} to="/news" className="news-card" role="listitem">
              <Stars />
              <b>{e.currency} · {e.title}</b>
              <span>{when(e.date)}{e.forecast ? ` · f ${e.forecast}` : ''}</span>
            </Link>
          ))}
        </div>
      </>
    ) },
    tasks: personal && showTasks && { label: 'Daily tasks', el: (
      <>
        <h2 className="section-title">Daily Tasks:</h2>
        <div className="task-tiles">
          <Link to="/discipline" className="task-tile soft-lav">
            <span>{inRun ? 'Monk mode rules' : 'Monk mode'}</span>
            <b className="t-lav">{inRun ? `${mp.todayKept.length}/${monk.active.rules.length}` : '—'}<i className="dot lav" /></b>
          </Link>
          <Link to="/todos" className="task-tile soft-peach">
            <span>To-dos left</span>
            <b className="t-peach">{open.length}<i className="dot peach" /></b>
          </Link>
          <Link to="/discipline" className="task-tile soft-mint">
            <span>Learning min</span>
            <b className="t-mint">{ls.today}<i className="dot mint" /></b>
          </Link>
        </div>
      </>
    ) },
    progress: { label: 'Overall progress', el: (
      <>
        <p className="progress-line">Your overall progress is <b>{progress}%</b></p>
        <div className="bar" style={{ height: 4 }} role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${progress}%` }} /></div>
      </>
    ) },
    day: personal && { label: 'How was your day?', card: true, el: (
      <RowCard tone="lav" icon={<CalendarDays size={22} />} title="How was your day?" onClick={() => nav('/discipline')}
        text={inRun ? (monk.active.notes?.[day] || `Day ${mp.dayNo} of ${monk.active.days} · ${mp.streak} perfect days in a row. Tick your rules and write one line about today.`) : 'Start a 21, 30 or 90 day monk mode and tick your rules every night.'} />
    ) },
    guard: { label: 'Trading guard', card: true, el: (
      <RowCard tone="peach" icon={<Clock3 size={22} />} title={`Trading guard: ${GUARD_LABEL[worst.state]}`} onClick={() => nav(worst===usGuard?'/derivatives?market=US':showIndia && worst === inGuard ? '/india' : '/journal')}
        text={worst.reasons[0] || `USD ${money(usdGuard.pnl, { cents: false })} · ${usdGuard.trades} trade${usdGuard.trades === 1 ? '' : 's'}${showIndia ? ` · India ${inr(inGuard.pnl, { sign: true })} · ${inGuard.trades} trade${inGuard.trades === 1 ? '' : 's'}` : ''} · US F&O ${money(usGuard.pnl)}`} />
    ) },
    body: showBody && { label: 'Body', card: true, el: (
      <RowCard tone="mint" icon={<HeartPulse size={22} />} title={j.now ? `Body: ${j.now.trend} kg${j.weekly != null ? ` · ${j.weekly > 0 ? '+' : ''}${j.weekly} kg a week` : ''}` : 'Body: log your weight'} onClick={() => nav('/body')}
        text={`Eaten ${Math.round(intakeOf(d) || 0).toLocaleString('en-IN')}${target ? ` of ${target.toLocaleString('en-IN')}` : ''} kcal · ${d.steps != null ? `${d.steps.toLocaleString('en-IN')} steps` : 'no steps yet'}${j.eta ? ` · goal by ${new Date(`${j.eta}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}`} />
    ) },
    list: showTasks && { label: "Today's list", card: true, el: (
      <RowCard tone="pink" icon={<ListChecks size={22} />} title={list.length ? `Today's list: ${list.length - open.length} of ${list.length} done` : "Today's list"} onClick={() => nav('/todos')}
        text={open.length ? open.slice(0, 3).map((t) => `${t.time ? `${t.time} ` : ''}${t.title}`).join(' · ') : list.length ? 'All done. Well kept.' : 'Plan the day: pre-market prep, a backtest block, a workout.'} />
    ) },
    learning: personal && { label: 'Learning streak', card: true, el: ls.streak > 1 ? <RowCard tone="lav" icon={<BookOpenCheck size={22} />} title={`Learning streak: ${ls.streak} days`} onClick={() => nav('/discipline')} text={`${(ls.weekMin / 60).toFixed(1)} h this week${ls.backtest.trades ? ` · ${ls.backtest.trades} trades backtested` : ''}.`} /> : null },
    india: showIndia && { label: 'Indian markets', card: true, el: <RowCard tone="lav" icon={<IndianRupee size={22} />} title={`India F&O: ${inr(inGuard.pnl, { sign: true })} today`} onClick={() => nav('/india')} text={`${inGuard.trades} trade${inGuard.trades === 1 ? '' : 's'}${inGuard.maxTrades ? ` of ${inGuard.maxTrades}` : ''} · ${GUARD_LABEL[inGuard.state]}. Log NSE options, futures and equity.`} /> },
  };
  const DEFAULT = ['guard','news','progress','tasks','day','list','learning','india','body'];
  const home = settings.home || {};
  const order = [...(home.order || []).filter((k) => DEFAULT.includes(k)), ...DEFAULT.filter((k) => !(home.order || []).includes(k))].filter((k) => sections[k]);
  const hidden = new Set(home.hidden || ['india','day','learning']);
  const [editing, setEditing] = useState(false);
  const shown = order.filter((k) => !hidden.has(k));
  // Consecutive cards share one stack (spacing like the template)
  const blocks = [];
  for (const k of shown) { const sct = sections[k]; if (sct.card && blocks.at(-1)?.cards) blocks.at(-1).cards.push(k); else blocks.push(sct.card ? { cards: [k] } : { k }); }

  return (
    <div className="page home-page">
      <div className="row between">
        <p className="home-hello">{hello()}, {user.displayName.split(' ')[0]}</p>
        <button className="chip" onClick={() => setEditing(true)} aria-label="Edit Home"><SlidersHorizontal size={13} /> Edit</button>
      </div>
      {blocks.map((b) => (b.cards
        ? <div key={b.cards.join()} className="home-cards">{b.cards.map((k) => <div key={k} style={{ display: 'contents' }}>{sections[k].el}</div>)}</div>
        : <div key={b.k}>{sections[b.k].el}</div>))}
      {inRun && mp.streak >= 3 && <p className="muted small center" style={{ marginTop: 14 }}><Flame size={13} className="gold" /> {mp.streak} perfect days. Don't break the chain tonight.</p>}
      {!can('lifestyle') && <p className="muted small center" style={{ marginTop: 14 }}><CheckCircle2 size={13} /> Ask the super admin for the personal pages (to-do, discipline, body).</p>}
      {editing && <HomeEditor order={order} hidden={hidden} sections={sections} onClose={() => setEditing(false)} />}
    </div>
  );
}

/** Reorder and show/hide the Home sections; saved to your account (same on every device) */
function HomeEditor({ order, hidden, sections, onClose }) {
  const { updateUser, notify } = useApp();
  const [o, setO] = useState(order);
  const [h, setH] = useState(new Set(hidden));
  const move = (i, d) => setO((xs) => { const ys = [...xs]; const j = i + d; if (j < 0 || j >= ys.length) return xs; [ys[i], ys[j]] = [ys[j], ys[i]]; return ys; });
  const flip = (k) => setH((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const save = async () => { try { await updateUser({ settings: { home: { order: o, hidden: [...h] } } }); notify('Home saved'); onClose(); } catch (e) { notify(e.message); } };
  return createPortal(
    <div className="overlay snooze-overlay" onClick={onClose}>
      <div className="snooze-sheet glass" role="dialog" aria-label="Edit Home" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grab" />
        <h3 style={{ margin: '0 0 4px', fontWeight: 400 }}>Edit Home</h3>
        <p className="muted small" style={{ margin: '0 0 10px' }}>Move sections up or down and choose what shows.</p>
        {o.map((k, i) => (
          <div key={k} className={cls('edit-row', h.has(k) && 'off')}>
            <button className="icon-btn ghost-ico" onClick={() => flip(k)} aria-label={`${h.has(k) ? 'Show' : 'Hide'} ${sections[k].label}`}>{h.has(k) ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            <span className="grow">{sections[k].label}</span>
            <button className="icon-btn ghost-ico" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${sections[k].label} up`}><ArrowUp size={18} /></button>
            <button className="icon-btn ghost-ico" disabled={i === o.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${sections[k].label} down`}><ArrowDown size={18} /></button>
          </div>
        ))}
        <div className="row" style={{ gap: 8, marginTop: 12 }}>
          <button className="btn ghost grow" onClick={() => { setO(['news', 'tasks', 'progress', 'day', 'guard', 'body', 'list', 'learning', 'india'].filter((k) => sections[k])); setH(new Set(['india'])); }}>Reset</button>
          <button className="btn primary grow" onClick={save}><Check size={15} /> Save</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function RowCard({ tone, icon, title, text, onClick }) {
  return (
    <button className={cls('row-card', `soft-${tone}`, `rc-${tone}`)} onClick={onClick}>
      <span className="rc-ico">{icon}</span>
      <span className="rc-body"><b>{title}</b><span>{text}</span></span>
      <ChevronRight size={20} className="rc-chev" />
    </button>
  );
}

/** The little star sprinkle on the news cards */
function Stars() {
  return (
    <svg className="stars" viewBox="0 0 60 60" aria-hidden="true">
      {[[48, 6, 2], [40, 16, 1.3], [54, 22, 1.6], [44, 34, 1.2], [56, 44, 2], [36, 50, 1.2], [50, 54, 1.4], [30, 8, 1]].map(([x, y, r]) => <path key={`${x}${y}`} d={`M${x} ${y - r * 2}L${x + r * 0.6} ${y - r * 0.6}L${x + r * 2} ${y}L${x + r * 0.6} ${y + r * 0.6}L${x} ${y + r * 2}L${x - r * 0.6} ${y + r * 0.6}L${x - r * 2} ${y}L${x - r * 0.6} ${y - r * 0.6}Z`} />)}
    </svg>
  );
}

// Friends without the personal pages still get Home (news + guard): skip those loads for them
const none = { items: [], active: null, keep: () => {}, tick: () => {}, days: [], byDate: new Map() };
function useMonkSafe(on) { const x = useMonk(on); return on ? x : none; }
function useTodosSafe(on) { const x = useTodos(on); return on ? x : none; }
function useLearnSafe(on) { const x = useLearn(on); return on ? x : none; }
function useDaysSafe(on) { const x = useDays(60, on); return on ? x : none; }
