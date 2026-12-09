// Web Push reminders: for the Home Screen web app on iPhone (iOS 16.4+) and desktop browsers.
// The server sends each reminder at its time, so it arrives even when the phone is locked.
import { isNative } from './native.js';

// The worker calls the API for notification buttons, so it gets the API address in its URL
const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') + '/api';
const SW = `/sw.js?api=${encodeURIComponent(API)}`;

export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** Register the service worker early (it's tiny and doesn't cache anything) */
export function registerWorker() {
  if (isNative() || !('serviceWorker' in navigator) || import.meta.env.VITE_DEMO === 'true') return;
  navigator.serviceWorker.register(SW).catch(() => {});
}

const b64ToBytes = (b64) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/**
 * Where this device stands:
 * native (the Xcode app has its own reminders) | needs-home-screen | unsupported | denied | off | on
 */
export async function pushState() {
  if (isNative()) return 'native';
  if (isIOS() && !isStandalone()) return 'needs-home-screen';
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

/** Ask permission (must run from a tap) and save this device on the server */
export async function enablePush(api) {
  const { key } = await api.push.key();
  if (!key) throw new Error('Reminders are not set up on the server yet (VAPID keys missing).');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error(perm === 'denied' ? 'Notifications are blocked. Turn them on in Settings → Notifications → Trade Pursuit.' : 'Notifications were not allowed.');
  const reg = await navigator.serviceWorker.register(SW);
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
  const j = sub.toJSON();
  await api.push.subscribe({ endpoint: j.endpoint, keys: j.keys, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, device: isIOS() ? 'iPhone' : navigator.userAgent.slice(0, 120) });
}

export async function disablePush(api) {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) { await api.push.unsubscribe({ endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
}
