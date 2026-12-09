import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Zap, ArrowRight, Plus, ShieldAlert, Check } from 'lucide-react';
import { SESSIONS, QUICK_POS, QUICK_NEG, EXIT_HOW, SL_MOVED, rrFromPrices, guessExit, missingFields } from '../lib/tradeFields.js';
import { fundedStatus } from '../lib/funded.js';
import { money } from '../lib/format.js';
import { GuardGate, useGuard, gateOpen } from '../components/Guard.jsx';
import { useApp } from '../store/AppContext.jsx';
import { Sheet } from '../components/ui.jsx';
import { cls } from '../lib/format.js';
import { today, shortDate } from '../lib/dates.js';
import { ALL_SYMBOLS, categoryOf } from '../lib/assets.js';

const GRADES = ['A+', 'A', 'B', 'C', 'F'];
/** Last accounts used in Quick Log that still exist and are active. */
const lastAccounts = (accounts) => {
  try { const ids = JSON.parse(localStorage.getItem('tp.ql.accounts')) || []; return ids.filter((id) => accounts.some((a) => a.id === id && a.status === 'active')); } catch { return []; }
};
const gcls = { 'A+': '', A: 'g-a', B: '', C: 'g-c', F: 'g-f' };

export default function QuickLog({ open, onClose }) {
  const { saveTrade, notify, settings, openModal, trades, accounts, allTrades, scope, fundedIds, track } = useApp();
  const [tried, setTried] = useState(false);
  const [showAll, setShowAll] = useState(false);
  // Funded view offers funded accounts; Evals view offers the rest ("Show all" lists every account)
  const fits = (a) => (scope === 'funded' ? a.kind === 'funded' : a.kind !== 'funded');
  const active = accounts.filter((a) => a.status === 'active' && (showAll || fits(a))).sort((a, b) => (a.kind === 'funded' ? -1 : 0) - (b.kind === 'funded' ? -1 : 0));
  const hiddenCount = accounts.filter((a) => a.status === 'active' && !fits(a)).length;
  const [f, setF] = useState(null);
  const symRef = useRef(null);
  useEffect(() => {
    if (open) {
      setF({ symbol: '', date: today(), direction: 'long', pnl: '', grade: '', playbook: '', accounts: lastAccounts(accounts.filter(fits)),
        session: localStorage.getItem('tp.ql.session') || '', emotionsPos: [], emotionsNeg: [], entry: '', exit: '', stopLoss: '', target: '', exitHow: '', slMoved: '', checklist: [] });
      setShowAll(false); setTried(false);
      setTimeout(() => symRef.current?.focus(), 350);
    }
  }, [open]);
  const lastSym = trades.find((t) => t.symbol)?.symbol || 'MNQ';
  const checklist = settings.checklist || [];

  const gq = useGuard('GLOBAL');
  const [why, setWhy] = useState('');
  const submit = async () => {
    if (!f) return;
    if (!gateOpen(gq, settings, why, f.date)) return notify('The guard is locked. Write why you took this trade first.');
    const pnl = parseFloat(String(f.pnl).replace(/[$,]/g, ''));
    const miss = missingFields(f);
    if (!Number.isFinite(pnl)) miss.unshift('P&L');
    if (miss.length) { setTried(true); return notify(`Still needed: ${miss.join(', ')}`); }
    if (scope === 'funded' && !f.accounts.some((x) => fundedIds.has(x))) return notify('Pick the funded account for this trade (or switch to Evals)');
    const n = (v) => { const x = parseFloat(String(v).replace(/[$,]/g, '')); return Number.isFinite(x) ? x : null; };
    const rr = rrFromPrices(f);
    const extra = {
      session: f.session, emotionsPos: f.emotionsPos, emotionsNeg: f.emotionsNeg, entry: n(f.entry), exit: n(f.exit), stopLoss: n(f.stopLoss), target: n(f.target),
      exitHow: f.exitHow, slMoved: f.slMoved || '', plannedRR: rr.plannedRR, realizedRR: rr.realizedRR,
      ...(checklist.length && { checklist: checklist.map((_, i) => !!f.checklist[i]) }),
    };
    const symbol = (f.symbol || lastSym).toUpperCase();
    await saveTrade({ ...extra, symbol, ...(categoryOf(symbol) && { assetClass: categoryOf(symbol) }), date: f.date, direction: f.direction, pnl, grade: f.grade, playbook: f.playbook || undefined, accounts: f.accounts, ...(why.trim() && { ruleBreak: why.trim() }) });
    setWhy('');
    localStorage.setItem('tp.ql.accounts', JSON.stringify(f.accounts));
    localStorage.setItem('tp.ql.session', f.session);
    track?.('quick-log');
    notify('Trade logged');
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const k = (e) => {
      const inSym = e.target === symRef.current;
      const typing = e.target.closest('input') && !inSym;
      if (e.key === 'Enter') { e.preventDefault(); submit(); return; }
      if (inSym || typing) return;
      if (e.key === 'l' || e.key === 'L') setF((x) => ({ ...x, direction: 'long' }));
      if (e.key === 's' || e.key === 'S') setF((x) => ({ ...x, direction: 'short' }));
      if (/^[1-5]$/.test(e.key)) setF((x) => ({ ...x, grade: GRADES[+e.key - 1] }));
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  if (!f) return <Sheet open={open} onClose={onClose} eyebrow="Journal" title="Quick Log" />;
  const miss = missingFields(f);
  const rr = rrFromPrices(f);
  // Daily loss guard: today's P/N plus this trade against your own limit and each funded account's daily limit
  const guard = [];
  const pnlNow = parseFloat(String(f.pnl).replace(/[$,]/g, ''));
  if (Number.isFinite(pnlNow) && pnlNow < 0) {
    const g = settings.guardrails || {};
    const dayNow = trades.filter((t) => t.date === f.date && !t.noTrade).reduce((a, t) => a + (t.pnl || 0), 0);
    if (g.dailyLossLimit && dayNow + pnlNow <= -g.dailyLossLimit) guard.push(`This takes the day to ${money(dayNow + pnlNow, { cents: false })}, past your daily limit of -$${g.dailyLossLimit}. Stop for today.`);
    for (const id of f.accounts) {
      const a = accounts.find((x) => x.id === id);
      if (a?.kind !== 'funded' || !a.rules?.dailyLoss || f.date !== today()) continue;
      const st = fundedStatus(a, allTrades);
      if (st.dailyRoom != null && pnlNow <= -st.dailyRoom) guard.push(`${a.name}: this loss uses up today's daily loss room (${money(st.dailyRoom, { sign: false, cents: false })} left).`);
      else if (st.buffer != null && pnlNow <= -st.buffer) guard.push(`${a.name}: this loss would breach the account (${money(st.buffer, { sign: false, cents: false })} drawdown left).`);
    }
  }
  return (
    <Sheet open={open} onClose={onClose} eyebrow="Journal" title="Quick Log">
      <div className="ql">
        <p className="muted" style={{ textAlign: 'center', fontSize: 16, margin: '0 0 22px' }}>L / S = direction · 1—5 = grade · Enter = submit</p>
        <div className="grid rg-1" style={{ gridTemplateColumns: '1.5fr 1fr', gap: 18 }}>
          <div className="ql-box"><div className="eyebrow">Symbol</div><input ref={symRef} list="ql-symbols" className="ql-sym" placeholder={lastSym} value={f.symbol} onChange={(e) => setF({ ...f, symbol: e.target.value })} onKeyDown={(e) => e.key === 'Tab' && !f.symbol && setF({ ...f, symbol: lastSym })} /><datalist id="ql-symbols">{ALL_SYMBOLS.map((x) => <option key={x.symbol} value={x.symbol}>{x.name} · {x.category}</option>)}</datalist></div>
          <div className="ql-box"><div className="eyebrow">Date</div><input type="date" className="input" style={{ background: 'none', fontSize: 22, padding: '10px 0' }} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /><div className="dim" style={{ fontSize: 12 }}>{shortDate(f.date)}</div></div>
        </div>
        <div className="row" style={{ gap: 18, marginTop: 18 }}>
          {[['long', 'Long', TrendingUp, 'L'], ['short', 'Short', TrendingDown, 'S']].map(([v, l, I, k]) => (
            <motion.button whileTap={{ scale: 0.97 }} key={v} className={cls('ql-dir', v, f.direction === v && 'on')} onClick={() => setF({ ...f, direction: v })}>
              <I size={34} /> {l.toUpperCase()} <small>PRESS {k}</small>
            </motion.button>
          ))}
        </div>
        <div className="ql-box" style={{ marginTop: 18, padding: '26px 32px' }}>
          <div className="eyebrow">P&amp;L</div>
          <div className="row" style={{ fontSize: 56, fontWeight: 700, gap: 6 }}>
            <span className="dim">$</span>
            <input inputMode="decimal" className="ql-sym" style={{ fontSize: 56, color: parseFloat(f.pnl) < 0 ? 'var(--red)' : parseFloat(f.pnl) > 0 ? 'var(--green)' : undefined }} placeholder="0" value={f.pnl} onChange={(e) => setF({ ...f, pnl: e.target.value.replace(/[^0-9.\-]/g, '') })} />
          </div>
        </div>
        <div className={cls('ql-box', tried && ['entry', 'exit', 'stop loss', 'take profit'].some((k) => miss.includes(k)) && 'missing')} style={{ marginTop: 18 }}>
          <div className="row between" style={{ marginBottom: 12 }}><span className="eyebrow">Prices</span><span className="dim" style={{ fontSize: 13 }}>{rr.plannedRR != null ? `Planned ${rr.plannedRR}R` : 'Entry, exit, stop and target'}{rr.realizedRR != null ? ` · got ${rr.realizedRR > 0 ? '+' : ''}${rr.realizedRR}R` : ''}</span></div>
          <div className="ql-prices">
            {[['entry', 'Entry'], ['exit', 'Exit'], ['stopLoss', 'Stop loss'], ['target', 'Take profit']].map(([k, l]) => (
              <label key={k} className={cls('ql-price', tried && f[k] === '' && 'miss')}><span>{l}</span>
                <input inputMode="decimal" placeholder="0.00" value={f[k]} onChange={(e) => setF((x) => { const nx = { ...x, [k]: e.target.value }; return { ...nx, exitHow: x.exitHowTouched ? x.exitHow : guessExit(nx) }; })} />
              </label>
            ))}
          </div>
          <div className="ql-sub"><span className="eyebrow">How it ended</span>
            <div className="row wrap" style={{ gap: 8 }}>{EXIT_HOW.map((o) => <button key={o.value} className={cls('chip', f.exitHow === o.value && 'on', tried && !f.exitHow && 'miss')} onClick={() => setF({ ...f, exitHow: o.value, exitHowTouched: true })}>{o.label}</button>)}</div>
          </div>
          <div className="ql-sub"><span className="eyebrow">Did you move your stop? <span className="dim" style={{ textTransform: 'none', letterSpacing: 0 }}>optional</span></span>
            <div className="row wrap" style={{ gap: 8 }}>{SL_MOVED.map((o) => <button key={o.value} className={cls('chip', f.slMoved === o.value && 'on')} onClick={() => setF({ ...f, slMoved: f.slMoved === o.value ? '' : o.value })}>{o.label}</button>)}</div>
          </div>
        </div>
        <div className="grid rg-1" style={{ gridTemplateColumns: '1fr 1.4fr', gap: 18, marginTop: 18 }}>
          <div className={cls('ql-box', tried && !f.session && 'missing')}>
            <div className="eyebrow" style={{ marginBottom: 12 }}>Session</div>
            <div className="row wrap" style={{ gap: 8 }}>{SESSIONS.map((x) => <button key={x} className={cls('chip', f.session === x && 'on')} onClick={() => setF({ ...f, session: x })}>{x}</button>)}</div>
          </div>
          <div className={cls('ql-box', tried && !f.emotionsPos.length && !f.emotionsNeg.length && 'missing')}>
            <div className="row between" style={{ marginBottom: 12 }}><span className="eyebrow">How you felt going in</span><span className="dim" style={{ fontSize: 13 }}>pick any</span></div>
            <div className="row wrap" style={{ gap: 8 }}>
              {QUICK_POS.map((x) => { const on = f.emotionsPos.includes(x); return <button key={x} className={cls('chip emo-pos', on && 'on')} onClick={() => setF({ ...f, emotionsPos: on ? f.emotionsPos.filter((y) => y !== x) : [...f.emotionsPos, x] })}>{x}</button>; })}
              {QUICK_NEG.map((x) => { const on = f.emotionsNeg.includes(x); return <button key={x} className={cls('chip emo-neg', on && 'on')} onClick={() => setF({ ...f, emotionsNeg: on ? f.emotionsNeg.filter((y) => y !== x) : [...f.emotionsNeg, x] })}>{x}</button>; })}
            </div>
          </div>
        </div>
        {checklist.length > 0 && (
          <div className="ql-box" style={{ marginTop: 18 }}>
            <div className="row between" style={{ marginBottom: 12 }}><span className="eyebrow">Pre-trade checklist</span><span className="dim" style={{ fontSize: 13 }}>{f.checklist.filter(Boolean).length}/{checklist.length} ticked</span></div>
            <div className="col" style={{ gap: 6 }}>{checklist.map((c, i) => (
              <button key={c} className={cls('ql-check', f.checklist[i] && 'on')} onClick={() => setF({ ...f, checklist: checklist.map((_, k) => (k === i ? !f.checklist[k] : !!f.checklist[k])) })}><span className="box">{f.checklist[i] && <Check size={13} />}</span>{c}</button>
            ))}</div>
          </div>
        )}
        <div className="ql-box" style={{ marginTop: 18 }}>
          <div className="row between" style={{ marginBottom: 12 }}>
            <span className="row" style={{ gap: 8 }}><span className="eyebrow">Account</span><span className="dim" style={{ fontSize: 13 }}>{scope === 'funded' ? 'funded accounts' : 'evals & personal'} · remembered for next time</span></span>
            <button className="muted row" style={{ gap: 4, fontSize: 13 }} onClick={() => openModal('addAccount')}><Plus size={13} /> Add account</button>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <button className={cls('chip', !f.accounts.length && 'on')} onClick={() => setF({ ...f, accounts: [] })}>None</button>
            {active.map((a) => {
              const on = f.accounts.includes(a.id);
              return (
                <motion.button whileTap={{ scale: 0.95 }} key={a.id} className={cls('chip row', on && 'on')} style={{ gap: 8 }} onClick={() => setF({ ...f, accounts: on ? f.accounts.filter((x) => x !== a.id) : [...f.accounts, a.id] })}>
                  {a.name}
                  <span className={cls('tag', !on && (a.kind === 'funded' ? 'green' : 'blue'))} style={{ padding: '2px 7px', fontSize: 11, ...(on && { background: '#ffffff30', color: '#fff' }) }}>{a.kind === 'funded' ? 'Funded' : a.phase || 'Eval'}</span>
                </motion.button>
              );
            })}
            {active.length > 1 && <button className="chip" onClick={() => setF({ ...f, accounts: active.map((a) => a.id) })}>All {active.length} (copier)</button>}
            {hiddenCount > 0 && <button className="chip ghost" onClick={() => setShowAll((v) => !v)}>{showAll ? `Only ${scope === 'funded' ? 'funded' : 'eval'} accounts` : `Show all (${hiddenCount} more)`}</button>}
            {!active.length && <span className="muted" style={{ fontSize: 13 }}>No accounts yet. Add your funded account to track it here.</span>}
          </div>
        </div>
        <div className="ql-box" style={{ marginTop: 18 }}>
          <div className="row" style={{ marginBottom: 14 }}><span className="eyebrow">Grade</span><span className="dim" style={{ fontSize: 13 }}>press 1—5</span></div>
          <div className="grade-row">{GRADES.map((g) => <motion.button whileTap={{ scale: 0.95 }} key={g} className={cls('grade-btn', gcls[g], f.grade === g && 'on')} onClick={() => setF({ ...f, grade: f.grade === g ? '' : g })}>{g}</motion.button>)}</div>
        </div>
        <div className="ql-box" style={{ marginTop: 18 }}>
          <div className="row" style={{ marginBottom: 10 }}><span className="eyebrow">Strategy</span><span className="dim" style={{ fontSize: 13 }}>optional</span></div>
          <div className="row wrap" style={{ gap: 8 }}>
            {(settings.tags?.playbooks || []).map((p) => <button key={p} className={cls('chip', f.playbook === p && 'on')} onClick={() => setF({ ...f, playbook: f.playbook === p ? '' : p })}>{p}</button>)}
            <button className="muted row" style={{ gap: 4 }} onClick={() => openModal('settings', { tab: 'Tags' })}>Add one <ArrowRight size={14} /></button>
          </div>
        </div>
        {guard.length > 0 && <div className="ql-guard"><ShieldAlert size={18} /><div>{guard.map((g) => <div key={g}>{g}</div>)}</div></div>}
        <div style={{ marginTop: 14 }}><GuardGate market="GLOBAL" reason={why} setReason={setWhy} date={f.date} /></div>
        <motion.button whileTap={{ scale: 0.98 }} className="btn primary" style={{ width: '100%', marginTop: 18, height: 64, fontSize: 18, borderRadius: 18 }} onClick={submit}><Zap size={18} /> Log Trade</motion.button>
        <p className="dim" style={{ textAlign: 'center' }}>After the trade: add the chart, notes, mistakes and lesson when you open it in the Journal</p>
      </div>
    </Sheet>
  );
}
