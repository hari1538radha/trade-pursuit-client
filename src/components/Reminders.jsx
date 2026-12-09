import { useEffect } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { useTodos } from '../pages/Todos.jsx';
import { webReminderTimer } from '../lib/native.js';
import { todoOn, todoDone } from '../lib/discipline.js';
import { today } from '../lib/dates.js';

/** Runs in the background: phone notifications are scheduled on load; on the web a toast pops at the time */
export default function Reminders() {
  const { notify } = useApp();
  const { items } = useTodos();
  useEffect(() => {
    if (!items) return undefined;
    const d = today();
    const due = items.filter((t) => t.remind && t.time && todoOn(t, d) && !todoDone(t, d));
    return webReminderTimer(due, (t) => notify(`⏰ ${t.title}`));
  }, [items, notify]);
  return null;
}
