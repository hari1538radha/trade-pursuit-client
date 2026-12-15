import { useEffect, useState } from 'react';
import { useApp } from './AppContext.jsx';
import { syncReminders } from '../lib/native.js';

/** Load, change and tick to-dos; keeps phone reminders in step */
export function useTodos(enabled = true) {
  const { api, notify, settings } = useApp();
  const [items, setItems] = useState(null);
  const [me] = useState(() => Math.random().toString(36).slice(2)); // this copy of the list
  const load = () =>
    api.personal
      .list('life/todos')
      .then((r) => setItems(r.items))
      .catch((e) => {
        notify(e.message);
        setItems((x) => x || []);
      });
  useEffect(() => {
    if (!enabled) return undefined;
    load();
    // Another screen (the snooze sheet, a notification button) changed a to-do: reload
    const on = (e) => {
      if (e.detail?.from !== me) load();
    };
    window.addEventListener('todos:changed', on);
    return () => window.removeEventListener('todos:changed', on);
  }, []); // eslint-disable-line
  useEffect(() => {
    if (items && enabled) syncReminders(items, settings.notify || {}).catch(() => {});
  }, [items, settings.notify]); // eslint-disable-line
  const save = async (b, id) => {
    const { item } = id
      ? await api.personal.update('life/todos', id, b)
      : await api.personal.create('life/todos', b);
    setItems((xs) => (id ? xs.map((x) => (x.id === id ? item : x)) : [...xs, item]));
    window.dispatchEvent(new CustomEvent('todos:changed', { detail: { from: me } }));
    return item;
  };
  const remove = async (id) => {
    await api.personal.remove('life/todos', id);
    setItems((xs) => xs.filter((x) => x.id !== id));
    window.dispatchEvent(new CustomEvent('todos:changed', { detail: { from: me } }));
  };
  const tick = (t, day) => {
    if (t.repeat && t.repeat !== 'none') {
      const on = (t.doneOn || []).includes(day);
      return save(
        { doneOn: on ? t.doneOn.filter((d) => d !== day) : [...(t.doneOn || []), day].slice(-1000) },
        t.id,
      );
    }
    return save({ done: !t.done }, t.id);
  };
  return { items, save, remove, tick };
}
