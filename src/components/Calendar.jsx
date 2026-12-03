import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Crown, Target, Layers } from 'lucide-react';
import { inr, inrShort } from '../lib/funded.js';
import { byDay } from '../lib/stats.js';
import { ymd } from '../lib/dates.js';
import { cls, money } from '../lib/format.js';
import { useApp } from '../store/AppContext.jsx';

/**
 * P/N calendar. With `split`, it gets every trade and has its own Evals / Funded / All tabs
 * (starting on the top-bar view) and an account picker: a trade on several accounts
 * shows in each of those accounts' calendars.
 */
export default function Calendar({ trades, onDay, split = false }) {
  const { hidePnl, scope, inScope, accounts, usdInr } = useApp();
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [tab, setTab] = useState(scope);
  const [acc, setAcc] = useState('');
  useEffect(() => { setTab(scope); setAcc(''); }, [scope]);
  const tabAccounts = useMemo(() => {
    if (!split) return [];
    const used = new Set(trades.flatMap((t) => t.accounts || []));
    return accounts.filter((a) => used.has(a.id) && (tab === 'all' || (tab === 'funded' ? a.kind === 'funded' : a.kind !== 'funded')));
  }, [split, trades, accounts, tab]);
  const shown = useMemo(() => (!split ? trades : trades.filter((t) => (tab === 'all' || inScope(t, tab)) && (!acc || (t.accounts || []).includes(acc)))), [split, trades, tab, acc, inScope]);
  const days = useMemo(() => byDay(shown), [shown]);
  const start = new Date(cursor); start.setDate(1 - start.getDay());
  const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => { const x = new Date(start); x.setDate(start.getDate() + w * 7 + d); return x; }))
    .filter((wk) => wk.some((d) => d.getMonth() === cursor.getMonth()));
  const monthTotal = [...days.values()].filter((d) => d.date.startsWith(ymd(cursor).slice(0, 7))).reduce((s, d) => s + d.pnl, 0);
  const shift = (n) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + n, 1));
  const m = (n) => (hidePnl ? '$•••' : money(n, { cents: false }));
  const r = (n) => (hidePnl ? '₹•••' : inrShort(n, usdInr));
  return (
    <div>
      {split && (
        <div className="cal-tabs">
          <div className="seg cal-seg" role="tablist">
            {[['evals', 'Evals', Target], ['funded', 'Funded', Crown], ['all', 'All', Layers]].map(([v, l, I]) => (
              <button key={v} role="tab" aria-selected={tab === v} className={cls(tab === v && 'on', v)} onClick={() => { setTab(v); setAcc(''); }}><I size={13} /> {l}</button>
            ))}
          </div>
          {tabAccounts.length > 0 && (
            <select className="select cal-acc" value={acc} onChange={(e) => setAcc(e.target.value)} aria-label="Account">
              <option value="">{tab === 'funded' ? 'All funded accounts' : tab === 'evals' ? 'All eval accounts' : 'All accounts'}</option>
              {tabAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.status !== 'active' ? ` (${a.status})` : ''}</option>)}
            </select>
          )}
        </div>
      )}
      <div className="row between" style={{ marginBottom: 12 }}>
        <div className="row" style={{ gap: 6 }}>
          <button className="icon-btn" onClick={() => shift(-1)}><ChevronLeft size={16} /></button>
          <b style={{ minWidth: 140, textAlign: 'center' }}>{cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</b>
          <button className="icon-btn" onClick={() => shift(1)}><ChevronRight size={16} /></button>
        </div>
        <span className="cal-total">Month: <b className={monthTotal > 0 ? 'pos' : monthTotal < 0 ? 'neg' : ''}>{m(monthTotal)}</b> <span className="dim">{hidePnl ? '' : inr(monthTotal, usdInr)}</span></span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={ymd(cursor)} className="cal" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Week'].map((h) => <div key={h} className="h">{h}</div>)}
          {weeks.map((wk, wi) => {
            const wsum = wk.reduce((s, d) => s + (days.get(ymd(d))?.pnl || 0), 0);
            const wcount = wk.reduce((s, d) => s + (days.get(ymd(d))?.count || 0), 0);
            return [
              ...wk.map((d) => {
                const k = ymd(d), v = days.get(k);
                return (
                  <div key={k} className={cls('d', d.getMonth() !== cursor.getMonth() && 'out', v && 'has', v && (v.pnl > 0 ? 'win' : v.pnl < 0 ? 'loss' : ''))} onClick={() => v && onDay?.(k)}>
                    <span className="dim">{d.getDate()}</span>
                    {v && <span><b className={v.pnl > 0 ? 'pos' : v.pnl < 0 ? 'neg' : ''}>{m(v.pnl)}</b><div className="cal-inr">{r(v.pnl)}</div><div className="dim">{v.count} trade{v.count > 1 ? 's' : ''}</div></span>}
                  </div>
                );
              }),
              <div key={'w' + wi} className="wk"><span className="dim">Week {wi + 1}</span><b className={wsum > 0 ? 'pos' : wsum < 0 ? 'neg' : ''}>{m(wsum)}</b><span className="cal-inr">{r(wsum)}</span><span className="dim">{wcount} trades</span></div>,
            ];
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
