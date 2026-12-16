import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Trash2, Flame, BarChart3, CalendarRange, SquareCheckBig, Heart, IndianRupee, HandCoins, Bookmark, ListChecks } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { tradingSides } from '../lib/discipline.js';
import { compressImage } from '../lib/image.js';
import { Dialog, Field } from '../components/ui.jsx';
import { initials, cls } from '../lib/format.js';

/** You: who you are as a trader (from your own trades) and every report in one place */
export default function Profile() {
  const { user, trades, openModal, can, hiddenPages, settings } = useApp();
  const [edit, setEdit] = useState(false);
  const sides = useMemo(() => tradingSides(trades), [trades]);
  const role = settings.tagline || (user.role === 'superadmin' ? 'Trader · owner' : user.role === 'admin' ? 'Trader · admin' : 'Trader');
  const reports = [
    !hiddenPages.has('progress') && { tone:'lav', icon:BarChart3, title:'Goals & scenarios', text:'Progress, win rate and outcomes', to:'/progress' },
    !hiddenPages.has('derivatives') && { tone:'mint', icon:CalendarRange, title:'Options & futures',text:'India and US plans and results',to:'/derivatives' },
    { tone: 'lav', icon: BarChart3, title: 'Analytics report', text: 'Win rate, R, sessions and setups', to: '/analytics', mark: true },
    { tone: 'mint', icon: CalendarRange, title: 'Monthly report', text: 'PDF of any month or week', onClick: () => openModal('report'), mark: true },
    can('lifestyle') && { tone: 'peach', icon: SquareCheckBig, title: 'Discipline report', text: 'Monk mode, learning and tilt check', to: '/discipline', mark: true },
    !hiddenPages.has('body') && can('lifestyle') && { tone: 'pink', icon: Heart, title: 'Body report', text: 'Weight, food and Apple Health', to: '/body' },
    !hiddenPages.has('india') && { tone: 'lav', icon: IndianRupee, title: 'India F&O', text: 'Net P&L after every charge', to: '/india' },
    can('payouts') && { tone: 'mint', icon: HandCoins, title: 'Payouts report', text: 'Prop-firm purchases vs payouts', to: '/payouts' },
    !hiddenPages.has('todos') && can('lifestyle') && { tone: 'peach', icon: ListChecks, title: 'To-do & reminders', text: 'Your daily list', to: '/todos' },
  ].filter(Boolean);
  return (
    <div className="page profile-page">
      <div className="profile-curve" aria-hidden="true" />
      <div className="profile-top">
        <div className="profile-avatar">
          {settings.avatar ? <img src={settings.avatar} alt="" /> : <span>{initials(user.displayName)}</span>}
          <i className="profile-badge"><Flame size={18} /></i>
        </div>
        <div style={{ minWidth: 0 }}>
          <h1 className="profile-name">{user.displayName}</h1>
          <div className="muted">{role}</div>
          <button className="link-btn" onClick={() => setEdit(true)}>Change profile</button>
        </div>
      </div>

      <h3 className="side-title">Global journal · strengths</h3>
      <div className="row wrap" style={{ gap: 8 }}>
        {sides.strong.length ? sides.strong.map((s) => <span key={s} className="side-tag mint">{s}</span>) : <span className="muted small">Log at least 5 trades with sessions and emotions to see this.</span>}
      </div>
      <h3 className="side-title">Global journal · areas to review</h3>
      <div className="row wrap" style={{ gap: 8 }}>
        {sides.weak.length ? sides.weak.map((s) => <span key={s} className="side-tag peach">{s}</span>) : <span className="muted small">{sides.strong.length ? 'Nothing costing you money stands out. Keep it that way.' : '—'}</span>}
      </div>

      <h2 className="section-title" style={{ marginTop: 34 }}>My reports</h2>
      <div className="report-grid">
        {reports.map((r) => {
          const I = r.icon;
          const body = (
            <>
              {r.mark && <Bookmark className="report-mark" size={26} fill="currentColor" strokeWidth={0} aria-hidden="true" />}
              <I size={22} className="report-ico" />
              <b>{r.title}</b>
              <span>{r.text}</span>
            </>
          );
          return r.to
            ? <Link key={r.title} to={r.to} className={cls('report-card', `soft-${r.tone}`, `rc-${r.tone}`)}>{body}</Link>
            : <button key={r.title} onClick={r.onClick} className={cls('report-card', `soft-${r.tone}`, `rc-${r.tone}`)}>{body}</button>;
        })}
      </div>
      <EditProfile open={edit} onClose={() => setEdit(false)} openSettings={() => { setEdit(false); openModal('settings'); }} />
    </div>
  );
}

function EditProfile({ open, onClose, openSettings }) {
  const { user, settings, updateUser, notify } = useApp();
  const [f, setF] = useState(null);
  const file = useRef(null);
  if (open && !f) setF({ name: user.displayName, tagline: settings.tagline || '', avatar: settings.avatar || '' });
  if (!open && f) setF(null);
  if (!f) return <Dialog open={false} onClose={onClose} />;
  const pick = async (fl) => { if (!fl) return; try { setF((x) => ({ ...x, avatar: '' })); const url = await compressImage(fl, 320, 0.82); setF((x) => ({ ...x, avatar: url })); } catch { notify("Couldn't read that photo"); } };
  const save = async () => {
    try { await updateUser({ displayName: f.name.trim() || user.displayName, settings: { tagline: f.tagline.trim().slice(0, 60), avatar: f.avatar || null } }); notify('Profile saved'); onClose(); }
    catch (e) { notify(e.message); }
  };
  return (
    <Dialog open onClose={onClose} title="Edit profile">
      <div className="col" style={{ gap: 14 }}>
        <div className="row" style={{ gap: 14 }}>
          <div className="profile-avatar sm">{f.avatar ? <img src={f.avatar} alt="" /> : <span>{initials(f.name || user.displayName)}</span>}</div>
          <div className="col" style={{ gap: 6 }}>
            <button className="btn sm" onClick={() => file.current?.click()}><Camera size={14} /> {f.avatar ? 'Change photo' : 'Add photo'}</button>
            {f.avatar && <button className="btn sm ghost" onClick={() => setF({ ...f, avatar: '' })}><Trash2 size={14} /> Remove</button>}
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
        </div>
        <Field label="Name"><input className="input" value={f.name} maxLength={40} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Under your name" hint="e.g. Gold scalper · NIFTY options"><input className="input" value={f.tagline} maxLength={60} onChange={(e) => setF({ ...f, tagline: e.target.value })} /></Field>
        <button className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={openSettings}>Password, guardrails and other settings</button>
        <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Save</button></div>
      </div>
    </Dialog>
  );
}
