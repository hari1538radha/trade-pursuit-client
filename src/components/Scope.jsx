import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Crown, Target, CircleCheck, CircleX, CircleDashed, ArrowRight, Settings2 } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { Reveal } from './ui.jsx';
import { fundedStatus, inr } from '../lib/funded.js';
import { summary, cumulative } from '../lib/stats.js';
import { money, cls, kfmt } from '../lib/format.js';
import { today, dayMonth } from '../lib/dates.js';

/** Top bar switch: Evals / Funded. Funded shows only trades on funded (master) accounts, everywhere. */
export function ScopeSwitch() {
  const { scope, setScope } = useApp();
  return (
    <div className="scope-sw" role="radiogroup" aria-label="Show evaluation or funded accounts">
      {[['evals', 'Evals', Target], ['funded', 'Funded', Crown]].map(([v, l, I]) => (
        <button key={v} role="radio" aria-checked={scope === v} className={cls(v, scope === v && 'on')} onClick={() => scope !== v && setScope(v)}
          title={v === 'funded' ? 'Funded view: only trades on funded (master) accounts' : 'Evals view: evaluation, personal and unassigned trades'}>
          {scope === v && <motion.span layoutId="scopebg" className="scope-bg" transition={{ type: 'spring', stiffness: 480, damping: 36 }} />}
          <I size={14} /><span>{l}</span>
        </button>
      ))}
    </div>
  );
}

/** Small label next to a page title saying which view the numbers come from */
export function ScopeTag() {
  const { scope } = useApp();
  return <span className={cls('scope-tag', scope)}>{scope === 'funded' ? <><Crown size={12} /> Funded accounts</> : <><Target size={12} /> Evals</>}</span>;
}

const Hide = ({ children }) => { const { hidePnl } = useApp(); return hidePnl ? '•••' : children; };
const Dual = ({ v, rate, cents = false, sign = true }) => (
  <span className="dual"><Hide><span className={v > 0 ? 'pos' : v < 0 ? 'neg' : ''}>{money(v, { cents, sign })}</span><small>{inr(v, rate, { sign })}</small></Hide></span>
);
const CheckIcon = ({ ok }) => (ok === true ? <CircleCheck size={15} className="pos" /> : ok === false ? <CircleX size={15} className="neg" /> : <CircleDashed size={15} className="dim" />);

/**
 * Funded (master) accounts: drawdown left, daily room, payout cycle and payout readiness for each.
 * Shown on the Dashboard in the Funded view.
 */
export function FundedPanel(props) {
  const { accounts, allTrades, usdInr, openModal, hidePnl } = useApp();
  const now = today();
  const funded = accounts.filter((a) => a.kind === 'funded' && a.status === 'active');
  const rows = useMemo(() => funded.map((a) => ({ a, s: fundedStatus(a, allTrades, now) })), [funded, allTrades, now]);
  const month = now.slice(0, 7);
  const paidMonth = accounts.filter((a) => a.kind === 'funded').flatMap((a) => a.payouts || []).filter((p) => (p.date || '').startsWith(month)).reduce((s, p) => s + p.amount, 0);
  const paidAll = accounts.filter((a) => a.kind === 'funded').flatMap((a) => a.payouts || []).reduce((s, p) => s + p.amount, 0);
  const expected = rows.reduce((s, r) => s + (r.s.state === 'breached' ? 0 : r.s.expected), 0);

  return (
    <Reveal className="card funded-panel" {...props}>
      <div className="row between wrap" style={{ gap: 10 }}>
        <div>
          <h3 style={{ margin: 0 }} className="row"><Crown size={18} className="gold" /> Funded accounts</h3>
          <div className="sub">Drawdown left, payout cycle and what's needed for the next payout</div>
        </div>
        <div className="fp-totals">
          <div><span>Expected next payouts</span><b><Hide>{money(expected, { sign: false, cents: false })}</Hide></b><small><Hide>{inr(expected, usdInr)}</Hide></small></div>
          <div><span>Paid this month</span><b><Hide>{money(paidMonth, { sign: false, cents: false })}</Hide></b><small><Hide>{inr(paidMonth, usdInr)}</Hide></small></div>
          <div><span>Paid all time</span><b><Hide>{money(paidAll, { sign: false, cents: false })}</Hide></b><small><Hide>{inr(paidAll, usdInr)}</Hide></small></div>
        </div>
      </div>

      {!rows.length ? (
        <div className="empty" style={{ padding: 26 }}>No active funded accounts. When an evaluation passes, the funded account shows up here.</div>
      ) : (
        <div className="fp-grid">
          {rows.map(({ a, s }) => (
            <div key={a.id} className={cls('fp-acct', s.state)}>
              <button className="fp-head" onClick={() => openModal('account', { id: a.id })} title="Open account · set payout terms">
                <span className="grow min0"><b className="ell">{a.name}</b><span className="dim ell">{a.firmName || 'Funded'} · ${kfmt(a.size)}</span></span>
                <span className={cls('fp-state', s.state)}>{{ ready: 'Ready', waiting: 'On track', building: 'Building', warn: 'Check rule', breached: 'Breached' }[s.state]}</span>
              </button>

              <div className="fp-big">
                <div><span className="dim">This cycle</span><Dual v={s.cycleProfit} rate={usdInr} /></div>
                <div style={{ textAlign: 'right' }}><span className="dim">You'd get ({s.split}%)</span>
                  <span className="dual"><Hide><b>{money(s.expected, { sign: false, cents: false })}</b><small>{inr(s.expected, usdInr)}</small></Hide></span>
                </div>
              </div>

              <div className="fp-meter">
                <div className="row between"><span>Drawdown left</span><b>{s.buffer == null ? 'Set max loss' : hidePnl ? '•••' : <>{money(s.buffer, { sign: false, cents: false })} <span className="dim" style={{ fontWeight: 500 }}>· breach at {money(s.m.failBelow, { sign: false, cents: false })}</span></>}</b></div>
                {s.bufferPct != null && <div className="bar"><i style={{ width: `${s.bufferPct * 100}%`, background: s.bufferPct < 0.25 ? 'var(--red)' : s.bufferPct < 0.5 ? 'var(--amber, #f5a524)' : 'var(--green)' }} /></div>}
              </div>
              {s.dailyRoom != null && (
                <div className="fp-meter">
                  <div className="row between"><span>Daily loss room today</span><b>{hidePnl ? '•••' : money(s.dailyRoom, { sign: false, cents: false })}</b></div>
                  <div className="bar"><i style={{ width: `${Math.max(0, Math.min(1, s.dailyRoom / a.rules.dailyLoss)) * 100}%`, background: s.dailyRoom / a.rules.dailyLoss < 0.4 ? 'var(--red)' : 'var(--blue)' }} /></div>
                </div>
              )}
              <div className="fp-meter">
                <div className="row between"><span>Payout cycle</span><b>Day {s.cycleDay} of {s.every} · {dayMonth(s.windowOpens)}</b></div>
                <div className="bar"><i style={{ width: `${(s.cycleDay / s.every) * 100}%` }} /></div>
              </div>

              <ul className="fp-checks">
                {s.checks.map((c) => <li key={c.k}><CheckIcon ok={c.ok} /> {c.label}</li>)}
              </ul>
              <div className={cls('fp-note', s.state)}>{s.note}</div>
              {!a.payoutEvery && !a.minPayout && !a.split && (
                <button className="fp-set" onClick={() => openModal('account', { id: a.id })}><Settings2 size={13} /> Using 14 days and 80% split. Set this firm's payout terms</button>
              )}
            </div>
          ))}
        </div>
      )}
    </Reveal>
  );
}

/** Evals view: one line about the funded side, with a jump to it */
export function FundedStrip(props) {
  const { accounts, trades, inScope, usdInr, setScope } = useApp();
  const funded = accounts.filter((a) => a.kind === 'funded' && a.status === 'active');
  if (!funded.length) return null;
  const month = today().slice(0, 7);
  const ft = trades.filter((t) => !t.noTrade && inScope(t, 'funded'));
  const pnlMonth = ft.filter((t) => t.date.startsWith(month)).reduce((s, t) => s + (t.pnl || 0), 0);
  return (
    <Reveal className="card funded-strip" {...props}>
      <Crown size={18} className="gold" />
      <div className="grow min0">
        <b>Funded this month: <Dual v={pnlMonth} rate={usdInr} /></b>
        <div className="dim" style={{ fontSize: 13 }}>{funded.length} active funded account{funded.length > 1 ? 's' : ''}. Their trades are kept out of the Evals numbers.</div>
      </div>
      <button className="btn sm" onClick={() => setScope('funded')}>Funded view <ArrowRight size={14} /></button>
    </Reveal>
  );
}

/** Evals vs Funded, side by side */
export function ScopeCompare({ range = null, ...props }) {
  const { trades, inScope, breakEven, usdInr, hidePnl } = useApp();
  const pick = (sc) => trades.filter((t) => inScope(t, sc) && (!range || t.date >= range));
  const ev = useMemo(() => pick('evals'), [trades, inScope, range]); // eslint-disable-line react-hooks/exhaustive-deps
  const fu = useMemo(() => pick('funded'), [trades, inScope, range]); // eslint-disable-line react-hooks/exhaustive-deps
  const a = summary(ev, breakEven), b = summary(fu, breakEven);
  const dd = (ts) => { const c = cumulative(ts); return c.length ? c.at(-1).maxDD : 0; };
  const days = (ts) => { const m = new Map(); for (const t of ts) if (!t.noTrade) m.set(t.date, (m.get(t.date) || 0) + (t.pnl || 0)); const v = [...m.values()]; return { n: v.length, green: v.filter((x) => x > 0).length }; };
  const da = days(ev), db = days(fu);
  const h = (fn) => (hidePnl ? '•••' : fn);
  const rows = [
    ['P/N', h(money(a.total, { cents: false })), h(money(b.total, { cents: false })), a.total, b.total, true, [h(inr(a.total, usdInr)), h(inr(b.total, usdInr))]],
    ['Trades', a.count, b.count],
    ['Win rate', `${a.winRate.toFixed(0)}%`, `${b.winRate.toFixed(0)}%`, a.winRate, b.winRate],
    ['Avg win', h(money(a.avgWin, { sign: false, cents: false })), h(money(b.avgWin, { sign: false, cents: false })), a.avgWin, b.avgWin],
    ['Avg loss', h(money(-a.avgLoss, { cents: false })), h(money(-b.avgLoss, { cents: false })), -a.avgLoss, -b.avgLoss],
    ['Profit factor', Number.isFinite(a.profitFactor) ? a.profitFactor.toFixed(2) : '∞', Number.isFinite(b.profitFactor) ? b.profitFactor.toFixed(2) : '∞', a.profitFactor, b.profitFactor],
    ['Per trade', h(money(a.expectancy, { cents: false })), h(money(b.expectancy, { cents: false })), a.expectancy, b.expectancy],
    ['Green days', da.n ? `${da.green}/${da.n}` : '—', db.n ? `${db.green}/${db.n}` : '—', da.n ? da.green / da.n : null, db.n ? db.green / db.n : null],
    ['Worst drawdown', h(money(dd(ev), { cents: false })), h(money(dd(fu), { cents: false })), dd(ev), dd(fu)],
  ];
  return (
    <Reveal className="card" {...props}>
      <h3 style={{ marginBottom: 2 }}>Evals vs Funded</h3>
      <div className="sub" style={{ marginBottom: 12 }}>The same stats for each side, so you can see if you trade differently once funded</div>
      <div className="cmp">
        <div className="cmp-h"><span /><span className="row" style={{ gap: 5 }}><Target size={13} /> Evals</span><span className="row" style={{ gap: 5 }}><Crown size={13} className="gold" /> Funded</span></div>
        {rows.map(([l, x, y, nx, ny, , sub]) => {
          const better = nx == null || ny == null || nx === ny ? 0 : ny > nx ? 2 : 1;
          return (
            <div key={l} className="cmp-r">
              <span className="muted">{l}</span>
              <b className={cls(better === 1 && 'win-cell')}>{x}{sub && <small>{sub[0]}</small>}</b>
              <b className={cls(better === 2 && 'win-cell')}>{y}{sub && <small>{sub[1]}</small>}</b>
            </div>
          );
        })}
      </div>
    </Reveal>
  );
}
