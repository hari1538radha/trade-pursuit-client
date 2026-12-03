import { useEffect, useMemo, useState } from 'react';
import { Trophy, CalendarClock, Crown, Info } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { Seg, Reveal } from '../components/ui.jsx';
import { cls, kfmt } from '../lib/format.js';

/** 🇮🇳 from "IN" */
export const flag = (cc) => (/^[A-Z]{2}$/i.test(cc || '') ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : '');
const RANK_COLORS = ['#e0a31b', '#9aa3b2', '#e0731b'];
const dur = (m) => (m == null ? '—' : m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

/** Funded (master) account standings across every user and admin */
export default function Leaderboard() {
  const { api, notify, usdInr } = useApp();
  const [q, setQ] = useState({ period: 'all', size: 0, firm: '' });
  const [cur, setCur] = useState('USD');
  const [by, setBy] = useState('profit');
  const [d, setD] = useState(null);
  useEffect(() => { api.leaderboard.get({ period: q.period, size: q.size || undefined, firm: q.firm || undefined }).then(setD).catch((e) => { notify(e.message); setD({ rows: [], sizes: [], firms: [], records: {} }); }); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const m = (usd, { sign = true, cents = true } = {}) => {
    if (usd == null || !Number.isFinite(usd)) return '—';
    const v = cur === 'INR' ? usd * usdInr : usd;
    const s = Math.abs(v).toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: cents && cur === 'USD' ? 2 : 0, maximumFractionDigits: cents && cur === 'USD' ? 2 : 0 });
    return `${v < 0 ? '-' : sign && v > 0 ? '+' : ''}${cur === 'INR' ? '₹' : '$'}${s}`;
  };
  const rows = useMemo(() => [...(d?.rows || [])].sort((a, b) => (by === 'rewards' ? b.rewards - a.rewards || b.profit - a.profit : b.profit - a.profit)), [d, by]);
  const top = rows.slice(0, 3);
  const r = d?.records || {};

  return (
    <div className="page lb">
      <div className="lb-head">
        <div>
          <h1 className="row" style={{ margin: 0, fontSize: 26, fontWeight: 600, gap: 10 }}><Trophy size={24} className="gold" /> Leaderboard</h1>
          <div className="muted row" style={{ gap: 8, marginTop: 6 }}><span className="live-dot" /> Funded (master) account standings for everyone on Trade Pursuit</div>
        </div>
        <div className="lb-filters">
          <label>Currency</label><Seg options={['USD', 'INR']} value={cur} onChange={setCur} />
          <label>Period</label><Seg options={[{ value: 'week', label: '7 days' }, { value: 'month', label: 'This month' }, { value: 'all', label: 'All time' }]} value={q.period} onChange={(period) => setQ({ ...q, period })} />
          {(d?.sizes || []).length > 1 && <><label>Account size</label><Seg options={[...d.sizes.map((s) => ({ value: s, label: kfmt(s).toLowerCase() })), { value: 0, label: 'All' }]} value={q.size} onChange={(size) => setQ({ ...q, size })} /></>}
          {(d?.firms || []).length > 1 && <select className="select" style={{ width: 'auto', padding: '7px 12px' }} value={q.firm} onChange={(e) => setQ({ ...q, firm: e.target.value })} aria-label="Firm"><option value="">All firms</option>{d.firms.map((f) => <option key={f}>{f}</option>)}</select>}
        </div>
      </div>

      {!d ? <p className="muted" style={{ marginTop: 24 }}>Loading…</p> : !rows.length ? (
        <Reveal className="card" style={{ marginTop: 24, textAlign: 'center', padding: 34 }}>
          <Trophy size={30} className="gold" /><h3>No funded trades {q.period === 'all' ? 'yet' : 'in this period'}</h3>
          <p className="muted">Trades logged on a funded account show up here for everyone.</p>
        </Reveal>
      ) : (
        <>
          <div className="eyebrow lb-sec">Top traders</div>
          <div className="lb-top">
            {top.map((x, i) => (
              <div key={x.user} className={cls('lb-card', x.me && 'me')}>
                <div className="lb-card-top">
                  <span className="lb-rank" style={{ color: RANK_COLORS[i] }}>{i + 1}</span>
                  <div className="lb-name grow min0">{x.name} <span className="lb-flag">{flag(x.country)}</span>{x.me && <span className="tag blue">You</span>}</div>
                  <Ring value={x.winRatio} />
                </div>
                <div className={cls('lb-big', (by === 'rewards' ? x.rewards : x.profit) >= 0 ? '' : 'neg')}>{by === 'rewards' ? m(x.rewards, { sign: false }) : m(x.profit)}</div>
                <div className={cls('lb-pct', x.profitPct >= 0 ? 'pos' : 'neg')}>{by === 'rewards' ? `${x.rewardsCount} payout${x.rewardsCount === 1 ? '' : 's'}` : `${x.profitPct >= 0 ? '+' : ''}${x.profitPct.toFixed(2)}%`}</div>
                <div className="muted" style={{ fontSize: 14, marginTop: 6 }}>{x.trades} Trades · {x.winRatio.toFixed(0)}% win ratio</div>
              </div>
            ))}
          </div>

          <div className="eyebrow lb-sec">Notable records <span className="dim" style={{ textTransform: 'none', letterSpacing: 0 }}>· all time</span></div>
          <div className="lb-records">
            {[
              ['Highest total rewards', r.totalRewards, (v) => m(v, { sign: false })],
              ['Longest master account', r.longestMaster, (v) => `${v} days`],
              ['Highest single reward', r.biggestReward, (v) => m(v, { sign: false })],
              ['Most rewards', r.rewardsCount, (v) => v],
            ].map(([l, rec, f]) => (
              <div key={l} className="lb-rec">
                <span className="muted">{l}</span>
                <b>{rec ? f(rec.value) : '—'}</b>
                <span className="lb-who">{rec ? <>{flag(rec.country) || <Crown size={14} />} {rec.name}{rec.me && <span className="tag blue">You</span>}</> : 'No one yet'}</span>
              </div>
            ))}
          </div>

          <div className="row between lb-sec" style={{ alignItems: 'center' }}>
            <span className="eyebrow">Full ranking</span>
            <Seg options={[{ value: 'profit', label: 'Profit' }, { value: 'rewards', label: 'Rewards' }]} value={by} onChange={setBy} />
          </div>
          <div className="card lb-table" style={{ padding: 0 }}>
            <div style={{ overflowX: 'auto' }}>
              <table className="tbl tr-tbl">
                {by === 'profit' ? (
                  <>
                    <thead><tr><th>Rank</th><th>Trader</th><th>Country</th><th className="r">Profit</th><th className="r">Profit %</th><th className="r">Win ratio</th><th>Pair</th><th className="r">Avg win</th><th className="r">Avg loss</th><th className="r">Avg duration</th><th className="r">Trades</th><th className="r">Loss streak</th></tr></thead>
                    <tbody>{rows.map((x, i) => (
                      <tr key={x.user} className={cls(x.me && 'lb-me')}>
                        <td><b style={{ color: RANK_COLORS[i] }}>{i + 1}</b></td>
                        <td><b>{x.name}</b>{x.me && <span className="tag blue" style={{ marginLeft: 6 }}>You</span>}</td>
                        <td className="lb-flag">{flag(x.country) || '—'}</td>
                        <td className={cls('r mono', x.profit >= 0 ? 'pos' : 'neg')}>{m(x.profit)}</td>
                        <td className={cls('r mono', x.profitPct >= 0 ? 'pos' : 'neg')}>{x.profitPct >= 0 ? '+' : ''}{x.profitPct.toFixed(2)}%</td>
                        <td className="r mono">{x.winRatio.toFixed(1)}%</td>
                        <td>{x.pair ? <span className="lb-pair">{x.pair}</span> : '—'}</td>
                        <td className="r mono pos">{m(x.avgWin, { sign: false })}</td>
                        <td className="r mono neg">{m(x.avgLoss)}</td>
                        <td className="r mono"><span className="row" style={{ gap: 5, justifyContent: 'flex-end' }}><CalendarClock size={13} className="muted" /> {dur(x.avgMinutes)}</span></td>
                        <td className="r mono">{x.trades}</td>
                        <td className="r mono">{x.lossStreak}</td>
                      </tr>
                    ))}</tbody>
                  </>
                ) : (
                  <>
                    <thead><tr><th>Rank</th><th>Trader</th><th>Country</th><th className="r">Rewards</th><th className="r">Payouts</th><th className="r">Biggest</th><th className="r">Funded accounts</th><th className="r">Master days</th><th className="r">Profit</th></tr></thead>
                    <tbody>{rows.map((x, i) => (
                      <tr key={x.user} className={cls(x.me && 'lb-me')}>
                        <td><b style={{ color: RANK_COLORS[i] }}>{i + 1}</b></td>
                        <td><b>{x.name}</b>{x.me && <span className="tag blue" style={{ marginLeft: 6 }}>You</span>}</td>
                        <td className="lb-flag">{flag(x.country) || '—'}</td>
                        <td className="r mono pos">{m(x.rewards, { sign: false })}</td>
                        <td className="r mono">{x.rewardsCount}</td>
                        <td className="r mono">{m(x.biggestReward, { sign: false })}</td>
                        <td className="r mono">{x.accounts}</td>
                        <td className="r mono">{x.masterDays}</td>
                        <td className={cls('r mono', x.profit >= 0 ? 'pos' : 'neg')}>{m(x.profit)}</td>
                      </tr>
                    ))}</tbody>
                  </>
                )}
              </table>
            </div>
          </div>
          <p className="dim row" style={{ gap: 6, fontSize: 12.5, marginTop: 10 }}><Info size={13} /> Self-reported journal numbers. Profit counts a copied trade on each funded account it was placed on. Rewards are payouts logged on funded accounts. Set your country in Settings → Profile.</p>
        </>
      )}
    </div>
  );
}

function Ring({ value }) {
  const r = 38, c = 2 * Math.PI * r;
  return (
    <svg width="96" height="96" viewBox="0 0 96 96" className="lb-ring" aria-label={`Win ratio ${value.toFixed(0)}%`}>
      <circle cx="48" cy="48" r={r} stroke="var(--panel3)" strokeWidth="8" fill="none" />
      <circle cx="48" cy="48" r={r} stroke="#c2414b" strokeWidth="8" fill="none" strokeLinecap="round" transform="rotate(-90 48 48)" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, value) / 100)} />
      <text x="48" y="54" textAnchor="middle" fill="var(--text)" fontSize="17" fontWeight="700">{value.toFixed(0)}%</text>
    </svg>
  );
}
