import { useEffect, useMemo, useState } from 'react';
import { ListChecks, Plus, Bell, BellOff, Repeat, Trash2, Pencil, ChevronLeft, ChevronRight, Flag } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { Seg, Field, Dialog, Toggle, Empty } from '../components/ui.jsx';
import { todoOn, todoDone } from '../lib/discipline.js';
import { allowReminders, syncReminders, isNative } from '../lib/native.js';
import { today, addDays, parseYmd } from '../lib/dates.js';
import { cls } from '../lib/format.js';
import PushCard from '../components/PushCard.jsx';

export const LISTS = ['Trading', 'Learning', 'Health', 'Personal', 'Work'];
const REPEAT = [{ value: 'none', label: 'Once' }, { value: 'daily', label: 'Every day' }, { value: 'weekdays', label: 'Weekdays' }, { value: 'weekly', label: 'Weekly' }];
const PRIO = ['', 'Important', 'Must do'];

/** Load, change and tick to-dos; keeps phone reminders in step */
export function useTodos(enabled = true) {
  const { api, notify, settings } = useApp();
  const [items, setItems] = useState(null);
  const [me] = useState(() => Math.random().toString(36).slice(2)); // this copy of the list
  const load = () => api.personal.list('life/todos').then((r) => setItems(r.items)).catch((e) => { notify(e.message); setItems((x) => x || []); });
  useEffect(() => {
    if (!enabled) return undefined;
    load();
    // Another screen (the snooze sheet, a notification button) changed a to-do: reload
    const on = (e) => { if (e.detail?.from !== me) load(); };
    window.addEventListener('todos:changed', on);
    return () => window.removeEventListener('todos:changed', on);
  }, []); // eslint-disable-line
  useEffect(() => { if (items && enabled) syncReminders(items, settings.notify || {}).catch(() => {}); }, [items, settings.notify]); // eslint-disable-line
  const save = async (b, id) => {
    const { item } = id ? await api.personal.update('life/todos', id, b) : await api.personal.create('life/todos', b);
    setItems((xs) => (id ? xs.map((x) => (x.id === id ? item : x)) : [...xs, item]));
    window.dispatchEvent(new CustomEvent('todos:changed', { detail: { from: me } }));
    return item;
  };
  const remove = async (id) => { await api.personal.remove('life/todos', id); setItems((xs) => xs.filter((x) => x.id !== id)); window.dispatchEvent(new CustomEvent('todos:changed', { detail: { from: me } })); };
  const tick = (t, day) => {
    if (t.repeat && t.repeat !== 'none') {
      const on = (t.doneOn || []).includes(day);
      return save({ doneOn: on ? t.doneOn.filter((d) => d !== day) : [...(t.doneOn || []), day].slice(-1000) }, t.id);
    }
    return save({ done: !t.done }, t.id);
  };
  return { items, save, remove, tick };
}

/** One line in a list: tick box, title, time, list name */
export function TodoRow({ t, day, onTick, onEdit }) {
  const done = todoDone(t, day);
  const late = !done && t.repeat === 'none' && t.date && t.date < day;
  return (
    <div className={cls('todo-row', done && 'done')}>
      <label className="todo-check">
        <input type="checkbox" checked={done} onChange={() => onTick(t)} aria-label={`Mark "${t.title}" ${done ? 'not done' : 'done'}`} />
        <span className="todo-title">{t.title}</span>
      </label>
      <span className="row small muted" style={{ gap: 6, flex: 'none' }}>
        {t.priority > 0 && <Flag size={13} className={t.priority === 2 ? 'neg' : 'gold'} aria-label={PRIO[t.priority]} />}
        {t.repeat && t.repeat !== 'none' && <Repeat size={13} aria-label="Repeats" />}
        {t.remind && <Bell size={13} aria-label="Reminder on" />}
        {late && <span className="neg">overdue</span>}
        {t.time && <span className="mono">{t.time}</span>}
        {onEdit && <button className="icon-btn sm" onClick={() => onEdit(t)} aria-label={`Edit ${t.title}`}><Pencil size={13} /></button>}
      </span>
    </div>
  );
}

export default function Todos() {
  const { notify, confirmAsk } = useApp();
  const { items, save, remove, tick } = useTodos();
  const [day, setDay] = useState(today());
  const [view, setView] = useState('day'); // day | all | done
  const [list, setList] = useState('All');
  const [edit, setEdit] = useState(null);
  const [quick, setQuick] = useState('');

  const shown = useMemo(() => {
    const xs = (items || []).filter((t) => list === 'All' || t.list === list);
    if (view === 'all') return xs.filter((t) => !(t.repeat === 'none' && t.done));
    if (view === 'done') return xs.filter((t) => t.repeat === 'none' && t.done);
    return xs.filter((t) => todoOn(t, day));
  }, [items, list, view, day]);
  const sorted = [...shown].sort((a, b) => Number(todoDone(a, day)) - Number(todoDone(b, day)) || (b.priority || 0) - (a.priority || 0) || (a.time || '99').localeCompare(b.time || '99'));
  const doneN = shown.filter((t) => todoDone(t, day)).length;

  const addQuick = async (e) => {
    e.preventDefault();
    const title = quick.trim();
    if (!title) return;
    // "Backtest 30 trades @19:00" → a timed to-do with a reminder
    const m = /@\s*([01]?\d|2[0-3])[:.]([0-5]\d)\s*$/.exec(title);
    const time = m ? `${m[1].padStart(2, '0')}:${m[2]}` : '';
    try { await save({ title: m ? title.slice(0, m.index).trim() : title, date: day, time, remind: !!time, list: list === 'All' ? 'Personal' : list }); setQuick(''); }
    catch (er) { notify(er.message); }
  };
  const label = day === today() ? 'Today' : day === addDays(today(), 1) ? 'Tomorrow' : parseYmd(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <div className="page">
      <div className="page-head row between wrap" style={{ gap: 12 }}>
        <div>
          <div className="eyebrow">Daily list</div>
          <h1 className="row" style={{ margin: '4px 0 0' }}><ListChecks size={24} /> To-do &amp; reminders</h1>
        </div>
        <button className="btn primary" onClick={() => setEdit({})}><Plus size={15} /> New</button>
      </div>

      <div className="row wrap between" style={{ gap: 10, marginTop: 14 }}>
        <Seg options={[{ value: 'day', label: 'By day' }, { value: 'all', label: 'Open' }, { value: 'done', label: 'Done' }]} value={view} onChange={setView} size="sm" />
        {view === 'day' && (
          <div className="row month-pick">
            <button className="icon-btn" onClick={() => setDay(addDays(day, -1))} aria-label="Previous day"><ChevronLeft size={16} /></button>
            <b style={{ minWidth: 110, textAlign: 'center' }}>{label}</b>
            <button className="icon-btn" onClick={() => setDay(addDays(day, 1))} aria-label="Next day"><ChevronRight size={16} /></button>
          </div>
        )}
      </div>
      <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>
        {['All', ...LISTS].map((l) => <button key={l} className={cls('chip', list === l && 'on')} onClick={() => setList(l)}>{l}</button>)}
      </div>

      <form className="card row" style={{ marginTop: 14, gap: 8, padding: '8px 12px' }} onSubmit={addQuick}>
        <Plus size={16} className="muted" />
        <input className="input grow" style={{ background: 'none', border: 0 }} placeholder="Add a to-do… (end with @19:00 for a reminder)" value={quick} onChange={(e) => setQuick(e.target.value)} aria-label="New to-do" />
        <button className="btn sm" type="submit" disabled={!quick.trim()}>Add</button>
      </form>

      {items == null ? <p className="muted" style={{ marginTop: 16 }}>Loading…</p> : sorted.length === 0 ? (
        <div style={{ marginTop: 20 }}><Empty icon={<ListChecks size={28} />} title={view === 'done' ? 'Nothing finished yet' : 'Nothing here'}>{view === 'day' ? 'Add what today needs: pre-market plan, backtest block, workout, an early night.' : ''}</Empty></div>
      ) : (
        <div className="card" style={{ marginTop: 14, padding: '6px 14px' }}>
          {view === 'day' && <div className="row between small muted" style={{ padding: '8px 0' }}><span>{doneN} of {shown.length} done</span><div className="bar" style={{ width: 140 }}><i style={{ width: `${shown.length ? (doneN / shown.length) * 100 : 0}%` }} /></div></div>}
          {sorted.map((t) => <TodoRow key={t.id} t={t} day={day} onTick={(x) => tick(x, day).catch((e) => notify(e.message))} onEdit={setEdit} />)}
        </div>
      )}
      <div style={{ marginTop: 14 }}><PushCard /></div>

      <TodoDialog item={edit} day={day} onClose={() => setEdit(null)} onSave={async (b, id) => { await save(b, id); setEdit(null); notify('Saved'); }}
        onDelete={async (t) => { if (await confirmAsk(`Delete "${t.title}"?`, 'danger')) { await remove(t.id); setEdit(null); } }} />
    </div>
  );
}

function TodoDialog({ item, day, onClose, onSave, onDelete }) {
  const [f, setF] = useState(null);
  const [seen, setSeen] = useState(null);
  if (item && seen !== item) {
    setSeen(item);
    setF({ title: '', note: '', kind: 'todo', list: 'Personal', date: day, time: '', repeat: 'none', priority: 0, remind: false, ...item });
  }
  if (!item && seen) setSeen(null);
  if (!item || !f) return <Dialog open={false} onClose={onClose} />;
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const submit = async () => {
    if (f.remind && isNative() && !(await allowReminders())) { set({ remind: false }); return; }
    const { id, user, createdAt, updatedAt, ...b } = f; // eslint-disable-line no-unused-vars
    await onSave(b, item.id);
  };
  return (
    <Dialog open onClose={onClose} title={item.id ? 'Edit' : 'New to-do or reminder'}>
      <div className="col" style={{ gap: 12 }}>
        <Seg options={[{ value: 'todo', label: 'To-do' }, { value: 'reminder', label: 'Reminder' }]} value={f.kind} onChange={(kind) => set({ kind, remind: kind === 'reminder' ? true : f.remind })} size="sm" />
        <Field label="What"><input className="input" autoFocus value={f.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} /></Field>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 12 }}>
          <Field label="Day"><input type="date" className="input" value={f.date} onChange={(e) => set({ date: e.target.value })} /></Field>
          <Field label="Time"><input type="time" className="input" value={f.time} onChange={(e) => set({ time: e.target.value })} /></Field>
          <Field label="List"><select className="input" value={f.list} onChange={(e) => set({ list: e.target.value })}>{LISTS.map((l) => <option key={l}>{l}</option>)}</select></Field>
        </div>
        <Field label="Repeat"><Seg options={REPEAT} value={f.repeat} onChange={(repeat) => set({ repeat })} size="sm" /></Field>
        <Field label="Priority"><Seg options={[{ value: 0, label: 'Normal' }, { value: 1, label: 'Important' }, { value: 2, label: 'Must do' }]} value={f.priority} onChange={(priority) => set({ priority })} size="sm" /></Field>
        <div className="row between card" style={{ padding: '10px 14px' }}>
          <span className="row" style={{ gap: 8 }}>{f.remind ? <Bell size={16} /> : <BellOff size={16} />} Remind me {f.time ? `at ${f.time}` : '(pick a time)'}</span>
          <Toggle on={f.remind} onChange={(remind) => set({ remind })} />
        </div>
        <Field label="Note"><textarea className="input" rows={2} value={f.note} onChange={(e) => set({ note: e.target.value })} maxLength={500} /></Field>
        <div className="row between">
          {item.id ? <button className="btn ghost neg" onClick={() => onDelete(item)}><Trash2 size={14} /> Delete</button> : <span />}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn ghost" onClick={onClose}>Cancel</button>
            <button className="btn primary" disabled={!f.title.trim() || (f.remind && !f.time)} onClick={submit}>Save</button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
