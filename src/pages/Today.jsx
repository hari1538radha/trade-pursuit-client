import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Plus, IndianRupee, Leaf, BookOpenCheck, Scale, ListChecks, ArrowRight } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { Reveal } from '../components/ui.jsx';
import { GuardCard, useGuard } from '../components/Guard.jsx';
import { useMonk, useLearn } from './Discipline.jsx';
import { useTodos, TodoRow } from './Todos.jsx';
import { useDays } from './Body.jsx';
import { monkProgress, todoOn, todoDone, learnStats, intakeOf, bodyJourney, calorieTarget } from '../lib/discipline.js';
import { today } from '../lib/dates.js';
import { cls } from '../lib/format.js';

const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

/** The home screen: one look at monk mode, the trading guard, today's list and your body numbers */
export default function Today() {
  const { user, settings, openModal, can, hiddenPages } = useApp();
  const personal = can('lifestyle');
  const day = today();
  const monk = useMonkSafe(personal);
  const todos = useTodosSafe(personal);
  const learn = useLearnSafe(personal);
  const body = useDaysSafe(personal);
  const usdGuard = useGuard('GLOBAL');
  const inGuard = useGuard('IN');

  const mp = monkProgress(monk.active);
  const list = (todos.items || []).filter((t) => todoOn(t, day)).sort((a, b) => Number(todoDone(a, day)) - Number(todoDone(b, day)) || (a.time || '99').localeCompare(b.time || '99'));
  const ls = learnStats(learn.items || [], new Date(), settings.learnGoal || 60);
  const d = body.byDate?.get(day) || {};
  const profile = settings.life?.body || {};
  const j = useMemo(() => bodyJourney(body.days || [], profile), [body.days, profile]);
  const target = profile.kcalTarget || calorieTarget(profile, j.now?.trend, d.activeKcal ?? 300, profile.rate ?? 0.5);

  // Today's discipline score: the average of whatever you're tracking
  const parts = [];
  if (mp?.started && !mp.finished) parts.push((mp.todayKept.length / Math.max(1, monk.active.rules.length)) * 100);
  if (list.length) parts.push((list.filter((t) => todoDone(t, day)).length / list.length) * 100);
  if (learn.items) parts.push(Math.min(100, (ls.today / (settings.learnGoal || 60)) * 100));
  parts.push(usdGuard.ruleBreaks + inGuard.ruleBreaks > 0 ? 0 : 100);
  const score = Math.round(parts.reduce((a, b) => a + b, 0) / parts.length);
  const kept = mp?.todayKept || [];
  const flip = (id) => monk.keep(monk.active, day, kept.includes(id) ? kept.filter((x) => x !== id) : [...kept, id]);

  return (
    <div className="page today-page">
      <div className="today-head">
        <div>
          <div className="eyebrow">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <h1 className="serif" style={{ margin: '6px 0 0' }}>{hello()}, {user.displayName.split(' ')[0]}</h1>
        </div>
        <div className="today-score" aria-label={`Discipline score ${score}`}><b className="serif">{score}</b><span>Discipline</span></div>
      </div>
      <div className="hairline" />

      <div className="today-grid">
        {personal && (
          <Reveal className="card">
            <div className="row between">
              <h3 className="serif" style={{ margin: 0 }}>Monk mode</h3>
              {mp?.started && !mp.finished ? <span className="small muted">Day <b className="text">{mp.dayNo}</b> of {monk.active.days} · <Flame size={12} className="gold" /> {mp.streak}</span> : <Link className="small gold" to="/discipline">{monk.active ? 'Open' : 'Start a run'} <ArrowRight size={12} /></Link>}
            </div>
            {mp?.started && !mp.finished && (
              <>
                <div className="bar" style={{ margin: '12px 0' }}><i style={{ width: `${(mp.dayNo / monk.active.days) * 100}%` }} /></div>
                <div className="row wrap" style={{ gap: 6 }}>
                  {monk.active.rules.map((r) => <button key={r.id} className={cls('pillchk', kept.includes(r.id) && 'on')} onClick={() => flip(r.id)} aria-pressed={kept.includes(r.id)}>{r.label}{kept.includes(r.id) ? ' ✓' : ''}</button>)}
                </div>
              </>
            )}
            {!monk.active && monk.items && <p className="muted small" style={{ margin: '8px 0 0' }}>21, 30 or 90 days of rules you keep every day.</p>}
          </Reveal>
        )}

        <GuardCard market="GLOBAL" title="Trading guard" />
        {!hiddenPages.has('india') && <GuardCard market="IN" title="Guard · Indian markets" compact />}

        {personal && (
          <Reveal className="card">
            <div className="row between"><h3 className="serif" style={{ margin: 0 }}>Today's list</h3><Link to="/todos" className="small gold"><ListChecks size={13} /> All</Link></div>
            {list.length ? list.slice(0, 6).map((t) => <TodoRow key={t.id} t={t} day={day} onTick={(x) => todos.tick(x, day)} />) : <p className="muted small" style={{ margin: '8px 0 0' }}>Nothing planned. <Link to="/todos" className="gold">Add the day's to-dos</Link>.</p>}
            {list.length > 6 && <Link to="/todos" className="small muted">+{list.length - 6} more</Link>}
          </Reveal>
        )}

        {personal && (
          <div className="tile3">
            <Link to="/body" className="card tile"><span className="label">Weight</span><b className="serif">{j.now?.trend ?? '—'}</b><span className={cls('small', j.weekly < 0 ? 'pos' : j.weekly > 0 && 'neg')}>{j.weekly != null ? `${j.weekly > 0 ? '+' : ''}${j.weekly} kg wk` : 'kg'}</span></Link>
            <Link to="/body" className="card tile"><span className="label">Calories</span><b className="serif">{Math.round(intakeOf(d) || 0).toLocaleString('en-IN')}</b><span className="small muted">{target ? `of ${target.toLocaleString('en-IN')}` : 'eaten'}</span></Link>
            <Link to="/body" className="card tile"><span className="label">Steps</span><b className="serif">{d.steps != null ? d.steps.toLocaleString('en-IN') : '—'}</b><span className="small muted">{d.healthAt ? 'Apple Health' : 'today'}</span></Link>
            <Link to="/discipline" className="card tile"><span className="label">Learning</span><b className="serif">{ls.today}</b><span className="small muted">of {settings.learnGoal || 60} min</span></Link>
          </div>
        )}

        <div className="row wrap" style={{ gap: 8 }}>
          <button className="btn primary" onClick={() => openModal('quick')}><Plus size={15} /> Log trade</button>
          {!hiddenPages.has('india') && <Link className="btn" to="/india"><IndianRupee size={15} /> Indian trade</Link>}
          {personal && <Link className="btn" to="/discipline"><BookOpenCheck size={15} /> Log learning</Link>}
          {personal && <Link className="btn" to="/body"><Scale size={15} /> Log food</Link>}
          {can('calm') && <Link className="btn" to="/calm"><Leaf size={15} /> Calm</Link>}
        </div>
      </div>
    </div>
  );
}

// Friends without the personal pages still get Today (guard + quick actions): skip those loads for them
const none = { items: [], active: null, keep: () => {}, tick: () => {}, days: [], byDate: new Map() };
function useMonkSafe(on) { const x = useMonk(on); return on ? x : none; }
function useTodosSafe(on) { const x = useTodos(on); return on ? x : none; }
function useLearnSafe(on) { const x = useLearn(on); return on ? x : none; }
function useDaysSafe(on) { const x = useDays(60, on); return on ? x : none; }
