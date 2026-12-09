import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Flame, BarChart3, CalendarRange, SquareCheckBig, Heart, IndianRupee, HandCoins, Bookmark, ListChecks } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { tradingSides } from '../lib/discipline.js';
import { initials, cls } from '../lib/format.js';

/** You: who you are as a trader (from your own trades) and every report in one place */
export default function Profile() {
  const { user, trades, indiaTrades, openModal, can, hiddenPages } = useApp();
  const sides = useMemo(() => tradingSides([...trades, ...indiaTrades]), [trades, indiaTrades]);
  const role = user.role === 'superadmin' ? 'Trader · owner' : user.role === 'admin' ? 'Trader · admin' : 'Trader';
  const reports = [
    { tone: 'lav', icon: BarChart3, title: 'Analytics report', text: 'Win rate, R, sessions and setups', to: '/analytics', mark: true },
    { tone: 'mint', icon: CalendarRange, title: 'Monthly report', text: 'PDF of any month or week', onClick: () => openModal('report'), mark: true },
    can('lifestyle') && { tone: 'peach', icon: SquareCheckBig, title: 'Discipline report', text: 'Monk mode, learning and tilt check', to: '/discipline', mark: true },
    can('lifestyle') && { tone: 'pink', icon: Heart, title: 'Body report', text: 'Weight, food and Apple Health', to: '/body' },
    !hiddenPages.has('india') && { tone: 'lav', icon: IndianRupee, title: 'India F&O', text: 'Net P&L after every charge', to: '/india' },
    can('payouts') && { tone: 'mint', icon: HandCoins, title: 'Payouts report', text: 'Prop-firm purchases vs payouts', to: '/payouts' },
    can('lifestyle') && { tone: 'peach', icon: ListChecks, title: 'To-do & reminders', text: 'Your daily list', to: '/todos' },
  ].filter(Boolean);
  return (
    <div className="page profile-page">
      <div className="profile-curve" aria-hidden="true" />
      <div className="profile-top">
        <div className="profile-avatar">
          <span>{initials(user.displayName)}</span>
          <i className="profile-badge"><Flame size={18} /></i>
        </div>
        <div style={{ minWidth: 0 }}>
          <h1 className="profile-name">{user.displayName}</h1>
          <div className="muted">{role}</div>
          <button className="link-btn" onClick={() => openModal('settings')}>Change profile</button>
        </div>
      </div>

      <h3 className="side-title">Strong side:</h3>
      <div className="row wrap" style={{ gap: 8 }}>
        {sides.strong.length ? sides.strong.map((s) => <span key={s} className="side-tag mint">{s}</span>) : <span className="muted small">Log at least 5 trades with sessions and emotions to see this.</span>}
      </div>
      <h3 className="side-title">Weak side:</h3>
      <div className="row wrap" style={{ gap: 8 }}>
        {sides.weak.length ? sides.weak.map((s) => <span key={s} className="side-tag peach">{s}</span>) : <span className="muted small">{sides.strong.length ? 'Nothing costing you money stands out. Keep it that way.' : '—'}</span>}
      </div>

      <h2 className="section-title" style={{ marginTop: 34 }}>My Reports:</h2>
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
    </div>
  );
}
