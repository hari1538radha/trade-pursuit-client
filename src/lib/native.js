// iPhone app helpers (Capacitor): Apple Health and reminder notifications.
// In a browser these quietly do nothing, so every page works on the web too.
import { Capacitor } from '@capacitor/core';
import { ymd, parseYmd, addDays } from './dates.js';

export const isNative = () => Capacitor.isNativePlatform();
export const platform = () => Capacitor.getPlatform(); // ios | android | web

// ------------------------------------------------------------------ Apple Health
const READ = ['steps', 'distance', 'calories', 'weight'];
let healthMod;
const health = async () => (healthMod ||= (await import('@capgo/capacitor-health')).Health);

export async function healthAvailable() {
  if (!isNative()) return false;
  try { return (await (await health()).isAvailable()).available; } catch { return false; }
}

/**
 * Daily totals for the last `days` days: steps, walking distance (km), active energy (kcal)
 * and the latest weight each day. Asks for permission the first time.
 * → { 'YYYY-MM-DD': { steps, distance, activeKcal, weight } }
 */
export async function readHealthDays(days = 7) {
  const H = await health();
  await H.requestAuthorization({ read: READ, write: [] });
  const end = new Date();
  const start = parseYmd(addDays(ymd(end), -(days - 1)));
  const out = {};
  const put = (iso, k, v) => { if (v == null || !Number.isFinite(v)) return; const d = ymd(new Date(iso)); (out[d] ||= {})[k] = v; };
  const agg = async (dataType, aggregation = 'sum') => {
    try { return (await H.queryAggregated({ dataType, startDate: start.toISOString(), endDate: end.toISOString(), bucket: 'day', aggregation })).samples || []; } catch { return []; }
  };
  for (const s of await agg('steps')) put(s.startDate, 'steps', Math.round(s.value));
  for (const s of await agg('distance')) put(s.startDate, 'distance', Math.round((s.unit === 'meter' || s.value > 200 ? s.value / 1000 : s.value) * 100) / 100);
  for (const s of await agg('calories')) put(s.startDate, 'activeKcal', Math.round(s.value));
  for (const s of await agg('weight', 'average')) put(s.startDate, 'weight', Math.round(s.value * 10) / 10);
  return out;
}

// ------------------------------------------------------------------ Reminders
let notifMod;
const notif = async () => (notifMod ||= (await import('@capacitor/local-notifications')).LocalNotifications);
// A stable number for each to-do (notification ids must be 32-bit integers)
const nid = (id, k = 0) => { let h = 7; for (const c of `${id}:${k}`) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 2_000_000_000; };

/** Ask once for permission to show reminders. Returns true when allowed. */
export async function allowReminders() {
  if (isNative()) {
    const N = await notif();
    const p = await N.checkPermissions();
    if (p.display === 'granted') return true;
    return (await N.requestPermissions()).display === 'granted';
  }
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  return (await Notification.requestPermission()) === 'granted';
}

/**
 * Schedule (or re-schedule) the phone reminders for every to-do with a time and "remind" on.
 * Repeating ones repeat on the phone too. Safe to call after every change.
 */
export async function syncReminders(todos) {
  if (!isNative()) return;
  const N = await notif();
  const pending = (await N.getPending()).notifications || [];
  if (pending.length) await N.cancel({ notifications: pending.map((p) => ({ id: p.id })) });
  const list = [];
  const now = Date.now();
  for (const t of todos) {
    if (!t.remind || !t.time || (t.repeat === 'none' && t.done)) continue;
    const [h, m] = t.time.split(':').map(Number);
    const base = { title: t.kind === 'reminder' ? 'Reminder' : 'To-do', body: t.title, extra: { todo: t.id } };
    if (t.repeat === 'daily') list.push({ ...base, id: nid(t.id), schedule: { on: { hour: h, minute: m }, allowWhileIdle: true } });
    else if (t.repeat === 'weekdays') for (let wd = 2; wd <= 6; wd++) list.push({ ...base, id: nid(t.id, wd), schedule: { on: { weekday: wd, hour: h, minute: m }, allowWhileIdle: true } });
    else if (t.repeat === 'weekly' && t.date) list.push({ ...base, id: nid(t.id), schedule: { on: { weekday: parseYmd(t.date).getDay() + 1, hour: h, minute: m }, allowWhileIdle: true } });
    else if (t.date) {
      const at = parseYmd(t.date); at.setHours(h, m, 0, 0);
      if (at.getTime() > now) list.push({ ...base, id: nid(t.id), schedule: { at, allowWhileIdle: true } });
    }
  }
  if (list.length) await N.schedule({ notifications: list.slice(0, 60) }); // iOS keeps at most 64 pending
}

/** In the browser: a reminder that fires while the page is open */
export function webReminderTimer(todos, onFire) {
  if (isNative() || !('Notification' in window)) return () => {};
  const id = setInterval(() => {
    const d = new Date(), hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, day = ymd(d);
    for (const t of todos) {
      const key = `tp.fired.${t.id}.${day}.${hm}`;
      if (!t.remind || t.time !== hm || localStorage.getItem(key)) continue;
      localStorage.setItem(key, '1');
      // (with web push on, the server sends the real notification; this is the in-app nudge)
      try { if (Notification.permission === 'granted' && !navigator.serviceWorker?.controller) new Notification(t.title, { body: t.note || 'Reminder' }); } catch { /* iOS has no Notification constructor */ }
      onFire?.(t);
    }
  }, 20_000);
  return () => clearInterval(id);
}
