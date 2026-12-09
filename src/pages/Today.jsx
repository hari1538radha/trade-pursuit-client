import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, Clock3, HeartPulse, ListChecks, ChevronRight, Flame, CheckCircle2, BookOpenCheck, IndianRupee } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { useGuard } from '../components/Guard.jsx';
import { useMonk, useLearn } from './Discipline.jsx';
import { useTodos } from './Todos.jsx';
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
  const personal = can('lifestyle');
  const day = today();
  const monk = useMonkSafe(personal);
  const todos = useTodosSafe(personal);
  const learn = useLearnSafe(personal);
  const body = useDaysSafe(personal);
  const usdGuard = useGuard('GLOBAL');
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
  parts.push(usdGuard.ruleBreaks + inGuard.ruleBreaks > 0 ? 0 : 1);
  const progress = Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100);
  const showIndia = !hiddenPages.has('india');
  const worst = [usdGuard, ...(showIndia ? [inGuard] : [])].sort((a, b) => ['locked', 'cooldown', 'caution', 'clear', 'off'].indexOf(a.state) - ['locked', 'cooldown', 'caution', 'clear', 'off'].indexOf(b.state))[0];

  return (
    <div className="page home-page">
      <p className="home-hello">{hello()}, {user.displayName.split(' ')[0]}</p>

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

      {personal && (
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
      )}

      <p className="progress-line">Your overall progress is <b>{progress}%</b></p>
      <div className="bar" style={{ height: 4 }} role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${progress}%` }} /></div>

      <div className="home-cards">
        {personal && (
          <RowCard tone="lav" icon={<CalendarDays size={22} />} title="How was your day?" onClick={() => nav('/discipline')}
            text={inRun ? (monk.active.notes?.[day] || `Day ${mp.dayNo} of ${monk.active.days} · ${mp.streak} perfect days in a row. Tick your rules and write one line about today.`) : 'Start a 21, 30 or 90 day monk mode and tick your rules every night.'} />
        )}
        <RowCard tone="peach" icon={<Clock3 size={22} />} title={`Trading guard: ${GUARD_LABEL[worst.state]}`} onClick={() => nav(showIndia && worst === inGuard ? '/india' : '/journal')}
          text={worst.reasons[0] || `USD ${money(usdGuard.pnl, { cents: false })} · ${usdGuard.trades} trade${usdGuard.trades === 1 ? '' : 's'}${showIndia ? ` · India ${inr(inGuard.pnl, { sign: true })} · ${inGuard.trades} trade${inGuard.trades === 1 ? '' : 's'}` : ''}. Only A+ setups.`} />
        {personal && (
          <RowCard tone="mint" icon={<HeartPulse size={22} />} title={j.now ? `Body: ${j.now.trend} kg${j.weekly != null ? ` · ${j.weekly > 0 ? '+' : ''}${j.weekly} kg a week` : ''}` : 'Body: log your weight'} onClick={() => nav('/body')}
            text={`Eaten ${Math.round(intakeOf(d) || 0).toLocaleString('en-IN')}${target ? ` of ${target.toLocaleString('en-IN')}` : ''} kcal · ${d.steps != null ? `${d.steps.toLocaleString('en-IN')} steps` : 'no steps yet'}${j.eta ? ` · goal by ${new Date(`${j.eta}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}`} />
        )}
        {personal && (
          <RowCard tone="pink" icon={<ListChecks size={22} />} title={list.length ? `Today's list: ${list.length - open.length} of ${list.length} done` : "Today's list"} onClick={() => nav('/todos')}
            text={open.length ? open.slice(0, 3).map((t) => `${t.time ? `${t.time} ` : ''}${t.title}`).join(' · ') : list.length ? 'All done. Well kept.' : 'Plan the day: pre-market prep, a backtest block, a workout.'} />
        )}
        {personal && ls.streak > 1 && <RowCard tone="lav" icon={<BookOpenCheck size={22} />} title={`Learning streak: ${ls.streak} days`} onClick={() => nav('/discipline')} text={`${(ls.weekMin / 60).toFixed(1)} h this week${ls.backtest.trades ? ` · ${ls.backtest.trades} trades backtested` : ''}.`} />}
        {showIndia && !personal && <RowCard tone="lav" icon={<IndianRupee size={22} />} title="Indian markets journal" onClick={() => nav('/india')} text="Log NSE options, futures and equity with every charge worked out." />}
        {inRun && mp.streak >= 3 && <p className="muted small center"><Flame size={13} className="gold" /> {mp.streak} perfect days. Don't break the chain tonight.</p>}
        {!personal && <p className="muted small center"><CheckCircle2 size={13} /> Ask the super admin for the personal pages (to-do, discipline, body).</p>}
      </div>
    </div>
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
