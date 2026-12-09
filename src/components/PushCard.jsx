import { useEffect, useState } from 'react';
import { BellRing, BellOff, Share, SquarePlus, Send, Sunrise, MoonStar, Smartphone } from 'lucide-react';
import { Toggle } from './ui.jsx';
import { isNative } from '../lib/native.js';
import { useApp } from '../store/AppContext.jsx';
import { pushState, enablePush, disablePush } from '../lib/push.js';

/** "Enable reminders" on the To-do page: explains each step for this device */
export default function PushCard() {
  const { api, notify } = useApp();
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => pushState().then(setState).catch(() => setState('unsupported'));
  useEffect(() => { refresh(); }, []);
  if (!state) return null;
  if (state === 'native') return <DailyNotes />;
  const run = (f, msg) => async () => {
    setBusy(true);
    try { await f(); if (msg) notify(msg); } catch (e) { notify(e.message); } finally { setBusy(false); refresh(); }
  };
  return (
    <div className="card push-card soft-lav">
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <span className="soft-ico">{state === 'on' ? <BellRing size={20} /> : <BellOff size={20} />}</span>
        <div className="grow" style={{ minWidth: 0 }}>
          {state === 'on' && <><b>Reminders are on for this device</b><p className="muted small" style={{ margin: '4px 0 0' }}>They arrive at their time even when the phone is locked.</p></>}
          {state === 'off' && <><b>Get reminders on your lock screen</b><p className="muted small" style={{ margin: '4px 0 0' }}>Tap Enable and choose Allow. Then any to-do with “Remind me” and a time will notify you.</p></>}
          {state === 'needs-home-screen' && (
            <>
              <b>Add Trade Pursuit to your Home Screen first</b>
              <ol className="muted small steps-ol">
                <li>Tap <Share size={13} /> <b>Share</b> in Safari's toolbar</li>
                <li>Tap <SquarePlus size={13} /> <b>Add to Home Screen</b>, then <b>Add</b></li>
                <li>Open the new icon and come back here to tap <b>Enable</b></li>
              </ol>
              <p className="muted small" style={{ margin: 0 }}>iPhones only send website notifications to apps on the Home Screen (iOS 16.4 or later).</p>
            </>
          )}
          {state === 'denied' && <><b>Notifications are blocked</b><p className="muted small" style={{ margin: '4px 0 0' }}>Turn them on in Settings → Notifications → Trade Pursuit, then reopen the app.</p></>}
          {state === 'unsupported' && <><b>This browser can't show reminders</b><p className="muted small" style={{ margin: '4px 0 0' }}>On iPhone, update to iOS 16.4 or later and use the Home Screen app.</p></>}
        </div>
      </div>
      {(state === 'off' || state === 'on') && (
        <div className="row" style={{ gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
          {state === 'off' && <button className="btn primary" disabled={busy} onClick={run(() => enablePush(api), 'Reminders on')}><BellRing size={15} /> Enable reminders</button>}
          {state === 'on' && <button className="btn" disabled={busy} onClick={run(() => api.push.test(), 'Test sent. Lock the phone to see it.')}><Send size={14} /> Send a test</button>}
          {state === 'on' && <button className="btn ghost" disabled={busy} onClick={run(() => disablePush(api), 'Reminders off for this device')}>Turn off</button>}
        </div>
      )}
      {state === 'on' && <DailyNotes inner />}
    </div>
  );
}

/** Morning brief and evening check-in: times and on/off, saved to your account */
function DailyNotes({ inner }) {
  const { settings, updateUser, notify } = useApp();
  const n = { brief: false, checkin: false, morning: '08:30', evening: '21:30', ...(settings.notify || {}) };
  const save = async (p) => { try { await updateUser({ settings: { notify: { ...n, ...p } } }); } catch (e) { notify(e.message); } };
  const rows = [
    ['brief', 'morning', Sunrise, 'Morning brief', 'To-dos, monk mode day and today’s high-impact news'],
    ['checkin', 'evening', MoonStar, 'Evening check-in', 'Rules kept, open to-dos, journal reminder'],
  ];
  const body = (
    <div className="col" style={{ gap: 8, marginTop: inner ? 14 : 0 }}>
      {rows.map(([k, t, I, label, hint]) => (
        <div key={k} className="row between notes-row">
          <span className="row" style={{ gap: 10, minWidth: 0 }}><I size={18} className="blue" /><span style={{ minWidth: 0 }}><b>{label}</b><span className="muted small" style={{ display: 'block' }}>{hint}</span></span></span>
          <span className="row" style={{ gap: 8, flex: 'none' }}>
            <input type="time" className="input mini-time" value={n[t]} aria-label={`${label} time`} onChange={(e) => save({ [t]: e.target.value })} disabled={!n[k]} />
            <Toggle on={n[k]} onChange={(v) => save({ [k]: v })} />
          </span>
        </div>
      ))}
      {isNative() && (
        <div className="row between notes-row">
          <span className="row" style={{ gap: 10, minWidth: 0 }}><Smartphone size={18} className="blue" /><span><b>Dynamic Island</b><span className="muted small" style={{ display: 'block' }}>Today’s P&amp;L, trades and guard; cool-downs count down there</span></span></span>
          <Toggle on={!!n.island} onChange={(v) => save({ island: v })} />
        </div>
      )}
    </div>
  );
  return inner ? body : <div className="card soft-lav">{body}</div>;
}
