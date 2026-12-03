import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CalendarClock, Check, X, Clock, Plus, Pencil, Trash2, TrendingUp, Lock, Target, HandCoins } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { Reveal, Dialog, Field } from '../components/ui.jsx';
import { fundedStatus, inr } from '../lib/funded.js';
import { fmtUsd } from '../lib/personal.js';
import { addDays, dayMonth, today, parseYmd } from '../lib/dates.js';
import { cls } from '../lib/format.js';

const METHODS = ['Rise', 'Crypto', 'Bank', 'Wise', 'Other'];
const KIND = 'props/upcoming';
const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
const monthKey = (d) => d.slice(0, 7);
const monthName = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
const pct = (v, d = 0) => (v == null || !Number.isFinite(v) ? '—' : `${v >= 0 ? '' : '-'}${Math.abs(v).toFixed(d)}%`);

/** Load / change upcoming payouts. Received ones are added to the account (or to Payouts) before they're marked. */
export function useUpcoming() {
  const { api, notify, accounts, updateAccount, can } = useApp();
  const [items, setItems] = useState(null);
  const load = () => (can('payouts') ? api.personal.list(KIND).then((r) => setItems(r.items)).catch(() => setItems([])) : Promise.resolve(setItems([])));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (it) => {
    const body = { ...it }; delete body.id; delete body.createdAt; delete body.updatedAt;
    for (const k of ['expected', 'split', 'received']) if (body[k] !== undefined) body[k] = body[k] === '' || body[k] == null ? null : +body[k];
    if (body.expected == null) body.expected = 0;
    if (it.id) await api.personal.update(KIND, it.id, body); else await api.personal.create(KIND, { status: 'pending', firstDate: body.date, ...body });
    await load();
  };
  const remove = async (it) => { await api.personal.remove(KIND, it.id); await load(); };
  const received = async (it, amount, date) => {
    const a = it.accountId && accounts.find((x) => x.id === it.accountId);
    if (a) await updateAccount(a.id, { payouts: [...(a.payouts || []), { amount, date }] });
    else await api.personal.create('props/payouts', { date, firm: it.firm, gross: amount, fee: 0, net: amount, account: it.account || '', note: 'From upcoming payouts' });
    await api.personal.update(KIND, it.id, { status: 'received', received: amount, receivedAt: date });
    notify(`$${amount.toLocaleString('en-US')} moved to payouts`);
    await load();
  };
  const reschedule = async (it, date) => { await api.personal.update(KIND, it.id, { date, firstDate: it.firstDate || it.date }); notify(`Moved to ${dayMonth(date)}`); await load(); };
  const deny = async (it, reason) => { await api.personal.update(KIND, it.id, { status: 'denied', reason }); notify('Marked as denied'); await load(); };
  return { items, load, save, remove, received, reschedule, deny };
}

/** "Did it arrive?" answers for one due payout: Received (amount) / Not yet (new date) / Denied (reason) */
function DueActions({ it, up, compact }) {
  const { notify } = useApp();
  const [mode, setMode] = useState(null);
  const [v, setV] = useState('');
  const go = async (fn) => { try { await fn(); setMode(null); } catch (e) { notify(e.message); } };
  if (mode === 'yes') return (
    <form className="due-form" onSubmit={(e) => { e.preventDefault(); const n = +v; if (n > 0) go(() => up.received(it, n, today())); }}>
      <input className="input sm" autoFocus inputMode="decimal" placeholder={`Amount received ($) · expected ${it.expected}`} value={v} onChange={(e) => setV(e.target.value)} />
      <button className="btn sm primary"><Check size={14} /> Save</button><button type="button" className="btn sm ghost" onClick={() => setMode(null)}>Back</button>
    </form>
  );
  if (mode === 'later') return (
    <form className="due-form" onSubmit={(e) => { e.preventDefault(); if (v) go(() => up.reschedule(it, v)); }}>
      <input className="input sm" type="date" autoFocus value={v} min={today()} onChange={(e) => setV(e.target.value)} />
      <button className="btn sm primary">Move date</button><button type="button" className="btn sm ghost" onClick={() => setMode(null)}>Back</button>
    </form>
  );
  if (mode === 'no') return (
    <form className="due-form" onSubmit={(e) => { e.preventDefault(); go(() => up.deny(it, v.trim())); }}>
      <input className="input sm" autoFocus placeholder="Why was it denied? (optional)" value={v} maxLength={200} onChange={(e) => setV(e.target.value)} />
      <button className="btn sm red">Mark denied</button><button type="button" className="btn sm ghost" onClick={() => setMode(null)}>Back</button>
    </form>
  );
  return (
    <div className={cls('row', compact ? 'wrap' : '')} style={{ gap: 6 }}>
      <button className="btn sm primary" onClick={() => { setV(String(it.expected || '')); setMode('yes'); }}><Check size={14} /> Received</button>
      <button className="btn sm" onClick={() => { setV(addDays(today(), 3)); setMode('later'); }}><Clock size={14} /> Not yet</button>
      <button className="btn sm danger" onClick={() => { setV(''); setMode('no'); }}><X size={14} /> Denied</button>
    </div>
  );
}

/** Payouts page: what you're expecting, what's due now, and what happened to past ones */
export function UpcomingCard({ up, onChange }) {
  const { accounts, allTrades, usdInr } = useApp();
  const [edit, setEdit] = useState(null);
  const [showPast, setShowPast] = useState(false);
  const items = up.items || [];
  const now = today();
  const pending = items.filter((x) => x.status === 'pending').sort((a, b) => a.date.localeCompare(b.date));
  const past = items.filter((x) => x.status !== 'pending').sort((a, b) => (b.receivedAt || b.date).localeCompare(a.receivedAt || a.date));
  const due = pending.filter((x) => x.date <= now);
  const soon = pending.filter((x) => x.date > now);
  const total = pending.reduce((s, x) => s + (x.expected || 0), 0);
  const funded = accounts.filter((a) => a.kind === 'funded' && a.status === 'active');
  const blank = () => ({ date: addDays(now, 7), firm: '', expected: '', split: '', method: 'Rise', accountId: '', account: '', note: '' });
  const fromAccount = (a) => {
    const st = fundedStatus(a, allTrades);
    return { accountId: a.id, account: a.name, firm: a.firmName || '', date: st.windowOpens < now ? now : st.windowOpens, expected: Math.round(st.expected), split: st.split };
  };
  const wrap = (fn) => async (...a) => { await fn(...a); onChange?.(); };

  return (
    <Reveal className="card upc" style={{ marginTop: 16 }}>
      <div className="row between wrap" style={{ gap: 10 }}>
        <div>
          <h3 className="row" style={{ margin: 0, fontSize: 17 }}><CalendarClock size={18} /> Upcoming payouts</h3>
          <div className="sub" style={{ fontSize: 13, marginTop: 4 }}>Kept apart from received payouts. On the date, you confirm it arrived and it moves into Payouts.</div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {pending.length > 0 && <span className="upc-total"><b>{fmtUsd(total)}</b> expected · {inr(total, usdInr)}</span>}
          <button className="btn sm primary" onClick={() => setEdit(blank())}><Plus size={14} /> Upcoming payout</button>
        </div>
      </div>

      {funded.length > 0 && (
        <div className="upc-suggest">
          <span className="dim">From your funded accounts:</span>
          {funded.map((a) => { const s = fromAccount(a); return (
            <button key={a.id} className="chip" onClick={() => setEdit({ ...blank(), ...s })} title="Uses the account's payout cycle and split">
              {a.name} · {fmtUsd(s.expected)} on {dayMonth(s.date)}
            </button>
          ); })}
        </div>
      )}

      {due.length > 0 && (
        <div className="upc-due">
          {due.map((x) => (
            <div key={x.id} className="upc-row due">
              <div className="grow min0">
                <b>{fmtUsd(x.expected)} from {x.firm}</b>
                <div className="dim" style={{ fontSize: 13 }}>Expected {dayMonth(x.date)}{x.account ? ` · ${x.account}` : ''}{x.method ? ` · ${x.method}` : ''} · did it arrive?</div>
              </div>
              <DueActions it={x} up={{ ...up, received: wrap(up.received), reschedule: wrap(up.reschedule), deny: wrap(up.deny) }} />
            </div>
          ))}
        </div>
      )}

      {soon.length > 0 ? (
        <div className="upc-list">
          {soon.map((x) => (
            <button key={x.id} className="upc-row" onClick={() => setEdit(x)}>
              <span className="upc-date"><b>{dayMonth(x.date)}</b><small>in {daysBetween(now, x.date)}d</small></span>
              <span className="grow min0"><b>{x.firm}</b><span className="dim ell" style={{ fontSize: 13 }}>{[x.account, x.method, x.split ? `${x.split}% split` : '', x.firstDate && x.firstDate !== x.date ? `moved from ${dayMonth(x.firstDate)}` : ''].filter(Boolean).join(' · ')}</span></span>
              <span className="mono" style={{ textAlign: 'right' }}><b>{fmtUsd(x.expected)}</b><small className="dim" style={{ display: 'block' }}>{inr(x.expected, usdInr)}</small></span>
              <Pencil size={13} className="muted" />
            </button>
          ))}
        </div>
      ) : !due.length && <p className="muted" style={{ margin: '14px 0 0' }}>Nothing expected yet. Add the payout you're about to request so you can track it until it lands.</p>}

      {past.length > 0 && (
        <>
          <button className="row muted" style={{ gap: 6, marginTop: 12, fontSize: 13 }} onClick={() => setShowPast((v) => !v)}>{showPast ? 'Hide' : 'Show'} past ({past.length})</button>
          {showPast && (
            <table className="tbl tr-tbl" style={{ marginTop: 8 }}>
              <thead><tr><th>Expected</th><th>Firm</th><th className="r">Expected</th><th className="r">Received</th><th>Result</th><th /></tr></thead>
              <tbody>{past.map((x) => (
                <tr key={x.id}>
                  <td className="mono">{x.firstDate || x.date}</td><td><b>{x.firm}</b></td><td className="r mono">{fmtUsd(x.expected)}</td>
                  <td className="r mono">{x.status === 'received' ? fmtUsd(x.received) : '—'}</td>
                  <td>{x.status === 'received' ? <span className="tag" style={{ color: 'var(--green)' }}>Received {x.receivedAt ? dayMonth(x.receivedAt) : ''}{x.firstDate && x.receivedAt ? ` · ${Math.max(0, daysBetween(x.firstDate, x.receivedAt))}d after expected` : ''}</span> : <span className="tag" style={{ color: 'var(--red)' }}>Denied{x.reason ? `: ${x.reason}` : ''}</span>}</td>
                  <td><button className="icon-btn" aria-label="Delete" onClick={() => wrap(up.remove)(x)}><Trash2 size={13} /></button></td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </>
      )}

      {edit && <UpcomingDialog item={edit} funded={funded} fromAccount={fromAccount} onClose={() => setEdit(null)} onSave={async (it) => { await up.save(it); setEdit(null); onChange?.(); }} onDelete={edit.id ? async () => { await up.remove(edit); setEdit(null); } : null} />}
    </Reveal>
  );
}

function UpcomingDialog({ item, funded, fromAccount, onClose, onSave, onDelete }) {
  const [f, setF] = useState(item);
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const ok = f.firm.trim() && +f.expected > 0 && f.date;
  return (
    <Dialog open onClose={onClose}>
      <div className="row between"><h2 style={{ margin: 0, fontSize: 21 }}>{f.id ? 'Edit' : 'Add'} upcoming payout</h2><button className="close-x sm" onClick={onClose} aria-label="Close"><X size={16} /></button></div>
      <div className="fgrid" style={{ marginTop: 14 }}>
        <Field label="Funded account">
          <select className="select" value={f.accountId || ''} onChange={(e) => { const a = funded.find((x) => x.id === e.target.value); setF(a ? { ...f, ...fromAccount(a) } : { ...f, accountId: '', account: '' }); }}>
            <option value="">Not linked</option>{funded.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
        <Field label="Firm"><input className="input" value={f.firm} onChange={set('firm')} placeholder="Funding Pips" /></Field>
        <Field label="Expected amount ($)" hint="What you expect to receive, after the split"><input className="input" inputMode="decimal" value={f.expected} onChange={set('expected')} /></Field>
        <Field label="Expected date"><input className="input" type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Profit split (%)"><input className="input" inputMode="decimal" placeholder="80" value={f.split ?? ''} onChange={set('split')} /></Field>
        <Field label="Paid by"><div className="row wrap" style={{ gap: 6 }}>{METHODS.map((m) => <button key={m} className={cls('chip', f.method === m && 'on')} onClick={() => setF({ ...f, method: m })}>{m}</button>)}</div></Field>
      </div>
      <div style={{ marginTop: 14 }}><Field label="Note"><input className="input" value={f.note || ''} onChange={set('note')} /></Field></div>
      <div className="row" style={{ marginTop: 18, gap: 8 }}>
        {onDelete && <button className="btn danger" onClick={onDelete}><Trash2 size={14} /> Delete</button>}
        <span className="grow" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ok} onClick={() => onSave(f)}>Save</button>
      </div>
    </Dialog>
  );
}

/** Anywhere in the app: payouts whose date has come ask once per visit whether they arrived */
export function DuePayouts() {
  const { can, isAdmin } = useApp();
  if (!isAdmin || !can('payouts')) return null;
  return <DueInner />;
}
function DueInner() {
  const onPayouts = useLocation().pathname.startsWith('/payouts'); // the page has its own list
  const up = useUpcoming();
  const [hidden, setHidden] = useState(() => sessionStorage.getItem('tp.due.hide') === '1');
  const due = (up.items || []).filter((x) => x.status === 'pending' && x.date <= today());
  if (hidden || onPayouts || !due.length) return null;
  const x = due[0];
  return (
    <div className="due-pop" role="dialog" aria-label="Payout due">
      <div className="row between"><b className="row" style={{ gap: 6 }}><HandCoins size={16} /> Payout due</b><button className="icon-btn" aria-label="Ask later" onClick={() => { sessionStorage.setItem('tp.due.hide', '1'); setHidden(true); }}><X size={15} /></button></div>
      <p style={{ margin: '6px 0 10px', fontSize: 14 }}>Did <b>{fmtUsd(x.expected)}</b> from <b>{x.firm}</b> arrive? It was expected on {dayMonth(x.date)}.{due.length > 1 ? ` (${due.length - 1} more due)` : ''}</p>
      <DueActions it={x} up={up} compact />
    </div>
  );
}

/**
 * Payout insights: month by month net after account purchases and ROI, ROI per funded account,
 * firm payout record, money still locked in accounts, expected vs received, next 30 days.
 */
export function PayoutInsights({ buys, pays, upcoming }) {
  const { accounts, allTrades, usdInr } = useApp();
  const now = today();
  const d = useMemo(() => {
    // Month by month
    const months = [...new Set([...buys, ...pays].map((x) => monthKey(x.date)))].sort();
    let cs = 0, cr = 0;
    const monthly = months.map((m) => {
      const spent = buys.filter((b) => monthKey(b.date) === m).reduce((s, b) => s + (b.fee || 0), 0);
      const got = pays.filter((p) => monthKey(p.date) === m).reduce((s, p) => s + (p.net || 0), 0);
      cs += spent; cr += got;
      return { m, spent, got, net: got - spent, roi: spent ? ((got - spent) / spent) * 100 : null, cum: cr - cs, cumRoi: cs ? ((cr - cs) / cs) * 100 : null };
    });
    const breakEven = monthly.find((x) => x.cum >= 0 && x.got > 0);

    // ROI per funded account (cost = the whole chain: Phase 1 → Phase 2 → Funded)
    const chainCost = (a) => { let c = 0, x = a, guard = 0; while (x && guard++ < 10) { c += x.paid || 0; x = x.prevAccount && accounts.find((y) => y.id === x.prevAccount); } return c; };
    const perAccount = accounts.filter((a) => a.kind === 'funded').map((a) => {
      const cost = chainCost(a);
      const pays2 = [...(a.payouts || [])].sort((x, y) => x.date.localeCompare(y.date));
      const got = pays2.reduce((s, p) => s + p.amount, 0);
      const start = a.purchasedAt || (a.createdAt || '').slice(0, 10) || now;
      const months2 = Math.max(1, daysBetween(start, a.failedAt || now) / 30.4);
      const roi = cost ? ((got - cost) / cost) * 100 : null;
      return { a, cost, got, net: got - cost, roi, perMonth: roi == null ? null : roi / months2, months: months2, toFirst: pays2[0] && daysBetween(start, pays2[0].date) >= 0 ? daysBetween(start, pays2[0].date) : null, live: a.status === 'active' };
    }).sort((x, y) => y.net - x.net);

    // Firms: payout success (upcoming outcomes), days to first payout, cost per funded account, $ back per $1
    const firms = new Map();
    const F = (n) => { if (!firms.has(n)) firms.set(n, { firm: n, spent: 0, got: 0, funded: 0, ok: 0, denied: 0, toFirst: [] }); return firms.get(n); };
    for (const b of buys) F(b.firm).spent += b.fee || 0;
    for (const p of pays) F(p.firm).got += p.net || 0;
    for (const a of accounts.filter((x) => x.kind === 'funded')) { const f = F(a.firmName || 'Other'); f.funded++; const r = perAccount.find((x) => x.a.id === a.id); if (r?.toFirst != null) f.toFirst.push(r.toFirst); }
    for (const u of upcoming) { if (u.status === 'received') F(u.firm).ok++; if (u.status === 'denied') F(u.firm).denied++; }
    const firmRows = [...firms.values()].filter((f) => f.spent || f.got).map((f) => ({
      ...f, perDollar: f.spent ? f.got / f.spent : null, success: f.ok + f.denied ? (f.ok / (f.ok + f.denied)) * 100 : null,
      costPerFunded: f.funded && f.spent ? f.spent / f.funded : null, avgToFirst: f.toFirst.length ? f.toFirst.reduce((s, v) => s + v, 0) / f.toFirst.length : null,
    })).sort((x, y) => (y.perDollar ?? -1) - (x.perDollar ?? -1));

    // Locked: fees in active accounts not yet paid back
    const locked = accounts.filter((a) => a.status === 'active').reduce((s, a) => {
      if (a.kind === 'funded') { const r = perAccount.find((x) => x.a.id === a.id); return s + Math.max(0, (r?.cost || 0) - (r?.got || 0)); }
      return s + (a.paid || 0);
    }, 0);

    // Expected vs received
    const done = upcoming.filter((u) => u.status === 'received' && u.expected > 0);
    const accuracy = done.length ? (done.reduce((s, u) => s + (u.received || 0), 0) / done.reduce((s, u) => s + u.expected, 0)) * 100 : null;
    const lateDays = done.filter((u) => u.receivedAt && (u.firstDate || u.date)).map((u) => daysBetween(u.firstDate || u.date, u.receivedAt));
    const decided = upcoming.filter((u) => u.status !== 'pending');
    const success = decided.length ? (decided.filter((u) => u.status === 'received').length / decided.length) * 100 : null;

    // Next 30 days: pending upcoming + funded accounts without a pending one
    const in30 = addDays(now, 30);
    const pend = upcoming.filter((u) => u.status === 'pending' && u.date <= in30);
    const linked = new Set(pend.map((u) => u.accountId).filter(Boolean));
    const extra = accounts.filter((a) => a.kind === 'funded' && a.status === 'active' && !linked.has(a.id)).map((a) => fundedStatus(a, allTrades)).filter((s) => s.state !== 'breached' && s.windowOpens <= in30).reduce((s, x) => s + x.expected, 0);
    const last3 = monthly.slice(-3);
    const avgIn = last3.length ? last3.reduce((s, x) => s + x.got, 0) / last3.length : 0;
    const avgOut = last3.length ? last3.reduce((s, x) => s + x.spent, 0) / last3.length : 0;
    return { monthly, breakEven, perAccount, firmRows, locked, accuracy, lateDays, success, next30: pend.reduce((s, u) => s + u.expected, 0) + extra, pendCount: pend.length, avgIn, avgOut };
  }, [buys, pays, upcoming, accounts, allTrades, now]);

  const thisMonth = d.monthly.find((x) => x.m === monthKey(now)) || { spent: 0, got: 0, net: 0, roi: null };
  const tiles = [
    ['Net this month', fmtUsd(thisMonth.net, true), `${inr(thisMonth.net, usdInr, { sign: true })} · after ${fmtUsd(thisMonth.spent)} on accounts`, thisMonth.net >= 0 ? 'var(--green)' : 'var(--red)', TrendingUp],
    ['ROI this month', pct(thisMonth.roi), thisMonth.spent ? 'payouts vs accounts bought' : 'no accounts bought this month', null, Target],
    ['Next 30 days', fmtUsd(d.next30), `${d.pendCount} upcoming + funded accounts on track · ${inr(d.next30, usdInr)}`, 'var(--green)', CalendarClock],
    ['Still locked in accounts', fmtUsd(d.locked), 'fees not yet paid back by active accounts', null, Lock],
    ['Payout success', pct(d.success), d.success == null ? 'confirm or deny upcoming payouts to see this' : 'received ÷ (received + denied)', null, Check],
    ['Expected vs received', pct(d.accuracy), d.lateDays.length ? `arrives ${(d.lateDays.reduce((s, v) => s + v, 0) / d.lateDays.length).toFixed(1)} days after expected on average` : 'from confirmed upcoming payouts', null, HandCoins],
  ];
  const outlook = d.avgIn - d.avgOut;

  return (
    <>
      <div className="grid pi-tiles" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', marginTop: 16 }}>
        {tiles.map(([l, v, sub, c, I]) => (
          <Reveal key={l} className="card stat" style={{ padding: 16 }}><div className="label row" style={{ gap: 6 }}><I size={14} /> {l}</div><div className="val" style={{ fontSize: 24, marginTop: 10, color: c || undefined }}>{v}</div><div className="foot" style={{ fontSize: 12.5 }}>{sub}</div></Reveal>
        ))}
      </div>

      <Reveal className="card" style={{ marginTop: 16, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 18px 6px' }}>
          <h3 style={{ margin: 0, fontSize: 17 }}>Monthly net profit and ROI</h3>
          <div className="sub" style={{ fontSize: 13, marginTop: 4 }}>
            Net = payouts received − accounts bought that month (fee refunds paid with a payout count as income). ROI = net ÷ spent.
            {d.breakEven ? ` You first broke even in ${monthName(d.breakEven.m)}.` : ' Not past break-even yet.'}
            {` At the last 3 months' pace (${fmtUsd(d.avgIn)} in, ${fmtUsd(d.avgOut)} out) next month nets about ${fmtUsd(outlook, true)}.`}
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="tbl tr-tbl">
            <thead><tr><th>Month</th><th className="r">Spent</th><th className="r">Received</th><th className="r">Net</th><th className="r">Net ₹</th><th className="r">ROI</th><th className="r">Running net</th><th className="r">Running ROI</th></tr></thead>
            <tbody>{[...d.monthly].reverse().slice(0, 12).map((x) => (
              <tr key={x.m} className={cls(d.breakEven?.m === x.m && 'be-row')}>
                <td><b>{monthName(x.m)}</b>{d.breakEven?.m === x.m && <span className="tag green" style={{ marginLeft: 6 }}>break-even</span>}</td>
                <td className="r mono">{fmtUsd(x.spent)}</td><td className="r mono">{fmtUsd(x.got)}</td>
                <td className={cls('r mono', x.net > 0 ? 'pos' : x.net < 0 ? 'neg' : '')}>{fmtUsd(x.net, true)}</td>
                <td className="r mono dim">{inr(x.net, usdInr, { sign: true })}</td>
                <td className={cls('r mono', x.roi > 0 ? 'pos' : x.roi < 0 ? 'neg' : '')}>{pct(x.roi)}</td>
                <td className={cls('r mono', x.cum >= 0 ? 'pos' : 'neg')}>{fmtUsd(x.cum, true)}</td>
                <td className="r mono">{pct(x.cumRoi)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Reveal>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,460px),1fr))', marginTop: 16 }}>
        <Reveal className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 18px 6px' }}><h3 style={{ margin: 0, fontSize: 17 }}>ROI per funded account</h3><div className="sub" style={{ fontSize: 13, marginTop: 4 }}>Cost = every phase it took to get funded. Per month = ROI ÷ months since funded.</div></div>
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl tr-tbl">
              <thead><tr><th>Account</th><th className="r">Cost</th><th className="r">Paid out</th><th className="r">ROI</th><th className="r">Per month</th><th className="r">1st payout</th></tr></thead>
              <tbody>{d.perAccount.length ? d.perAccount.map((x) => (
                <tr key={x.a.id}><td><b>{x.a.name}</b><span className="dim" style={{ display: 'block', fontSize: 12 }}>{x.a.firmName} · {x.live ? 'active' : x.a.status}</span></td>
                  <td className="r mono">{fmtUsd(x.cost)}</td><td className="r mono">{fmtUsd(x.got)}</td>
                  <td className={cls('r mono', x.roi > 0 ? 'pos' : x.roi < 0 ? 'neg' : '')}>{x.cost ? pct(x.roi) : 'free'}</td>
                  <td className="r mono">{x.perMonth == null ? '—' : pct(x.perMonth, 1)}</td>
                  <td className="r mono">{x.toFirst == null ? '—' : `${x.toFirst}d`}</td></tr>
              )) : <tr><td colSpan={6} className="muted">No funded accounts on the Propfirm page yet.</td></tr>}</tbody>
            </table>
          </div>
        </Reveal>
        <Reveal className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 18px 6px' }}><h3 style={{ margin: 0, fontSize: 17 }}>Which firm pays you best</h3><div className="sub" style={{ fontSize: 13, marginTop: 4 }}>Sorted by $ back per $1 spent.</div></div>
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl tr-tbl">
              <thead><tr><th>Firm</th><th className="r">$ back per $1</th><th className="r">Cost per funded</th><th className="r">Days to 1st payout</th><th className="r">Payout success</th></tr></thead>
              <tbody>{d.firmRows.map((f, i) => (
                <tr key={f.firm}><td><b>{f.firm}</b>{i === 0 && f.perDollar > 0 && <span className="tag green" style={{ marginLeft: 6 }}>best</span>}</td>
                  <td className={cls('r mono', f.perDollar >= 1 ? 'pos' : '')}>{f.perDollar == null ? '—' : `$${f.perDollar.toFixed(2)}`}</td>
                  <td className="r mono">{f.costPerFunded == null ? '—' : fmtUsd(f.costPerFunded)}</td>
                  <td className="r mono">{f.avgToFirst == null ? '—' : `${Math.round(f.avgToFirst)}d`}</td>
                  <td className="r mono">{f.success == null ? '—' : `${f.success.toFixed(0)}% (${f.ok}/${f.ok + f.denied})`}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </Reveal>
      </div>
    </>
  );
}

