// Dynamic Island and Lock Screen (Live Activity) — Xcode iPhone app only; does nothing on the web.
// One activity at a time, id "tp": a cool-down countdown, or your trading day (P&L, trades, guard, monk day).
import { isNative } from './native.js';

let mod;
const LA = async () => (mod ||= (await import('capacitor-live-activity')).LiveActivity);
const ID = 'tp';

export async function islandAvailable() {
  if (!isNative()) return false;
  try { return (await (await LA()).isAvailable()).value !== false; } catch { return false; }
}

async function show(values) {
  if (!(await islandAvailable())) return;
  const L = await LA();
  const state = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v ?? '')]));
  let running = false;
  try { running = (await L.isRunning({ id: ID })).value; } catch { /* older plugin builds */ }
  if (running) await L.updateActivity({ id: ID, contentState: state });
  else await L.startActivity({ id: ID, attributes: { app: 'Trade Pursuit' }, contentState: state });
}

/** Cool-down countdown on the Dynamic Island until `until` */
export async function islandCooldown(until, streak, market) {
  await show({
    mode: 'cooldown', title: 'Cool-down', status: 'Step away',
    message: `${streak} losses in a row${market === 'IN' ? ' · India' : ''}. Only A+ setups after this.`,
    endAt: Math.round(until.getTime() / 1000), // seconds, for the countdown
    accent: 'coral',
  });
}

/**
 * Your trading day: day P&L, trades / cap, guard state, monk-mode day.
 * pnl is already formatted ("+$240", "−₹1,850").
 */
export async function islandDay({ pnl, trades, cap, guard, monk, positive }) {
  await show({
    mode: 'day', title: 'Today', status: pnl, message: [`${trades}${cap ? `/${cap}` : ''} trades`, guard, monk].filter(Boolean).join(' · '),
    accent: positive ? 'mint' : 'coral', endAt: '',
  });
}

export async function islandEnd() {
  if (!(await islandAvailable())) return;
  try { await (await LA()).endActivity({ id: ID, contentState: { mode: 'end', title: 'Done', status: '', message: '' } }); } catch { /* not running */ }
}
