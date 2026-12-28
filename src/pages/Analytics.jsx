import { TradeTrend } from '../components/ProgressCharts.jsx';
import { orderedTrades, progressStats } from '../lib/progress.js';
import { tradeRecords } from '../lib/records.js';
import ExportRows from '../components/ExportRows.jsx';
import { Link } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lightbulb } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell, AreaChart, Area, ReferenceLine } from 'recharts';
import { useApp } from '../store/AppContext.jsx';
import { Money, Reveal, BigTitle, ChartTip, Seg, Empty } from '../components/ui.jsx';
import Calendar from '../components/Calendar.jsx';
import { summary, cumulative, groupBy, byWeekday, byHour, combos, streaks, insights, real } from '../lib/stats.js';
import { dayMonth, addDays, today } from '../lib/dates.js';
import { money, pct } from '../lib/format.js';
import { BarChart3, FileDown, Target as TargetIco, ThumbsUp } from 'lucide-react';
import { LineChart, Line } from 'recharts';
import { improvementPlan, avoidList } from '../lib/coach.js';
import { tradeScore } from '../lib/stats.js';
import { weekStart } from '../lib/dates.js';
import Board from '../components/Board.jsx';
import { ScopeTag, ScopeCompare } from '../components/Scope.jsx';
import { OutlookCard } from '../components/Insights.jsx';

const TABS = ['Overview', 'Coach', 'Performance', 'Time', 'Psychology', 'Insights', 'Risk'];
const G = 'var(--green)', R = 'var(--red)';

export default function Analytics() {
  const { scoped: all, scope, setScope, breakEven, hidePnl, toggleHide, scopeAccounts: accounts, openModal } = useApp();
  const [tab, setTab] = useState('Overview');
  const [range, setRange] = useState('All');
  const [acct, setAcct] = useState('');
  const trades = useMemo(() => {
    const days = { '30D': 30, '90D': 90, YTD: null }[range];
    let t = all;
    if (range === 'YTD') t = t.filter((x) => x.date >= `${today().slice(0, 4)}-01-01`);
    else if (days) t = t.filter((x) => x.date > addDays(today(), -days));
    if (acct) t = t.filter((x) => (x.accounts || []).includes(acct));
    return t;
  }, [all, range, acct]);
  const s = useMemo(() => summary(trades, breakEven), [trades, breakEven]);
  const trend = useMemo(()=>progressStats(orderedTrades(trades,today()),breakEven),[trades,breakEven]);
  const go = (t) => { setTab(t); document.getElementById(`sec-${t}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  if (!real(all).length) return (
    <div className="page">
      {scope === 'funded'
        ? <Empty icon={<BarChart3 />} title="No funded trades yet" action={<button className="btn" onClick={() => setScope('evals')}>Back to Evals</button>}>Trades on a funded (master) account show here. Pick the funded account when you log a trade.</Empty>
        : <Empty icon={<BarChart3 />} title="Nothing to analyse yet">Log a few trades and every chart here fills in. All analytics are free.</Empty>}
    </div>
  );
  const since = range === 'All' ? null : range === 'YTD' ? `${today().slice(0, 4)}-01-01` : addDays(today(), -({ '30D': 30, '90D': 90 }[range]) + 1);

  return (
    <Board id="analytics" className="page">
      <div data-fixed className="page-head row between wrap sticky-head" style={{ gap: 12 }}>
        <div><h1 style={{ margin: 0, fontSize: 26, fontWeight: 600, gap: 10 }} className="row">Analytics <ScopeTag /></h1><div className="muted">{s.count} trades analysed</div></div>
        <Link className="btn sm" to="/quant">Quant Lab</Link>
        <Seg options={TABS} value={tab} onChange={go} size="lg" />
        <div className="row">
          <select className="select" style={{ width: 150, padding: '8px 12px' }} value={acct} onChange={(e) => setAcct(e.target.value)}><option value="">All accounts</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          <Seg options={['30D', '90D', 'YTD', 'All']} value={range} onChange={setRange} />
          <button className="btn sm" onClick={toggleHide}>{hidePnl ? <EyeOff size={14} /> : <Eye size={14} />}</button>
          <ExportRows name="analytics" hidden={hidePnl} disabled={!s.count} data={() => tradeRecords(trades, 'Analytics / ' + scope + ' / ' + range, s)}/>
          <button className="btn sm" onClick={() => openModal('report')} title="Weekly and monthly PDF reports"><FileDown size={14} /> Reports</button>
        </div>
      </div>

      <section id="sec-Overview" style={{ scrollMarginTop: 80 }}>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', marginTop: 24 }}>
          {[['Total P&L', <Money key="t" value={s.total} cents={false} animated />], ['Win Rate', pct(s.winRate)], ['Avg Win RR', s.avgWinRR != null ? `${s.avgWinRR.toFixed(2)}R` : '—'], ['Profit Factor', Number.isFinite(s.profitFactor) ? s.profitFactor.toFixed(2) : '∞'], ['Best Trade', <Money key="b" value={s.best} cents={false} />], ['Worst Trade', <Money key="w" value={s.worst} cents={false} />]].map(([l, v], i) => (
            <Reveal key={l} delay={i * 0.04} className="card stat"><div className="label">{l}</div><div className="val" style={{ fontSize: 30 }}>{v}</div></Reveal>
          ))}
        </div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', marginTop: 14 }}>
          <Reveal className="card"><h3>Cumulative P&amp;L</h3><CumChart trades={trades} /></Reveal>
          <Reveal delay={0.05} className="card"><h3 style={{ marginBottom: 12 }}>P&amp;L Calendar</h3><Calendar trades={trades} /></Reveal>
        </div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', marginTop: 14 }}>
          <ScopeCompare range={since} />
          <OutlookCard />
        </div>
      </section>

      <section id="sec-Coach" style={{ scrollMarginTop: 80 }}>
        <BigTitle tagline="What to fix next, from your own numbers.">Coach</BigTitle>
        <CoachSec trades={trades} be={breakEven} />
      </section>

      <section id="sec-Performance" style={{ scrollMarginTop: 80 }}>
        <TradeTrend stats={trend} hidden={hidePnl} initial="Drawdown"/>
        <BigTitle tagline="What you trade, and which setups pay.">Performance</BigTitle>
        <Performance trades={trades} be={breakEven} />
      </section>

      <section id="sec-Time" style={{ scrollMarginTop: 80 }}>
        <BigTitle tagline="When you trade best.">Time</BigTitle>
        <TimeSec trades={trades} be={breakEven} />
      </section>

      <section id="sec-Psychology" style={{ scrollMarginTop: 80 }}>
        <BigTitle tagline="How your head shows up in the numbers.">Psychology</BigTitle>
        <Psych trades={trades} be={breakEven} />
      </section>

      <section id="sec-Insights" style={{ scrollMarginTop: 80 }}>
        <BigTitle tagline="What the data is telling you.">Insights</BigTitle>
        <Reveal className="card col" style={{ gap: 14, position: 'relative', zIndex: 1 }}>
          {insights(trades, breakEven).map((x, i) => (
            <motion.div key={i} initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }} className="row" style={{ alignItems: 'flex-start', gap: 12, fontSize: 16, lineHeight: 1.5 }}>
              <Lightbulb size={18} style={{ color: 'var(--gold)', flex: 'none', marginTop: 3 }} />{x}
            </motion.div>
          ))}
        </Reveal>
      </section>

      <section id="sec-Risk" style={{ scrollMarginTop: 80 }}>
        <BigTitle tagline="How much you give back, and how fast.">Risk</BigTitle>
        <Risk trades={trades} be={breakEven} />
      </section>
    </Board>
  );
}

function CumChart({ trades, dd }) {
  const { hidePnl } = useApp();
  const data = cumulative(trades).map((d) => ({ ...d, label: dayMonth(d.date) }));
  return (
    <div style={{ height: 300, marginTop: 10 }}>
      <ResponsiveContainer>
        <AreaChart data={data}>
          <defs><linearGradient id={dd ? 'ddg' : 'cug'} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={dd ? R : G} stopOpacity=".3" /><stop offset="1" stopColor={dd ? R : G} stopOpacity="0" /></linearGradient></defs>
          <CartesianGrid strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={30} />
          <YAxis tickLine={false} axisLine={false} width={60} tickFormatter={(v) => (hidePnl ? '•' : `$${v}`)} />
          <Tooltip content={<ChartTip />} />
          <Area type="monotone" dataKey={dd ? 'dd' : 'cum'} name={dd ? 'Drawdown' : 'Cumulative'} stroke={dd ? R : G} strokeWidth={2} fill={`url(#${dd ? 'ddg' : 'cug'})`} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function Bars({ data, dataKey = 'pnl', name = 'P&L', height = 260, fmt, layout }) {
  const { hidePnl } = useApp();
  const f = fmt || ((v) => (hidePnl ? '$•••' : money(v, { cents: false })));
  if (!data.length) return <div className="empty" style={{ padding: 40 }}>Not enough data</div>;
  const vertical = layout === 'vertical';
  return (
    <div style={{ height: vertical ? Math.max(160, data.length * 38) : height, marginTop: 10 }}>
      <ResponsiveContainer>
        <BarChart data={data} layout={vertical ? 'vertical' : 'horizontal'} margin={{ left: vertical ? 20 : 0 }}>
          <CartesianGrid strokeDasharray="3 4" vertical={vertical} horizontal={!vertical} />
          {vertical ? <><XAxis type="number" tickLine={false} axisLine={false} tickFormatter={f} /><YAxis type="category" dataKey="key" tickLine={false} axisLine={false} width={150} /></> : <><XAxis dataKey="key" tickLine={false} axisLine={false} /><YAxis tickLine={false} axisLine={false} width={60} tickFormatter={f} /></>}
          <Tooltip cursor={{ fill: 'var(--hover)' }} content={<ChartTip fmt={f} />} />
          <ReferenceLine {...(vertical ? { x: 0 } : { y: 0 })} stroke="var(--line2)" />
          <Bar dataKey={dataKey} name={name} radius={vertical ? [0, 6, 6, 0] : [6, 6, 0, 0]} animationDuration={900}>
            {data.map((d, i) => <Cell key={i} fill={(d.pnl ?? d[dataKey]) >= 0 ? G : R} fillOpacity={dataKey !== 'count' && d.count < 5 ? 0.45 : 1} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const grade = (wr, n) => (n < 3 ? '—' : wr >= 65 ? 'A' : wr >= 55 ? 'B' : wr >= 45 ? 'C' : wr >= 35 ? 'D' : 'F');

function Performance({ trades, be }) {
  const cmb = combos(trades, be).slice(0, 8);
  const strat = groupBy(trades, (t) => t.playbook, be).sort((a, b) => b.winRate - a.winRate);
  const sym = groupBy(trades, (t) => t.symbol, be).sort((a, b) => b.pnl - a.pnl);
  const dir = groupBy(trades, (t) => (t.direction === 'short' ? 'Short' : 'Long'), be);
  return (
    <div style={{ position: 'relative', zIndex: 1 }}>
      <Reveal className="card">
        <h3>Combos that pay</h3><div className="sub">Trades with all of these chips: your win rate and what each one makes. Faded: fewer than 5 trades.</div>
        <div className="col" style={{ gap: 8, marginTop: 16 }}>
          {cmb.length ? cmb.map((c, i) => (
            <motion.div key={c.key} initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: c.count < 5 ? 0.5 : 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.04 }} className="row" style={{ padding: '10px 14px', background: 'var(--panel2)', borderRadius: 12 }}>
              <span className="grow">{c.key.split(' + ').map((k) => <span key={k} className="tag" style={{ marginRight: 6 }}>{k}</span>)}</span>
              <span className="muted" style={{ width: 90 }}>{c.count} trades</span>
              <span style={{ width: 70 }}>{c.winRate.toFixed(0)}%</span>
              <b style={{ width: 100, textAlign: 'right' }}><Money value={c.pnl} cents={false} /></b>
            </motion.div>
          )) : <p className="muted">Tag confluences and confirmations on your trades to see which combinations pay.</p>}
        </div>
      </Reveal>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', marginTop: 14 }}>
        <Reveal className="card"><h3>Win rate by strategy</h3><div className="sub">The strategies you wrote down: bar = win rate, colour = money</div><Bars data={strat} dataKey="winRate" name="Win rate" fmt={(v) => `${Math.round(v)}%`} layout="vertical" /></Reveal>
        <Reveal delay={0.05} className="card">
          <h3>Playbook report card</h3><div className="sub">Each setup graded on its win rate</div>
          <div className="col" style={{ gap: 8, marginTop: 16 }}>
            {strat.length ? strat.map((p) => (
              <div key={p.key} className="row" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
                <span className="grade-badge" style={{ width: 36, height: 36, fontSize: 16, background: { A: 'var(--green)', B: 'var(--blue)', C: 'var(--gold)', D: '#f97316', F: 'var(--red)' }[grade(p.winRate, p.count)] || 'var(--panel3)', color: grade(p.winRate, p.count) === '—' ? undefined : '#fff' }}>{grade(p.winRate, p.count)}</span>
                <b className="grow">{p.key}</b><span className="muted">{p.count} trades · {p.winRate.toFixed(0)}%</span><b style={{ width: 90, textAlign: 'right' }}><Money value={p.pnl} cents={false} /></b>
              </div>
            )) : <p className="muted">Pick a playbook when you log trades.</p>}
          </div>
        </Reveal>
        <Reveal className="card"><h3>P&amp;L by symbol</h3><Bars data={sym} layout="vertical" /></Reveal>
        <Reveal delay={0.05} className="card"><h3>Long vs short</h3>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', marginTop: 16 }}>
            {['Long', 'Short'].map((k) => { const d = dir.find((x) => x.key === k) || { count: 0, pnl: 0, winRate: 0 }; return <div key={k} className="card" style={{ background: 'var(--panel2)' }}><div className="muted">{k}</div><div style={{ fontSize: 30, fontWeight: 700, margin: '8px 0' }}><Money value={d.pnl} cents={false} /></div><div className="muted">{d.count} trades · {d.winRate.toFixed(0)}% win</div></div>; })}
          </div>
        </Reveal>
      </div>
    </div>
  );
}

function TimeSec({ trades, be }) {
  const sess = ['Asia', 'London', 'NY AM', 'NY PM'].map((k) => groupBy(trades, (t) => t.session, be).find((g) => g.key === k) || { key: k, pnl: 0, count: 0, winRate: 0 });
  return (
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', position: 'relative', zIndex: 1 }}>
      <Reveal className="card"><h3>By weekday</h3><Bars data={byWeekday(trades, be)} /></Reveal>
      <Reveal delay={0.05} className="card"><h3>By session</h3><Bars data={sess} /></Reveal>
      <Reveal className="card" style={{ gridColumn: '1/-1' }}><h3>By entry hour</h3><div className="sub">Uses the entry time on each trade</div><Bars data={byHour(trades, be)} /></Reveal>
    </div>
  );
}

function Psych({ trades, be }) {
  const neg = groupBy(trades, (t) => t.emotionsNeg, be).sort((a, b) => a.pnl - b.pnl);
  const pos = groupBy(trades, (t) => t.emotionsPos, be).sort((a, b) => b.pnl - a.pnl);
  const plan = groupBy(trades, (t) => (t.followedPlan === false ? 'Broke my plan' : 'Followed my plan'), be);
  const rev = groupBy(trades, (t) => t.postLoss || 'No revenge trade', be);
  const gr = ['A+', 'A', 'B', 'C', 'F'].map((g) => groupBy(trades, (t) => t.grade, be).find((x) => x.key === g) || { key: g, pnl: 0, count: 0 });
  return (
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', position: 'relative', zIndex: 1 }}>
      <Reveal className="card"><h3>Negative emotions</h3><div className="sub">What each feeling has cost you</div><Bars data={neg} layout="vertical" /></Reveal>
      <Reveal delay={0.05} className="card"><h3>Positive emotions</h3><div className="sub">What discipline has paid</div><Bars data={pos} layout="vertical" /></Reveal>
      <Reveal className="card"><h3>Life and your trading</h3><div className="sub">Plan vs no plan, revenge vs clean</div>
        <div className="col" style={{ gap: 10, marginTop: 14 }}>
          {[...plan, ...rev].map((g) => <div key={g.key} className="row between" style={{ padding: '10px 14px', background: 'var(--panel2)', borderRadius: 12 }}><span>{g.key}</span><span className="muted">{g.count} · {g.winRate.toFixed(0)}% · avg <Money value={g.avg} cents={false} /></span><b><Money value={g.pnl} cents={false} /></b></div>)}
        </div>
      </Reveal>
      <Reveal delay={0.05} className="card"><h3>P&amp;L by grade</h3><div className="sub">Do your A+ trades actually pay more?</div><Bars data={gr} /></Reveal>
    </div>
  );
}

function Risk({ trades, be }) {
  const ts = real(trades);
  const cum = cumulative(trades);
  const maxDD = cum.length ? Math.min(...cum.map((d) => d.dd)) : 0;
  const st = streaks(trades, be);
  const days = cum.map((d) => d.pnl);
  const rBuckets = ['≤-1R', '-1–0R', '0–1R', '1–2R', '2–3R', '3R+'].map((k) => ({ key: k, count: 0 }));
  for (const t of ts) if (Number.isFinite(t.realizedRR)) { const r = t.realizedRR; rBuckets[r <= -1 ? 0 : r < 0 ? 1 : r < 1 ? 2 : r < 2 ? 3 : r < 3 ? 4 : 5].count++; }
  const avg = (k) => { const v = ts.map((t) => t[k]).filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  return (
    <div style={{ position: 'relative', zIndex: 1 }}>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
        {[['Max drawdown', <Money key="m" value={maxDD} cents={false} />], ['Worst day', <Money key="d" value={days.length ? Math.min(...days) : 0} cents={false} />], ['Best day', <Money key="b" value={days.length ? Math.max(...days) : 0} cents={false} />], ['Win / loss streak', `${st.maxWin} / ${st.maxLoss}`], ['Avg MAE / MFE', avg('mae') != null ? `$${avg('mae').toFixed(0)} / $${(avg('mfe') || 0).toFixed(0)}` : '—']].map(([l, v], i) => (
          <Reveal key={l} delay={i * 0.04} className="card stat"><div className="label">{l}</div><div className="val" style={{ fontSize: 26 }}>{v}</div></Reveal>
        ))}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', marginTop: 14 }}>
        <Reveal className="card"><h3>Drawdown from peak</h3><CumChart trades={trades} dd /></Reveal>
        <Reveal delay={0.05} className="card"><h3>R distribution</h3><div className="sub">Realized R on each trade</div><Bars data={rBuckets.map((b, i) => ({ ...b, pnl: i < 2 ? -1 : 1 }))} dataKey="count" name="Trades" fmt={(v) => v} /></Reveal>
      </div>
    </div>
  );
}

function CoachSec({ trades, be }) {
  const plan = improvementPlan(trades, { be });
  const avoid = avoidList(trades, { be }).filter((a) => a.source === 'data');
  const ts = real(trades);
  // weekly discipline trend
  const weeks = new Map();
  for (const t of ts) { const k = weekStart(t.date); const w = weeks.get(k) || { s: 0, n: 0, pnl: 0 }; w.s += tradeScore(t).score; w.n++; w.pnl += t.pnl || 0; weeks.set(k, w); }
  const trend = [...weeks.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, w]) => ({ key: dayMonth(k), score: Math.round(w.s / w.n), pnl: Math.round(w.pnl) }));
  // what happens on the trade right after an emotional trade
  const sorted = ts.slice().sort((a, b) => (a.date + (a.entryTime || '')).localeCompare(b.date + (b.entryTime || '')));
  let afterNeg = 0, afterNegN = 0;
  sorted.forEach((t, i) => { if (i && (sorted[i - 1].emotionsNeg || []).length) { afterNeg += t.pnl || 0; afterNegN++; } });
  const avgAll = ts.length ? ts.reduce((a, t) => a + (t.pnl || 0), 0) / ts.length : 0;
  return (
    <div style={{ position: 'relative', zIndex: 1 }}>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
        {[['Discipline score', `${plan.discipline}/100`], ['On-plan trades', `${plan.planRate.toFixed(0)}%`], ['Trades with notes', `${plan.journaled.toFixed(0)}%`], ['Next trade after an emotional one', afterNegN ? <Money key="a" value={afterNeg / afterNegN} cents={false} /> : '—']].map(([l, v], i) => (
          <Reveal key={l} delay={i * 0.04} className="card stat"><div className="label">{l}</div><div className="val" style={{ fontSize: 28 }}>{v}</div>{l.startsWith('Next') && afterNegN > 0 && <div className="foot">avg, vs <Money value={avgAll} cents={false} /> overall</div>}</Reveal>
        ))}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', marginTop: 14 }}>
        <Reveal className="card">
          <h3 className="row"><TargetIco size={16} /> Your 3 focus areas</h3>
          <div className="col" style={{ gap: 10, marginTop: 14 }}>
            {plan.focus.map((f, i) => (
              <div key={f.title} className="row" style={{ alignItems: 'flex-start', gap: 12, padding: 12, borderRadius: 12, background: 'rgba(248,113,113,.06)', border: '1px solid rgba(248,113,113,.2)' }}>
                <b className="neg" style={{ fontSize: 18 }}>{i + 1}</b><div><b>{f.title}</b><div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{f.detail}</div></div>
              </div>
            ))}
          </div>
          {plan.strengths.length > 0 && <>
            <h3 className="row" style={{ marginTop: 20 }}><ThumbsUp size={16} /> Keep doing</h3>
            <div className="col" style={{ gap: 8, marginTop: 10 }}>{plan.strengths.map((st) => <div key={st.text}><b className="pos">{st.text}</b><div className="muted" style={{ fontSize: 13 }}>{st.why}</div></div>)}</div>
          </>}
        </Reveal>
        <Reveal delay={0.05} className="card">
          <h3>Discipline trend</h3><div className="sub">Average trade score per week (plan, grade, notes, emotions)</div>
          <div style={{ height: 240, marginTop: 10 }}>
            {trend.length > 1 ? (
              <ResponsiveContainer>
                <LineChart data={trend}>
                  <CartesianGrid strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="key" tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 100]} tickLine={false} axisLine={false} width={36} />
                  <Tooltip content={<ChartTip fmt={(v) => v} />} />
                  <ReferenceLine y={70} stroke="#4ade8055" strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="score" name="Discipline" stroke="#a78bfa" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : <div className="empty" style={{ padding: 40 }}>Needs two weeks of trades</div>}
          </div>
        </Reveal>
      </div>
      <Reveal className="card" style={{ marginTop: 14 }}>
        <h3>What's costing you</h3><div className="sub">Each item is backed by your trades. These also appear in the Coach panel's "Don't do next" list.</div>
        {avoid.length ? <Bars data={avoid.slice(0, 8).map((a) => ({ key: a.text.replace(/^Don't /, '').slice(0, 40), pnl: Math.round(a.cost || 0), count: 9 }))} layout="vertical" /> : <p className="muted">Nothing stands out yet. Keep tagging emotions, plan and grade on every trade.</p>}
      </Reveal>
    </div>
  );
}
