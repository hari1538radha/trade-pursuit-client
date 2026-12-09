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

const LIST_ICON = { Trading: '📈', Learning: '📚', Health: '💪', Personal: '🌿', Work: '💼' };
const REPEAT_TXT = { daily: 'every day', weekdays: 'weekdays', weekly: 'weekly' };
/** The same title and text the server uses for push reminders */
export function reminderText(t, more = 0) {
  const icon = t.kind === 'reminder' ? '⏰' : LIST_ICON[t.list] || '✅';
  const extra = [t.priority ? `⚑ ${['', 'Important', 'Must do'][t.priority]}` : '', REPEAT_TXT[t.repeat] || '', more ? `${more} more today` : ''].filter(Boolean).join(' · ');
  return { title: `${icon} ${t.kind === 'reminder' ? 'Reminder' : t.list || 'To-do'}${t.time ? ` · ${t.time}` : ''}`, body: [t.title, t.note, extra].filter(Boolean).join('\n') };
}
export const SNOOZE_MINUTES = [5, 9, 10];
let typesReady = false;
async function actionTypes(N) {
  if (typesReady) return;
  await N.registerActionTypes({ types: [{ id: 'TODO', actions: [
    ...SNOOZE_MINUTES.map((m) => ({ id: `snooze-${m}`, title: `Snooze ${m} min` })),
    { id: 'done', title: '✓ Done' },
  ] }] });
  typesReady = true;
}

/**
 * Schedule (or re-schedule) the phone reminders for every to-do with a time and "remind" on,
 * plus the morning brief and evening check-in. Repeating ones repeat on the phone too.
 */
export async function syncReminders(todos, notify = {}) {
  if (!isNative()) return;
  const N = await notif();
  await actionTypes(N);
  const pending = (await N.getPending()).notifications || [];
  const ours = pending.filter((p) => !String(p.extra?.kind || '').startsWith('snooze'));
  if (ours.length) await N.cancel({ notifications: ours.map((p) => ({ id: p.id })) });
  const list = [];
  const now = Date.now();
  for (const t of todos) {
    if (!t.remind || !t.time || (t.repeat === 'none' && t.done)) continue;
    const [h, m] = t.time.split(':').map(Number);
    const base = { ...reminderText(t), actionTypeId: 'TODO', extra: { todo: t.id, kind: 'todo' }, threadIdentifier: 'todos' };
    if (t.repeat === 'daily') list.push({ ...base, id: nid(t.id), schedule: { on: { hour: h, minute: m }, allowWhileIdle: true } });
    else if (t.repeat === 'weekdays') for (let wd = 2; wd <= 6; wd++) list.push({ ...base, id: nid(t.id, wd), schedule: { on: { weekday: wd, hour: h, minute: m }, allowWhileIdle: true } });
    else if (t.repeat === 'weekly' && t.date) list.push({ ...base, id: nid(t.id), schedule: { on: { weekday: parseYmd(t.date).getDay() + 1, hour: h, minute: m }, allowWhileIdle: true } });
    else if (t.date) {
      const at = parseYmd(t.date); at.setHours(h, m, 0, 0);
      if (at.getTime() > now) list.push({ ...base, id: nid(t.id), schedule: { at, allowWhileIdle: true } });
    }
  }
  const daily = (key, on, hm, title, body, url) => {
    if (!on || !/^\d{2}:\d{2}$/.test(hm || '')) return;
    list.push({ id: nid(key), title, body, extra: { kind: key, url }, schedule: { on: { hour: +hm.slice(0, 2), minute: +hm.slice(3, 5) }, allowWhileIdle: true } });
  };
  daily('morning', notify.brief, notify.morning || '08:30', '☀️ Good morning', 'Your to-dos, monk mode day and today’s high-impact news. Tap to plan the day.', '/today');
  daily('evening', notify.checkin, notify.evening || '21:30', '🌙 Evening check-in', 'Tick your monk-mode rules, close your to-dos and journal today’s trades.', '/discipline');
  if (list.length) await N.schedule({ notifications: list.slice(0, 60) }); // iOS keeps at most 64 pending
}

/** Snooze on the phone itself (Xcode app) */
export async function snoozeLocal(t, minutes) {
  const N = await notif();
  await actionTypes(N);
  const txt = reminderText(t);
  await N.schedule({ notifications: [{ id: nid(t.id, `s${Date.now()}`), title: `${txt.title.replace(/ · \d{2}:\d{2}$/, '')} · snoozed ${minutes} min`, body: txt.body, actionTypeId: 'TODO', extra: { todo: t.id, kind: 'snooze' }, schedule: { at: new Date(Date.now() + minutes * 60000), allowWhileIdle: true } }] });
}

/** A one-off local notification (Xcode app), e.g. "cool-down over" */
export async function notifyLocalAt(key, at, title, body, url = '/today') {
  if (!isNative()) return;
  const N = await notif();
  await N.cancel({ notifications: [{ id: nid(key) }] }).catch(() => {});
  if (at.getTime() > Date.now()) await N.schedule({ notifications: [{ id: nid(key), title, body, extra: { kind: key, url }, schedule: { at, allowWhileIdle: true } }] });
}

/** Buttons and taps on phone notifications → { action, todo, url } */
export async function onNotificationAction(cb) {
  if (!isNative()) return () => {};
  const N = await notif();
  const h = await N.addListener('localNotificationActionPerformed', (e) => cb({ action: e.actionId, todo: e.notification?.extra?.todo, url: e.notification?.extra?.url }));
  return () => h.remove();
}

/** In the browser: a reminder that comes due while the app is open (checked now and every 20 s) */
export function webReminderTimer(todos, onFire) {
  if (isNative()) return () => {}; // the phone app gets real notifications
  const check = () => {
    const d = new Date(), day = ymd(d), now = d.getHours() * 60 + d.getMinutes();
    for (const t of todos) {
      if (!t.remind || !/^\d{2}:\d{2}$/.test(t.time || '')) continue;
      const at = +t.time.slice(0, 2) * 60 + +t.time.slice(3, 5);
      const key = `tp.fired.${t.id}.${day}.${t.time}`;
      if (now < at || now - at > 2 || localStorage.getItem(key)) continue;
      localStorage.setItem(key, '1');
      // (with web push on, the server sends the real notification; this is the in-app nudge)
      try { if ('Notification' in window && Notification.permission === 'granted' && !navigator.serviceWorker?.controller) new Notification(t.title, { body: t.note || 'Reminder' }); } catch { /* iOS has no Notification constructor */ }
      onFire?.(t);
    }
  };
  check();
  const id = setInterval(check, 20_000);
  return () => clearInterval(id);
}
