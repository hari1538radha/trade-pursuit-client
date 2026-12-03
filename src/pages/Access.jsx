import { useEffect, useMemo, useState } from 'react';
import { KeyRound, ShieldCheck, Crown, User as UserIcon, Search, ChevronDown, ChevronRight, Monitor, BookOpen, Trash2, Check, RotateCcw } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import ActivityLog from '../features/ActivityLog.jsx';
import { Reveal } from '../components/ui.jsx';
import { cls } from '../lib/format.js';
import { JOURNAL_PERMS, TERMINAL_GROUPS, LEVELS, ALL_PERMS } from '../lib/access.js';

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const levelOf = (perms) => LEVELS.find((l) => sameSet(l.perms, perms))?.key || 'custom';

export const RoleTag = ({ role }) => (role === 'superadmin'
  ? <span className="tag" style={{ color: 'var(--amber, #d97706)' }}><Crown size={12} /> Super admin</span>
  : role === 'admin'
    ? <span className="tag" style={{ color: 'var(--blue)' }}><ShieldCheck size={12} /> Admin</span>
    : <span className="tag"><UserIcon size={12} /> User</span>);

/** Super admin only: who is an admin and what each admin can open */
export default function Access() {
  const { api, notify, confirmAsk } = useApp();
  const [users, setUsers] = useState(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const [copies, setCopies] = useState(null);
  const load = () => api.admin.users().then((r) => setUsers(r.users)).catch((e) => setErr(e.message));
  const loadCopies = () => api.admin.reviewCopies().then(setCopies).catch(() => setCopies(null));
  useEffect(() => { load(); loadCopies(); }, []); // eslint-disable-line

  const rows = useMemo(() => (users || [])
    .filter((u) => !q || `${u.username} ${u.displayName}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => ({ superadmin: 0, admin: 1, user: 2 }[a.role] - { superadmin: 0, admin: 1, user: 2 }[b.role]) || a.displayName.localeCompare(b.displayName)), [users, q]);
  const admins = (users || []).filter((u) => u.role === 'admin');

  const save = async (u, body, msg) => {
    try { const r = await api.admin.setAccess(u.id, body); setUsers((xs) => xs.map((x) => (x.id === u.id ? { ...x, ...r } : x))); notify(msg); }
    catch (e) { notify(e.message); }
  };
  const cleanCopies = async () => {
    if (!(await confirmAsk(`Delete ${copies.purchases} purchases and ${copies.payouts} payouts copied from your Oct 2026 review out of ${copies.admins.join(', ')}'s accounts? Your own rows are not touched. This can't be undone.`, 'danger'))) return;
    try { const r = await api.admin.removeReviewCopies(); notify(`Removed ${r.purchases} purchases and ${r.payouts} payouts`); loadCopies(); }
    catch (e) { notify(e.message); }
  };

  return (
    <div className="page wide-page">
      <div className="page-head row between wrap" style={{ gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 600 }} className="row"><KeyRound size={22} /> Admins & access</h1>
          <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>You're the super admin. Choose who is an admin and exactly which journal pages and Terminal screens each one can open. Changes apply within 30 seconds; nobody needs to sign in again.</div>
        </div>
        <div className="row" style={{ background: 'var(--panel2)', borderRadius: 10, padding: '0 10px', width: 240 }}><Search size={14} className="muted" /><input className="input" style={{ background: 'none', padding: 8 }} placeholder="Search people" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', marginTop: 16 }}>
        {[['People', users?.length ?? '—'], ['Admins', admins.length], ['Full access', admins.filter((u) => !Array.isArray(u.perms) || sameSet(u.perms, ALL_PERMS)).length], ['Limited access', admins.filter((u) => Array.isArray(u.perms) && !sameSet(u.perms, ALL_PERMS)).length]].map(([l, v]) => (
          <Reveal key={l} className="card stat" style={{ padding: 16 }}><div className="label">{l}</div><div className="val" style={{ fontSize: 22, marginTop: 8 }}>{v}</div></Reveal>
        ))}
      </div>

      <ActivityLog />

      {copies && (copies.purchases > 0 || copies.payouts > 0) && (
        <Reveal className="card" style={{ marginTop: 16, borderColor: 'var(--red)', display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Your payout history is in other admins' accounts</h3>
            <div className="muted" style={{ fontSize: 13.5, marginTop: 4 }}>{copies.admins.join(', ')} imported your Oct 2026 review with the old shared button: {copies.purchases} purchases and {copies.payouts} payouts. The button is now yours only; remove the copies so they can track their own.</div>
          </div>
          <button className="btn sm" style={{ color: 'var(--red)' }} onClick={cleanCopies}><Trash2 size={14} /> Remove the copies</button>
        </Reveal>
      )}

      {err && <p className="neg">{err}</p>}
      {!users && !err && <p className="muted" style={{ marginTop: 16 }}>Loading…</p>}
      <div style={{ marginTop: 16, display: 'grid', gap: 10 }}>
        {rows.map((u) => <Person key={u.id} u={u} open={open === u.id} toggle={() => setOpen(open === u.id ? null : u.id)} save={save} />)}
      </div>
    </div>
  );
}

function Person({ u, open, toggle, save }) {
  const perms = Array.isArray(u.perms) ? u.perms : ALL_PERMS;
  const [draft, setDraft] = useState(perms);
  useEffect(() => { setDraft(Array.isArray(u.perms) ? u.perms : ALL_PERMS); }, [u.perms]); // eslint-disable-line
  const dirty = !sameSet(draft, perms);
  const lvl = levelOf(draft);
  const has = (k) => draft.includes(k);
  const flip = (k) => setDraft((d) => (d.includes(k) ? d.filter((x) => x !== k) : [...d, k]));
  const setMany = (keys, on) => setDraft((d) => (on ? [...new Set([...d, ...keys])] : d.filter((x) => !keys.includes(x))));
  const termKeys = TERMINAL_GROUPS.flatMap(([, xs]) => xs.map(([c]) => `terminal:${c}`));
  const nT = termKeys.filter(has).length, nJ = JOURNAL_PERMS.filter(([k]) => has(k)).length;
  const isAdmin = u.role === 'admin';
  return (
    <Reveal className={cls('card', 'access-card', open && 'open')} style={{ padding: 0, overflow: 'hidden' }}>
      <div className="row between wrap" style={{ padding: '14px 16px', gap: 10, cursor: isAdmin ? 'pointer' : 'default' }} onClick={() => isAdmin && toggle()}>
        <div className="row" style={{ gap: 10, minWidth: 0 }}>
          {isAdmin ? (open ? <ChevronDown size={16} /> : <ChevronRight size={16} />) : <span style={{ width: 16 }} />}
          <div className="avatar" style={{ width: 34, height: 34, borderRadius: 10, display: 'grid', placeItems: 'center', background: 'var(--blue-soft)', color: 'var(--blue)', fontWeight: 700, fontSize: 12.5 }}>{(u.displayName || u.username).slice(0, 2).toUpperCase()}</div>
          <div style={{ minWidth: 0 }}>
            <div className="row" style={{ gap: 8 }}><b>{u.displayName}</b><span className="muted small">@{u.username}</span><RoleTag role={u.role} /></div>
            <div className="muted small" style={{ marginTop: 2 }}>
              {u.role === 'superadmin' ? 'Everything, always' : isAdmin ? `${LEVELS.find((l) => l.key === levelOf(perms))?.label || 'Custom'} · ${termKeys.filter((k) => perms.includes(k)).length}/${termKeys.length} Terminal screens · ${JOURNAL_PERMS.filter(([k]) => perms.includes(k)).length}/${JOURNAL_PERMS.length} journal pages` : 'Dashboard, Journal, News, Strategy, Analytics and Propfirm (their own data)'}
              {u.fixedAdmin && u.role === 'admin' ? ' · admin through ADMIN_USERNAMES' : ''}
            </div>
          </div>
        </div>
        <div className="row" style={{ gap: 8 }} onClick={(e) => e.stopPropagation()}>
          {u.role === 'user' && <button className="btn sm primary" onClick={() => save(u, { role: 'admin', perms: LEVELS[3].perms, accessLevel: 'markets' }, `${u.displayName} is now an admin (Markets viewer). Open their card to change what they see.`)}><ShieldCheck size={14} /> Make admin</button>}
          {isAdmin && !u.fixedAdmin && <button className="btn sm" onClick={() => save(u, { role: 'user' }, `${u.displayName} is now a user`)}>Make user</button>}
        </div>
      </div>
      {open && isAdmin && (
        <div style={{ borderTop: '1px solid var(--line)', padding: 16 }}>
          <div className="row wrap" style={{ gap: 8, marginBottom: 14 }}>
            <span className="muted small" style={{ marginRight: 4 }}>Start from a level:</span>
            {LEVELS.map((l) => <button key={l.key} className={cls('btn sm', lvl === l.key && 'primary')} onClick={() => setDraft(l.perms)}>{lvl === l.key && <Check size={13} />} {l.label}</button>)}
            {lvl === 'custom' && <span className="tag blue">Custom</span>}
          </div>
          <div className="access-grid">
            <div>
              <div className="row between" style={{ marginBottom: 8 }}><b className="row" style={{ gap: 6 }}><BookOpen size={15} /> Journal pages <span className="muted small">{nJ}/{JOURNAL_PERMS.length}</span></b>
                <span className="row small" style={{ gap: 8 }}><a onClick={() => setMany(JOURNAL_PERMS.map(([k]) => k), true)}>All</a><a onClick={() => setMany(JOURNAL_PERMS.map(([k]) => k), false)}>None</a></span></div>
              <div className="muted small" style={{ marginBottom: 8 }}>Dashboard, Journal, News, Strategy, Analytics and Propfirm are always available (each person's own data).</div>
              {JOURNAL_PERMS.map(([k, l]) => <label key={k} className={cls('perm', has(k) && 'on')}><input type="checkbox" checked={has(k)} onChange={() => flip(k)} /> {l}{k === 'traders' && <span className="muted small"> · sees everyone's trades</span>}{['payouts', 'money', 'lifestyle'].includes(k) && <span className="muted small"> · their own data</span>}</label>)}
            </div>
            <div>
              <div className="row between" style={{ marginBottom: 8 }}><b className="row" style={{ gap: 6 }}><Monitor size={15} /> Terminal screens <span className="muted small">{nT}/{termKeys.length}</span></b>
                <span className="row small" style={{ gap: 8 }}><a onClick={() => setMany(termKeys, true)}>All</a><a onClick={() => setMany(termKeys, false)}>None</a></span></div>
              <div className="access-tgrid">
                {TERMINAL_GROUPS.map(([g, xs]) => (
                  <div key={g}>
                    <div className="row between"><span className="muted small" style={{ textTransform: 'uppercase', letterSpacing: '.08em', fontWeight: 600 }}>{g}</span><a className="small" onClick={() => { const ks = xs.map(([c]) => `terminal:${c}`); setMany(ks, !ks.every(has)); }}>{xs.every(([c]) => has(`terminal:${c}`)) ? 'None' : 'All'}</a></div>
                    {xs.map(([c, l]) => <label key={c} className={cls('perm', has(`terminal:${c}`) && 'on')}><input type="checkbox" checked={has(`terminal:${c}`)} onChange={() => flip(`terminal:${c}`)} /> <span className="mono" style={{ fontSize: 11, opacity: 0.6, width: 44, display: 'inline-block' }}>{c}</span>{l}</label>)}
                  </div>
                ))}
              </div>
              {nT === 0 && <div className="muted small" style={{ marginTop: 8 }}>No Terminal screens: the Terminal button is hidden for them.</div>}
            </div>
          </div>
          <div className="row" style={{ gap: 8, marginTop: 14, justifyContent: 'flex-end' }}>
            {dirty && <button className="btn sm ghost" onClick={() => setDraft(perms)}><RotateCcw size={13} /> Undo changes</button>}
            <button className="btn sm primary" disabled={!dirty} onClick={() => save(u, { perms: sameSet(draft, ALL_PERMS) ? null : draft, accessLevel: lvl === 'custom' ? null : lvl }, `Saved ${u.displayName}'s access`)}><Check size={14} /> Save access</button>
          </div>
        </div>
      )}
    </Reveal>
  );
}
