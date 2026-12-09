import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ShieldAlert, Lock, Timer, Leaf } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { guardStatus, GUARD_LABEL, guardOf } from '../lib/discipline.js';
import { inr } from '../lib/india.js';
import { cls, money } from '../lib/format.js';
import { ymd } from '../lib/dates.js';

/** Today's guard status for one market, refreshed every 20 s (so a cool-down ends on time) */
export function useGuard(market = 'GLOBAL') {
  const { allTrades, settings, mode } = useApp();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 20_000); return () => clearInterval(t); }, []);
  return useMemo(() => guardStatus(allTrades.filter((t) => (t.mode || 'live') === mode), settings, market, now), [allTrades, settings, market, now, mode]);
}

const ICON = { clear: ShieldCheck, caution: ShieldAlert, cooldown: Timer, locked: Lock, off: ShieldCheck };

/** The guard card on Today and the Indian journal */
export function GuardCard({ market = 'GLOBAL', title = 'Trading guard', compact }) {
  const g = useGuard(market);
  const I = ICON[g.state];
  const fmt = (v) => (market === 'IN' ? inr(v, { sign: true }) : money(v, { cents: false }));
  return (
    <div className={cls('card guard-card', `g-${g.state}`)}>
      <div className="row between">
        <h3 className="serif" style={{ margin: 0 }}>{title}</h3>
        <span className={cls('gbadge', `g-${g.state}`)}><I size={13} /> {GUARD_LABEL[g.state]}</span>
      </div>
      {!compact && (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 10, marginTop: 12 }}>
          <div><div className="label">Trades</div><div className="gval">{g.trades}{g.maxTrades ? ` / ${g.maxTrades}` : ''}</div></div>
          <div><div className="label">Day P&amp;L</div><div className={cls('gval', g.pnl < 0 ? 'neg' : g.pnl > 0 && 'pos')}>{fmt(g.pnl)}</div></div>
          <div><div className="label">Loss limit</div><div className="gval">{g.limit ? (market === 'IN' ? inr(g.limit) : `$${g.limit}`) : 'Not set'}</div></div>
        </div>
      )}
      {g.reasons.map((r) => <p key={r} className="muted small" style={{ margin: '8px 0 0' }}>{r}</p>)}
      {g.state === 'off' && <p className="muted small" style={{ margin: '8px 0 0' }}>Turn the guard on in Settings → Guardrails to get loss limits, trade caps and cool-downs.</p>}
      {(g.state === 'cooldown' || g.state === 'locked') && <Link to="/calm" className="btn sm" style={{ marginTop: 10 }}><Leaf size={14} /> Reset in Calm</Link>}
    </div>
  );
}

/**
 * Shown above Save in the trade forms. While the guard is locked (or in a cool-down) and lock mode is on,
 * saving needs a reason. The reason is saved on the trade as a rule break, and shows up in your reviews.
 */
export function GuardGate({ market = 'GLOBAL', reason, setReason, date }) {
  const { settings } = useApp();
  const g = useGuard(market);
  const today = ymd();
  if (date && date < today) return null; // logging an old trade isn't a new decision
  if (g.state !== 'locked' && g.state !== 'cooldown') return null;
  const lock = guardOf(settings).lock;
  return (
    <div className="card guard-gate">
      <div className="row" style={{ gap: 8 }}><Lock size={16} /><b>{g.state === 'locked' ? 'You stopped for today' : 'Cool-down running'}</b></div>
      {g.reasons.map((r) => <p key={r} className="small" style={{ margin: '6px 0 0' }}>{r}</p>)}
      {lock ? (
        <>
          <p className="small muted" style={{ margin: '10px 0 6px' }}>If this trade already happened, write why you broke the rule. It is saved as a rule break.</p>
          <textarea className="input" rows={2} placeholder="Why did I take this trade?" value={reason} onChange={(e) => setReason(e.target.value)} />
        </>
      ) : <p className="small muted" style={{ margin: '8px 0 0' }}>Warning only. Lock mode is off in Settings → Guardrails.</p>}
    </div>
  );
}
/** True when the form may save */
export const gateOpen = (g, settings, reason, date) => {
  const today = ymd();
  if (date && date < today) return true;
  if (g.state !== 'locked' && g.state !== 'cooldown') return true;
  return !guardOf(settings).lock || reason.trim().length >= 8;
};
