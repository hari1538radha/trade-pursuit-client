import { useEffect, useMemo, useState } from 'react';
import { Swords, Crown, Target } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { Reveal, Seg } from '../components/ui.jsx';
import { summary, real } from '../lib/stats.js';
import { outlook } from '../lib/forecast.js';
import { money, cls } from '../lib/format.js';
import { addDays, today } from '../lib/dates.js';

const m0 = (v) => money(v, { cents: false });

/** Super admin: you against every other trader, like for like (funded vs funded, evals vs evals), with each one's outlook */
export default function CompareTraders({ users }) {
  const { api, user } = useApp();
  const [data, setData] = useState(null);
  const [scope, setScope] = useState('funded');
  useEffect(() => {
    let stop = false;
    Promise.all(users.slice(0, 30).map((u) => api.admin.user(u.id).then((r) => ({ u, ...r })).catch(() => null)))
      .then((list) => { if (!stop) setData(list.filter(Boolean)); });
    return () => { stop = true; };
  }, [users, api]);

  const rows = useMemo(() => (data || []).map(({ u, accounts, trades }) => {
    const funded = new Set(accounts.filter((a) => a.kind === 'funded').map((a) => a.id));
    const live = trades.filter((t) => (t.mode || 'live') === 'live' && !t.noTrade);
    const ts = live.filter((t) => {
      const ids = t.accounts || [];
      return scope === 'funded' ? ids.some((x) => funded.has(x)) : !ids.length || ids.some((x) => !funded.has(x));
    });
    const s = summary(ts);
    const o = outlook(ts);
    const from30 = addDays(today(), -30);
    return {
      u, me: u.username === user.username, s, o,
      p30: real(ts).filter((t) => t.date > from30).reduce((a, t) => a + (t.pnl || 0), 0),
      offPlan: ts.length ? (ts.filter((t) => t.followedPlan === false).length / ts.length) * 100 : 0,
    };
  }).filter((r) => r.s.count > 0).sort((a, b) => b.s.expectancy - a.s.expectancy), [data, scope, user.username]);

  const me = rows.find((r) => r.me);
  const rank = me ? rows.indexOf(me) + 1 : null;
  const best = rows[0];
  const better = (k, dir = 1) => (me ? rows.filter((r) => !r.me && (r.s[k] - me.s[k]) * dir > 0).length : 0);

  return (
    <Reveal className="card" style={{ marginTop: 16 }}>
      <div className="row between wrap" style={{ gap: 10 }}>
        <div>
          <h3 className="row" style={{ margin: 0, gap: 8 }}><Swords size={18} /> You vs the others</h3>
          <div className="sub" style={{ fontSize: 13, marginTop: 4 }}>Only you see this. Like for like: {scope === 'funded' ? 'funded accounts only' : 'evaluation and other accounts'}, live money. Sorted by result per trade.</div>
        </div>
        <Seg options={[{ value: 'funded', label: <span className="row" style={{ gap: 5 }}><Crown size={13} /> Funded</span> }, { value: 'evals', label: <span className="row" style={{ gap: 5 }}><Target size={13} /> Evals</span> }]} value={scope} onChange={setScope} />
      </div>
      {!data ? <p className="muted">Loading every trader's journal…</p> : !rows.length ? <p className="muted">No {scope} trades yet.</p> : (
        <>
          {me && (
            <div className="cmp-sum">
              You're <b>#{rank} of {rows.length}</b> on result per trade ({m0(me.s.expectancy)}).
              {best && !best.me && <> {best.u.displayName} leads with {m0(best.s.expectancy)} a trade.</>}
              {' '}{better('winRate') ? `${better('winRate')} win more often` : 'Nobody wins more often'}; {better('profitFactor') ? `${better('profitFactor')} have a better profit factor` : 'your profit factor is the best'}.
              {me.o && <> Your next 4 weeks: {m0(me.o.month.mid)} most likely ({Math.round(me.o.month.up * 100)}% chance green).</>}
            </div>
          )}
          <div style={{ overflowX: 'auto', marginTop: 10 }}>
            <table className="tbl tr-tbl">
              <thead><tr><th>#</th><th>Trader</th><th className="r">Trades</th><th className="r">Win rate</th><th className="r">Profit factor</th><th className="r">Per trade</th><th className="r">Avg win / loss</th><th className="r">Last 30 days</th><th className="r">Off-plan</th><th className="r">Next 4 weeks</th><th className="r">Chance green</th></tr></thead>
              <tbody>{rows.map((r, i) => (
                <tr key={r.u.id} className={cls(r.me && 'lb-me')}>
                  <td className="mono">{i + 1}</td>
                  <td><b>{r.u.displayName}</b>{r.me && <span className="tag blue" style={{ marginLeft: 6 }}>You</span>}</td>
                  <td className="r mono">{r.s.count}</td>
                  <td className="r mono">{r.s.winRate.toFixed(0)}%</td>
                  <td className="r mono">{Number.isFinite(r.s.profitFactor) ? r.s.profitFactor.toFixed(2) : '∞'}</td>
                  <td className={cls('r mono', r.s.expectancy >= 0 ? 'pos' : 'neg')}>{m0(r.s.expectancy)}</td>
                  <td className="r mono"><span className="pos">{m0(r.s.avgWin)}</span> / <span className="neg">{m0(-r.s.avgLoss)}</span></td>
                  <td className={cls('r mono', r.p30 >= 0 ? 'pos' : 'neg')}>{m0(r.p30)}</td>
                  <td className="r mono">{r.offPlan.toFixed(0)}%</td>
                  <td className="r mono">{r.o ? <span title={`8 in 10: ${m0(r.o.month.low)} to ${m0(r.o.month.high)}`}>{m0(r.o.month.mid)}</span> : <span className="dim">not enough</span>}</td>
                  <td className="r mono">{r.o ? `${Math.round(r.o.month.up * 100)}%` : '—'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="dim" style={{ fontSize: 12, margin: '8px 0 0' }}>Next 4 weeks = the most likely P/N if each trader's next weeks go like their last 12 (hover for the range). Not a promise.</p>
        </>
      )}
    </Reveal>
  );
}
