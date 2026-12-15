import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlarmClock, Check, X } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { useTodos } from '../store/useTodos.js';
import { webReminderTimer, onNotificationAction, snoozeLocal, isNative, reminderText, SNOOZE_MINUTES } from '../lib/native.js';
import { todoOn, todoDone } from '../lib/discipline.js';
import { today } from '../lib/dates.js';

/**
 * Runs in the background. Phone notifications are scheduled on load; a reminder that fires
 * while the app is open, or a notification you tap, opens the snooze sheet (5, 9 or 10 minutes).
 */
export default function Reminders() {
  const { api, notify } = useApp();
  const { items, tick } = useTodos();
  const loc = useLocation();
  const navigate = useNavigate();
  const [active, setActive] = useState(null);

  // In-app: the reminder's time comes while you're using the app
  useEffect(() => {
    if (!items) return undefined;
    const d = today();
    const due = items.filter((t) => t.remind && t.time && todoOn(t, d) && !todoDone(t, d));
    return webReminderTimer(due, (t) => setActive(t));
  }, [items]);

  // Tapped a notification: /todos?remind=<id>
  useEffect(() => {
    const id = new URLSearchParams(loc.search).get('remind');
    if (!id || !items) return;
    const t = items.find((x) => x.id === id);
    if (t) setActive(t);
    navigate(loc.pathname, { replace: true });
  }, [loc.search, items]); // eslint-disable-line

  // The worker asks the open app to go to a reminder
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    const on = (e) => { if (e.data?.type === 'open') { const u = new URL(e.data.url); navigate(u.pathname + u.search); } };
    navigator.serviceWorker.addEventListener('message', on);
    return () => navigator.serviceWorker.removeEventListener('message', on);
  }, []); // eslint-disable-line

  // Xcode app: buttons on the notification itself
  useEffect(() => {
    let off = () => {};
    onNotificationAction(async ({ action, todo, url }) => {
      const t = items?.find((x) => x.id === todo);
      if (action?.startsWith('snooze-') && t) { await snoozeLocal(t, +action.split('-')[1]); notify(`Snoozed ${action.split('-')[1]} min`); }
      else if (action === 'done' && t) { await tick(t, today()); window.dispatchEvent(new Event('todos:changed')); notify('Marked done'); }
      else if (t) setActive(t);
      else if (url) navigate(url);
    }).then((f) => { off = f; });
    return () => off();
  }, [items]); // eslint-disable-line

  const snooze = async (m) => {
    const t = active;
    setActive(null);
    try {
      if (isNative()) await snoozeLocal(t, m);
      else await api.push.snooze(t.id, m);
      notify(`Snoozed ${m} min · back at ${new Date(Date.now() + m * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    } catch (e) { notify(e.message); }
  };
  const done = async () => {
    const t = active;
    setActive(null);
    try { await tick(t, today()); window.dispatchEvent(new Event('todos:changed')); notify('Done ✓'); } catch (e) { notify(e.message); }
  };
  const txt = active ? reminderText(active) : null;
  return (
    <AnimatePresence>
      {active && (
        <motion.div className="overlay snooze-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setActive(null)}>
          <motion.div className="snooze-sheet glass" role="dialog" aria-label="Reminder" initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grab" />
            <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
              <span className="soft-ico"><AlarmClock size={20} /></span>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="label">{txt.title}</div>
                <b className="snooze-title">{active.title}</b>
                {active.note && <p className="muted small" style={{ margin: '4px 0 0' }}>{active.note}</p>}
              </div>
              <button className="icon-btn ghost-ico" onClick={() => setActive(null)} aria-label="Close"><X size={18} /></button>
            </div>
            <div className="snooze-row">
              {SNOOZE_MINUTES.map((m) => <button key={m} className="snooze-btn" onClick={() => snooze(m)}><b>{m}</b><span>min</span></button>)}
            </div>
            <button className="btn primary" style={{ width: '100%', height: 48 }} onClick={done}><Check size={16} /> Mark done</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
