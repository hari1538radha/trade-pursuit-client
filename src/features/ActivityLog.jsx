import { useEffect, useMemo, useState } from 'react';
import { Activity, LogIn, Eye, Flame, Clock } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { Reveal, Seg } from '../components/ui.jsx';
import { RoleTag } from '../pages/Access.jsx';
import { addDays, today, parseYmd } from '../lib/dates.js';

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LABEL = { '': 'Dashboard', dashboard: 'Dashboard', 'quick-log': 'Quick log', 'log-trade': 'Log trade (full)', propfirm: 'Propfirm', leaderboard: 'Leaderboard', traders: 'Traders', access: 'Admins' };
const nice = (k) => LABEL[k] || k.replace(/[-_]/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
/** Cell colour for a count, 0 → empty, max → strongest */
const heat = (v, max) => (v ? `color-mix(in srgb, var(--blue) ${Math.round(14 + (v / Math.max(1, max)) * 76)}%, var(--panel2))` : 'var(--panel2)');

/** Super admin: who opens the app, how often, and which features they use */
export default function ActivityLog() {
  const { api } = useApp();
  const [days, setDays] = useState(14);
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [who, setWho] = useState('');
  useEffect(() => { api.activity.summary(days).then(setD).catch((e) => setErr(e.message)); }, [days]); // eslint-disable-line react-hooks/exhaustive-deps

  const v = useMemo(() => {
    if (!d) return null;
    const dayList = Array.from({ length: days }, (_, i) => addDays(today(), -(days - 1 - i)));
    const users = d.users.map((u) => {
      const rows = d.rows.filter((r) => r.user === u.id);
      const byDay = new Map(rows.map((r) => [r.day, r]));
      const feats = {}; for (const r of rows) for (const [k, n] of Object.entries(r.features || {})) feats[k] = (feats[k] || 0) + n;
      const logins = rows.reduce((s, r) => s + r.visits + r.signIns, 0);
      return { ...u, byDay, feats, logins, signIns: rows.reduce((s, r) => s + r.signIns, 0), activeDays: rows.filter((r) => r.visits + r.signIns > 0).length };
    }).sort((a, b) => b.logins - a.logins);
    const featTotals = {}; for (const u of users) for (const [k, n] of Object.entries(u.feats)) featTotals[k] = (featTotals[k] || 0) + n;
    const features = Object.keys(featTotals).sort((a, b) => featTotals[b] - featTotals[a]).slice(0, 14);
    const maxDay = Math.max(1, ...users.flatMap((u) => [...u.byDay.values()].map((r) => r.visits + r.signIns)));
    const maxFeat = Math.max(1, ...users.flatMap((u) => features.map((k) => u.feats[k] || 0)));
    // weekday × hour, for everyone or one person
    const wh = Array.from({ length: 7 }, () => Array(24).fill(0));
    for (const r of d.rows) { if (who && r.user !== who) continue; const wd = (parseYmd(r.day).getDay() + 6) % 7; (r.hours || []).forEach((n, h) => { wh[wd][h] += n; }); }
    const maxWh = Math.max(1, ...wh.flat());
    const hourTotals = Array.from({ length: 24 }, (_, h) => wh.reduce((s, row) => s + row[h], 0));
    const busiest = hourTotals.indexOf(Math.max(...hourTotals));
    return { dayList, users, features, featTotals, maxDay, maxFeat, wh, maxWh, busiest, visits: d.rows.reduce((s, r) => s + r.visits, 0), signIns: d.rows.reduce((s, r) => s + r.signIns, 0) };
  }, [d, days, who]);

  if (err) return <Reveal className="card" style={{ marginTop: 16 }}><h3 style={{ marginTop: 0 }}>Activity</h3><p className="muted">{err}</p></Reveal>;
  if (!v) return <Reveal className="card" style={{ marginTop: 16 }}><p className="muted">Loading activity…</p></Reveal>;
  const hr = (h) => `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}`;

  return (
    <Reveal className="card act" style={{ marginTop: 16 }}>
      <div className="row between wrap" style={{ gap: 10 }}>
        <div>
          <h3 className="row" style={{ margin: 0, fontSize: 18, gap: 8 }}><Activity size={18} /> Who uses the app</h3>
          <div className="sub" style={{ fontSize: 13, marginTop: 4 }}>Logins = visits (app opened after 30+ minutes away) + password sign-ins, by each person's own day. Kept for 90 days.</div>
        </div>
        <Seg options={[{ value: 7, label: '7 days' }, { value: 14, label: '14 days' }, { value: 30, label: '30 days' }, { value: 90, label: '90 days' }]} value={days} onChange={setDays} />
      </div>

      <div className="act-tiles">
        {[[Eye, 'Active people', v.users.filter((u) => u.logins).length], [LogIn, 'Logins', v.visits + v.signIns, `${v.signIns} with a password`], [Flame, 'Most used', v.features[0] ? nice(v.features[0]) : '—', v.features[0] ? `${v.featTotals[v.features[0]]} times` : ''], [Clock, 'Busiest hour', v.wh.flat().some(Boolean) ? `${hr(v.busiest)}–${hr((v.busiest + 1) % 24)}` : '—', 'local time']].map(([I, l, val, sub]) => (
          <div key={l} className="act-tile"><span className="row" style={{ gap: 6 }}><I size={14} /> {l}</span><b>{val}</b>{sub && <small>{sub}</small>}</div>
        ))}
      </div>

      <h4 className="act-h">Logins per day</h4>
      <div className="act-scroll">
        <div className="hm" style={{ gridTemplateColumns: `minmax(150px,1.4fr) repeat(${v.dayList.length}, minmax(${days > 30 ? 8 : 22}px,1fr)) 64px` }}>
          <span />{v.dayList.map((dd) => <span key={dd} className="hm-col">{days <= 30 ? parseYmd(dd).getDate() : ''}</span>)}<span className="hm-col r">Total</span>
          {v.users.map((u) => [
            <span key={u.id + 'n'} className="hm-name"><b className="ell">{u.displayName}</b><RoleTag role={u.role} /></span>,
            ...v.dayList.map((dd) => { const r = u.byDay.get(dd); const n = r ? r.visits + r.signIns : 0; return <span key={u.id + dd} className="hm-cell" style={{ background: heat(n, v.maxDay) }} title={`${u.displayName} · ${dd}: ${r ? `${r.visits} visits, ${r.signIns} sign-ins` : 'not active'}`}>{days <= 14 && n ? n : ''}</span>; }),
            <span key={u.id + 't'} className="hm-tot"><b>{u.logins}</b><small>{u.activeDays}d</small></span>,
          ])}
        </div>
      </div>

      <h4 className="act-h">Features each person uses</h4>
      {v.features.length ? (
        <div className="act-scroll">
          <div className="hm" style={{ gridTemplateColumns: `minmax(150px,1.4fr) repeat(${v.features.length}, minmax(64px,1fr))` }}>
            <span />{v.features.map((k) => <span key={k} className="hm-col feat" title={nice(k)}>{nice(k)}</span>)}
            {v.users.map((u) => [
              <span key={u.id + 'n'} className="hm-name"><b className="ell">{u.displayName}</b></span>,
              ...v.features.map((k) => { const n = u.feats[k] || 0; return <span key={u.id + k} className="hm-cell" style={{ background: heat(n, v.maxFeat) }} title={`${u.displayName} · ${nice(k)}: ${n}`}>{n || ''}</span>; }),
            ])}
          </div>
        </div>
      ) : <p className="muted">No feature use recorded yet.</p>}

      <div className="row between wrap" style={{ gap: 10, marginTop: 22 }}>
        <h4 className="act-h" style={{ margin: 0 }}>When people use it</h4>
        <select className="select" style={{ width: 'auto', padding: '6px 12px' }} value={who} onChange={(e) => setWho(e.target.value)} aria-label="Person"><option value="">Everyone</option>{v.users.map((u) => <option key={u.id} value={u.id}>{u.displayName}</option>)}</select>
      </div>
      <div className="act-scroll" style={{ marginTop: 10 }}>
        <div className="hm" style={{ gridTemplateColumns: 'minmax(44px,60px) repeat(24, minmax(18px,1fr))' }}>
          <span />{Array.from({ length: 24 }, (_, h) => <span key={h} className="hm-col">{h % 3 === 0 ? hr(h) : ''}</span>)}
          {WD.map((w, i) => [<span key={w} className="hm-name"><b>{w}</b></span>, ...v.wh[i].map((n, h) => <span key={w + h} className="hm-cell sm" style={{ background: heat(n, v.maxWh) }} title={`${w} ${hr(h)}: ${n}`} />)])}
        </div>
      </div>
    </Reveal>
  );
}
