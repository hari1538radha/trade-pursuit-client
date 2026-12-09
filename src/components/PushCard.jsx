import { useEffect, useState } from 'react';
import { BellRing, BellOff, Share, SquarePlus, Send } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { pushState, enablePush, disablePush } from '../lib/push.js';

/** "Enable reminders" on the To-do page: explains each step for this device */
export default function PushCard() {
  const { api, notify } = useApp();
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => pushState().then(setState).catch(() => setState('unsupported'));
  useEffect(() => { refresh(); }, []);
  if (!state || state === 'native') return null;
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
    </div>
  );
}
