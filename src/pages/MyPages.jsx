import { useState } from 'react';
import { PanelsTopLeft, Eye, EyeOff, RotateCcw } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { Toggle } from '../components/ui.jsx';
import { NAV, DEFAULT_HIDDEN } from '../lib/pages.js';
import { cls } from '../lib/format.js';

/** Choose which pages show in your menus (web and iPhone). Hidden pages still open from a link. */
export default function MyPages() {
  const { isSuper, can, hiddenPages, updateUser, notify } = useApp();
  const [busy, setBusy] = useState(null);
  const mine = NAV.filter((n) => !n.perm || (n.perm === 'super' ? isSuper : can(n.perm)));
  const set = async (keys) => {
    try { await updateUser({ settings: { hiddenPages: keys } }); } catch (e) { notify(e.message); }
  };
  const flip = async (n) => {
    setBusy(n.key);
    const next = hiddenPages.has(n.key) ? [...hiddenPages].filter((k) => k !== n.key) : [...hiddenPages, n.key];
    await set(next);
    setBusy(null);
  };
  const shown = mine.filter((n) => !hiddenPages.has(n.key)).length;
  return (
    <div className="page">
      <div className="page-head row between wrap" style={{ gap: 12 }}>
        <div>
          <div className="eyebrow">Your app, your way</div>
          <h1 className="row" style={{ margin: '4px 0 0' }}><PanelsTopLeft size={24} /> My pages</h1>
          <div className="muted" style={{ marginTop: 4 }}>Choose what appears in your menus. Trading essentials hides personal extras and keeps your records.</div>
        </div>
        <div className="row wrap"><button className="btn sm" onClick={()=>set(DEFAULT_HIDDEN)}>Trading essentials</button>{hiddenPages.size > 0 && <button className="btn sm" onClick={() => set([])}><RotateCcw size={14} /> Show all</button>}</div>
      </div>
      <p className="muted small" style={{ marginTop: 12 }}>{shown} of {mine.length} pages showing</p>
      <div className="card" style={{ padding: '4px 14px' }}>
        {mine.map((n) => {
          const on = !hiddenPages.has(n.key);
          const I = n.icon;
          return (
            <div key={n.key} className={cls('page-toggle', !on && 'off')}>
              <span className="row" style={{ gap: 10, minWidth: 0 }}>
                <I size={18} className={on ? 'gold' : 'muted'} />
                <span style={{ minWidth: 0 }}><b>{n.label}</b>{n.hint && <span className="muted small"> · {n.hint}</span>}</span>
              </span>
              {n.fixed ? <span className="muted small row" style={{ gap: 4 }}><Eye size={13} /> Always on</span>
                : <span className="row" style={{ gap: 8 }}>{!on && <EyeOff size={14} className="muted" />}<Toggle on={on} onChange={() => busy !== n.key && flip(n)} /></span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
