import { useMemo, useRef, useState } from 'react';
import {
  Wallet, Plus, ChevronLeft, ChevronRight, Check, Landmark, Search, Download, CreditCard, X, ArrowDownLeft, ArrowUpRight,
  Utensils, ShoppingBasket, Fuel, House, Receipt, ShoppingBag, HeartPulse, Plane, Users, Clapperboard, GraduationCap, CircleDot,
  Briefcase, TrendingUp, Laptop, Store, Percent, Gift, Banknote, SlidersHorizontal, FileText, FileSpreadsheet, Inbox,
} from 'lucide-react';
import { ResponsiveContainer, Bar, ComposedChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { Seg, Dialog } from '../components/ui.jsx';
import { emiStatus, fmtInr, ymOf, ymdOf, addMonths, monthLabel, isCredit } from '../lib/personal.js';
import Holdings from '../features/Holdings.jsx';
import { cls } from '../lib/format.js';

// ---------------------------------------------------------------- category look
const ICONS = {
  Food: Utensils, Groceries: ShoppingBasket, Petrol: Fuel, 'Card bill': CreditCard, Rent: House, Bills: Receipt, Shopping: ShoppingBag,
  Health: HeartPulse, Travel: Plane, Family: Users, Entertainment: Clapperboard, Education: GraduationCap,
  Salary: Briefcase, 'Trading payout': TrendingUp, Freelance: Laptop, Business: Store, Interest: Percent, Gift,
  EMIs: Landmark, 'Prop-firm evals': Banknote,
};
const COLORS = {
  Food: '#f97316', Groceries: '#84cc16', Petrol: '#0ea5e9', 'Card bill': '#4f8cff', Rent: '#8b5cf6', Bills: '#14b8a6', Shopping: '#ec4899',
  Health: '#f0616d', Travel: '#22d3ee', Family: '#e879f9', Entertainment: '#eab308', Education: '#64748b', Other: '#94a3b8',
  EMIs: '#f5a524', 'Prop-firm evals': '#a78bfa',
};
const SPARE = ['#4f8cff', '#14b8a6', '#ec4899', '#f97316', '#a78bfa', '#84cc16', '#22d3ee', '#eab308'];
const INCOME_COLOR = '#2fbf8f';
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
export const catIcon = (k) => ICONS[k] || CircleDot;
export const catColor = (k, kind) => (kind === 'income' ? INCOME_COLOR : COLORS[k] || SPARE[hash(k || '') % SPARE.length]);
export const tint = (c) => ({ color: c, background: `color-mix(in srgb, ${c} 15%, transparent)` });

const AX = { tickLine: false, axisLine: false, tick: { fontSize: 11, fill: 'var(--text2)' } };
const TT = { contentStyle: { background: 'var(--panel)', border: '1px solid var(--line2)', borderRadius: 10, fontSize: 12.5 }, formatter: (v, n) => [fmtInr(v), n] };
const kInr = (v) => (Math.abs(v) >= 1e5 ? `₹${(v / 1e5).toFixed(1)}L` : Math.abs(v) >= 1e3 ? `₹${(v / 1e3).toFixed(0)}k` : `₹${Math.round(v)}`);
const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd']; const v = n % 100; return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`; };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const dayLabel = (d) => {
  if (d === ymdOf()) return 'Today';
  if (d === ymdOf(new Date(Date.now() - 864e5))) return 'Yesterday';
  return new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
};

/**
 * Money on phones and tablets: one hero card for the month, tabs for the rest,
 * entries as a tappable list grouped by day, big tap targets throughout.
 * Same data and dialogs as the desktop page (Money.jsx owns them).
 */
export default function MoneyMobile({ m, trend, emis, ym, setYm, budget, usdInr, onCredit, onAdd, onEdit, onAddEmi, onEditEmi, togglePaid, onDownload, saveSetting }) {
  const [tab, setTab] = useState('overview');
  const [kind, setKind] = useState('all');
  const [cat, setCat] = useState(null);
  const [q, setQ] = useState('');
  const [dl, setDl] = useState(false);
  const anchor = useRef(null);
  const touch = useRef(null);

  const now = ymOf();
  const isNow = ym >= now;
  const monthName = new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const shortMonth = new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long' });

  // Swipe the hero card sideways to change month
  const onTouchStart = (e) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; };
  const onTouchEnd = (e) => {
    const s = touch.current; touch.current = null;
    if (!s) return;
    const t = e.changedTouches[0]; const dx = t.clientX - s.x; const dy = t.clientY - s.y;
    if (Math.abs(dx) < 60 || Math.abs(dy) > 40) return;
    if (dx > 0) setYm(addMonths(ym, -1)); else if (!isNow) setYm(addMonths(ym, 1));
  };

  // Switch tab; if the tabs have scrolled off the top, bring them back into view
  const goTab = (t) => {
    setTab(t);
    const el = anchor.current; if (!el) return;
    const head = document.querySelector('.topnav')?.getBoundingClientRect().bottom || 56;
    const top = el.getBoundingClientRect().top;
    if (top < head) window.scrollTo({ top: window.scrollY + top - head, behavior: 'smooth' });
  };
  const showEntries = (k, c = null) => { setKind(k); setCat(c); setQ(''); goTab('entries'); };

  const nExp = m.entries.filter((e) => e.kind === 'expense').length;
  const nInc = m.entries.length - nExp;
  const emiPaid = m.emiDue.filter((e) => (e.paid || []).includes(ym));
  const dueNow = m.emiDue.filter((e) => !(e.paid || []).includes(ym));
  const over = budget && m.outgo > budget;
  const daysLeft = isNow ? new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() - new Date().getDate() + 1 : 0;
  const logged = m.income > 0 || m.outgo > 0;

  const list = useMemo(() => m.entries
    .filter((e) => (kind === 'all' || e.kind === kind) && (!cat || e.category === cat) && (!q || `${e.category} ${e.note} ${e.method}`.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt || '').localeCompare(String(a.createdAt || ''))), [m, kind, cat, q]);
  const groups = useMemo(() => {
    const g = [];
    for (const e of list) { const last = g.at(-1); if (last && last.date === e.date) last.items.push(e); else g.push({ date: e.date, items: [e] }); }
    return g;
  }, [list]);
  const listOut = list.filter((e) => e.kind === 'expense').reduce((s, e) => s + e.amount, 0);
  const listIn = list.filter((e) => e.kind === 'income').reduce((s, e) => s + e.amount, 0);
  const maxCat = m.byCategory[0]?.v || 1;

  return (
    <div className="page mm">
      <div className="mm-head">
        <h1><Wallet size={21} /> Money</h1>
        <button className="icon-btn mm-ibtn" onClick={() => setDl(true)} aria-label="Download entries"><Download size={19} /></button>
      </div>

      {/* ---------------------------------------------------------- month at a glance */}
      <section className="mm-hero" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="mm-month">
          <button className="mm-mbtn" onClick={() => setYm(addMonths(ym, -1))} aria-label="Previous month"><ChevronLeft size={22} /></button>
          <button className="mm-mname" onClick={() => !isNow && setYm(now)} aria-label={isNow ? monthName : `${monthName}, go back to this month`}>
            {monthName}<i>{isNow ? 'This month' : 'Tap for this month'}</i>
          </button>
          <button className="mm-mbtn" onClick={() => setYm(addMonths(ym, 1))} disabled={isNow} aria-label="Next month"><ChevronRight size={22} /></button>
        </div>
        <div className="mm-hero-l">{!logged ? 'Nothing logged yet' : m.saved >= 0 ? 'Saved' : 'Overspent'}</div>
        <div className="mm-hero-v">{fmtInr(Math.abs(m.saved))}</div>
        <div className="mm-hero-s">
          {m.savingsRate == null ? 'Add income to see how much you keep' : m.savingsRate >= 0 ? `${Math.round(m.savingsRate)}% of income kept` : `${Math.round(-m.savingsRate)}% more than came in`}
        </div>
        <div className="mm-io">
          <button onClick={() => showEntries('income')}><span><ArrowDownLeft size={14} /> In</span><b>{fmtInr(m.income)}</b></button>
          <button onClick={() => goTab('overview')}><span><ArrowUpRight size={14} /> Out</span><b>{fmtInr(m.outgo)}</b></button>
        </div>
        {budget ? (
          <div className="mm-budget">
            <div className="mm-bbar"><i className={cls(over && 'over')} style={{ width: `${Math.min(100, (m.outgo / budget) * 100)}%` }} /></div>
            <div className="row between">
              <span>{Math.round((m.outgo / budget) * 100)}% of {fmtInr(budget)} budget</span>
              <b>{over ? `${fmtInr(m.outgo - budget)} over` : `${fmtInr(budget - m.outgo)} left`}</b>
            </div>
            {isNow && !over && daysLeft > 0 && <div className="mm-perday">About {fmtInr((budget - m.outgo) / daysLeft)} a day for the next {plural(daysLeft, 'day')}</div>}
          </div>
        ) : null}
        <div className="mm-actions">
          <button className="mm-add main" onClick={() => onAdd('expense')}><Plus size={18} /> Expense</button>
          <button className="mm-add" onClick={() => onAdd('income')}><Plus size={18} /> Income</button>
        </div>
      </section>

      {/* ---------------------------------------------------------- tabs */}
      <div ref={anchor} className="mm-anchor" />
      <div className="mm-tabs">
        <Seg value={tab} onChange={goTab} options={[
          { value: 'overview', label: 'Overview' },
          { value: 'entries', label: 'Entries' },
          { value: 'emis', label: dueNow.length ? `EMIs · ${dueNow.length}` : 'EMIs' },
          { value: 'invest', label: 'Invest' },
        ]} />
      </div>

      {tab === 'overview' && (
        <>
          {dueNow.length > 0 && (
            <section className="mm-card">
              <div className="mm-h"><span>Due in {shortMonth}</span><button className="mm-link" onClick={() => goTab('emis')}>All EMIs</button></div>
              {dueNow.map((e) => (
                <div key={e.id} className="mm-due">
                  <span className="mm-ico" style={tint(COLORS.EMIs)}><Landmark size={18} /></span>
                  <div className="grow min0"><b className="mm-ell">{e.name}</b><div className="mm-sub">{fmtInr(e.amount)} · due on the {ordinal(e.dueDay)}</div></div>
                  <button className="btn sm mm-tap" onClick={() => togglePaid(e)} aria-label={`Mark ${e.name} as paid`}><Check size={14} /> Mark paid</button>
                </div>
              ))}
            </section>
          )}

          <div className="mm-tiles">
            <button className="mm-tile" onClick={() => showEntries('expense')}>
              <span className="lbl">Spent</span><b>{fmtInr(m.expenses)}</b>
              <span className="ft">{plural(nExp, 'entry', 'entries')}</span>
            </button>
            <button className="mm-tile" onClick={() => goTab('emis')}>
              <span className="lbl">EMIs</span><b>{fmtInr(m.emiTotal)}</b>
              <span className="ft">{m.emiDue.length ? `${emiPaid.length} of ${m.emiDue.length} paid` : 'None due'}</span>
            </button>
            <div className="mm-tile">
              <span className="lbl">Evals</span><b>{fmtInr(m.evalInr)}</b>
              <span className="ft">{plural(m.evalCount, 'account')}</span>
            </div>
          </div>
          {onCredit > 0 && <div className="mm-hint"><CreditCard size={14} /> {fmtInr(onCredit)} of this month's spending went on credit cards.</div>}

          <section className="mm-card">
            <div className="mm-h"><span>Where it went</span><span className="mm-sub mono">{fmtInr(m.outgo)}</span></div>
            {m.byCategory.length ? (
              <>
                <div className="mm-stack" aria-hidden>{m.byCategory.map((c) => <i key={c.k} style={{ flexGrow: c.v, background: catColor(c.k) }} />)}</div>
                {m.byCategory.map((c) => {
                  const I = catIcon(c.k); const col = catColor(c.k);
                  const go = c.k === 'EMIs' ? () => goTab('emis') : c.k === 'Prop-firm evals' ? null : () => showEntries('expense', c.k);
                  const Tag = go ? 'button' : 'div';
                  return (
                    <Tag key={c.k} className="mm-cat" onClick={go || undefined}>
                      <span className="mm-ico sm" style={tint(col)}><I size={16} /></span>
                      <span className="grow min0">
                        <span className="row between" style={{ gap: 8 }}><b className="mm-ell">{c.k}</b><b className="mono">{fmtInr(c.v)}</b></span>
                        <span className="mm-meter"><i style={{ width: `${(c.v / maxCat) * 100}%`, background: col }} /></span>
                      </span>
                      <span className="mm-pct">{m.outgo ? `${Math.round((c.v / m.outgo) * 100)}%` : ''}</span>
                    </Tag>
                  );
                })}
              </>
            ) : <div className="mm-empty"><Inbox size={26} />Nothing spent in {shortMonth} yet.</div>}
          </section>

          <section className="mm-card">
            <div className="mm-h"><span>Last 6 months</span></div>
            <div style={{ height: 220, marginLeft: -6 }}>
              <ResponsiveContainer>
                <ComposedChart data={trend} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="var(--line)" />
                  <XAxis dataKey="m" {...AX} interval={0} />
                  <YAxis {...AX} width={44} tickFormatter={kInr} />
                  <Tooltip {...TT} />
                  <Legend wrapperStyle={{ fontSize: 11.5 }} iconType="circle" iconSize={8} />
                  <Bar dataKey="Expenses" stackId="o" fill="#f0616d" />
                  <Bar dataKey="EMIs" stackId="o" fill="#f5a524" />
                  <Bar dataKey="Evals" stackId="o" fill="#a78bfa" radius={[4, 4, 0, 0]} />
                  <Line dataKey="Income" stroke="#2fbf8f" strokeWidth={2.4} dot={{ r: 2.5 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="mm-card">
            <div className="mm-h"><span className="row" style={{ gap: 6 }}><SlidersHorizontal size={16} /> Settings</span></div>
            <label className="mm-set"><span>Monthly budget (₹)</span>
              <input className="input mono" type="number" inputMode="numeric" defaultValue={budget || ''} placeholder="None" onBlur={(e) => saveSetting({ budget: +e.target.value || null })} />
            </label>
            <label className="mm-set"><span>₹ per $ for eval fees</span>
              <input className="input mono" type="number" inputMode="decimal" defaultValue={usdInr} onBlur={(e) => +e.target.value > 0 && saveSetting({ usdInr: +e.target.value })} />
            </label>
            <p className="mm-note">Eval fees use the ₹ actually debited when you entered it on the Payouts page, otherwise this rate.</p>
          </section>
        </>
      )}

      {tab === 'entries' && (
        <>
          <div className="mm-search">
            <Search size={17} />
            <input type="search" enterKeyHint="search" placeholder="Search category, note or card" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search entries" />
            {q && <button onClick={() => setQ('')} aria-label="Clear search"><X size={17} /></button>}
          </div>
          <div className="mm-chips">
            {[['all', 'All'], ['expense', 'Expenses'], ['income', 'Income']].map(([v, l]) => (
              <button key={v} className={cls('chip', kind === v && !cat && 'on')} onClick={() => { setKind(v); setCat(null); }}>{l}</button>
            ))}
            {cat && <button className="chip on" onClick={() => setCat(null)} aria-label={`Remove the ${cat} filter`}>{cat} <X size={13} /></button>}
          </div>
          <div className="mm-sumline">
            {plural(list.length, 'entry', 'entries')}
            {listOut > 0 && <> · <b>−{fmtInr(listOut)}</b></>}
            {listIn > 0 && <> · <b className="pos">+{fmtInr(listIn)}</b></>}
          </div>
          {groups.map((g) => {
            const out = g.items.filter((e) => e.kind === 'expense').reduce((s, e) => s + e.amount, 0);
            const inn = g.items.filter((e) => e.kind === 'income').reduce((s, e) => s + e.amount, 0);
            return (
              <section key={g.date}>
                <div className="mm-day-h"><span>{dayLabel(g.date)}</span><span className="mono">{inn > 0 && <span className="pos">+{fmtInr(inn)} </span>}{out > 0 && `−${fmtInr(out)}`}</span></div>
                <div className="mm-list">
                  {g.items.map((e) => {
                    const I = catIcon(e.category); const inc = e.kind === 'income';
                    return (
                      <button key={e.id} className="mm-row" onClick={() => onEdit(e)}>
                        <span className="mm-ico" style={tint(catColor(e.category, e.kind))}><I size={18} /></span>
                        <span className="mm-row-main">
                          <b className="mm-ell">{e.category}</b>
                          <span className="mm-sub mm-ell">{isCredit(e.method) && <CreditCard size={12} className="mm-cc" />}{[e.method, e.note].filter(Boolean).join(' · ') || (inc ? 'Income' : 'Expense')}</span>
                        </span>
                        <span className={cls('mm-amt mono', inc && 'pos')}>{inc ? '+' : '−'}{fmtInr(e.amount)}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
          {!list.length && (
            <div className="mm-empty mm-card">
              <Inbox size={26} />
              {q || cat || kind !== 'all' ? 'Nothing matches this filter.' : `Nothing logged for ${shortMonth} yet.`}
              <button className="btn primary" onClick={() => onAdd(kind === 'income' ? 'income' : 'expense')}><Plus size={15} /> Add {kind === 'income' ? 'income' : 'an expense'}</button>
            </div>
          )}
        </>
      )}

      {tab === 'emis' && (
        <>
          <section className="mm-card mm-emi-sum">
            <div><span className="mm-sub">Every month</span><b>{fmtInr(emis.reduce((s, e) => s + (emiStatus(e, ym).active ? e.amount : 0), 0))}</b></div>
            <div><span className="mm-sub">Still to pay</span><b>{fmtInr(emis.reduce((s, e) => s + emiStatus(e, ym).remainingAmount, 0))}</b></div>
            <button className="btn primary mm-tap" onClick={onAddEmi}><Plus size={15} /> EMI</button>
          </section>
          {emis.map((e) => {
            const s = emiStatus(e, ym);
            return (
              <section key={e.id} className="mm-card">
                <button className="mm-emi-top" onClick={() => onEditEmi(e)} aria-label={`Edit ${e.name}`}>
                  <span className="mm-ico" style={tint(COLORS.EMIs)}><Landmark size={18} /></span>
                  <span className="grow min0"><b className="mm-ell">{e.name}</b><span className="mm-sub mm-ell">{[e.lender, `due on the ${ordinal(e.dueDay)}`].filter(Boolean).join(' · ')}</span></span>
                  <span className="mm-amt mono">{fmtInr(e.amount)}<small>/mo</small></span>
                </button>
                <div className="emi-bar"><i style={{ width: `${s.progress}%` }} /></div>
                <div className="row between mm-sub" style={{ marginTop: 6 }}><span>{s.paidCount}/{e.months} paid · ends {monthLabel(s.end)}</span><span>{fmtInr(s.remainingAmount)} left</span></div>
                {s.active ? (
                  <button className={cls('btn mm-paid', s.paidThisMonth && 'on')} onClick={() => togglePaid(e)} aria-pressed={s.paidThisMonth}>
                    {s.paidThisMonth ? <><Check size={16} /> Paid for {shortMonth}</> : `Mark ${shortMonth} as paid`}
                  </button>
                ) : <div style={{ marginTop: 10 }}><span className="tag">{ym < e.start ? 'Not started yet' : 'Finished'}</span></div>}
              </section>
            );
          })}
          {!emis.length && <div className="mm-empty mm-card"><Landmark size={26} />No EMIs added yet.</div>}
        </>
      )}

      {tab === 'invest' && <Holdings />}

      {dl && (
        <Dialog open onClose={() => setDl(false)}>
          <div className="row between">
            <h2 style={{ margin: 0, fontSize: 21 }}>Download entries</h2>
            <button className="close-x sm" onClick={() => setDl(false)} aria-label="Close"><X size={16} /></button>
          </div>
          <p className="mm-sub" style={{ margin: '6px 0 0' }}>Includes {kind === 'all' ? 'expenses and income' : kind === 'expense' ? 'expenses only' : 'income only'} (the filter on the Entries tab).</p>
          <div className="mm-dl">
            {[['month', 'csv', monthName, 'CSV · opens in Excel', FileSpreadsheet], ['month', 'pdf', monthName, 'PDF', FileText], ['all', 'csv', 'All months', 'CSV · opens in Excel', FileSpreadsheet], ['all', 'pdf', 'All months', 'PDF', FileText]].map(([scope, fmt, title, sub, I]) => (
              <button key={scope + fmt} className="mm-dl-btn" onClick={() => { setDl(false); onDownload({ scope, fmt, kind }); }}>
                <span className="mm-ico sm" style={tint(fmt === 'csv' ? '#2fbf8f' : '#f0616d')}><I size={17} /></span>
                <span className="grow"><b>{title}</b><span className="mm-sub" style={{ display: 'block' }}>{sub}</span></span>
                <Download size={16} className="muted" />
              </button>
            ))}
          </div>
        </Dialog>
      )}
    </div>
  );
}
