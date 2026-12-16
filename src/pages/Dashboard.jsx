import { TradeTrend } from '../components/ProgressCharts.jsx';
import { orderedTrades, progressStats } from '../lib/progress.js';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Eye, EyeOff, Plus, Activity, Crosshair, TrendingUp, CalendarDays, ArrowRight, ShieldCheck } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useApp } from '../store/AppContext.jsx';
import { Money, Seg, Reveal, ChartTip, Field } from '../components/ui.jsx';
import Calendar from '../components/Calendar.jsx';
import ExecutionStats from '../components/ExecutionStats.jsx';
import RangeCheck from '../components/RangeCheck.jsx';
import PremarketCard from '../components/PremarketCard.jsx';
import Board from '../components/Board.jsx';
import { FundedPanel, FundedStrip, ScopeTag } from '../components/Scope.jsx';
import { WeekPlan } from '../components/Insights.jsx';
import { summary, cumulative, real, byDay } from '../lib/stats.js';
import { longDate, today, parseYmd, dayMonth, addDays } from '../lib/dates.js';
import { money } from '../lib/format.js';
import { tradeRecords } from '../lib/records.js';
import ExportRows from '../components/ExportRows.jsx';

const outcomes = ({ count, wins, losses, be }) =>
  [count + (count === 1 ? ' trade' : ' trades'), wins + (wins === 1 ? ' win' : ' wins'),
    losses + (losses === 1 ? ' loss' : ' losses'), ...(be ? [be + ' flat'] : [])].join(' · ');

export default function Dashboard() {
  const { scoped: history, trades: modeTrades, scope, breakEven, openModal, hidePnl, toggleHide, user, updateUser, notify } = useApp();
  const nav = useNavigate();
  const [range,setRange] = useState('All');
  const now = today();
  const trades = useMemo(() => range === 'All' ? history : history.filter(t => t.date <= now && t.date > addDays(now, -parseInt(range,10))), [range,history,now]);
  const s = useMemo(() => summary(trades, breakEven), [trades, breakEven]);
  const curve = useMemo(()=>progressStats(orderedTrades(trades, now),breakEven),[trades,breakEven,now]);
  const cum = useMemo(() => cumulative(trades).map(d => ({ ...d, label:dayMonth(d.date) })), [trades]);
  const ws = addDays(now, -6);
  const week = useMemo(() => summary(history.filter(t => t.date >= ws && t.date <= now), breakEven), [history, now, ws, breakEven]);
  const days = useMemo(() => byDay(history), [history]);
  const first = ws;
  const series = Array.from({ length:7 }, (_,i) => days.get(addDays(first,i))?.pnl ?? null);
  const max = Math.max(1, ...series.map(v => Math.abs(v)));
  const decided = s.wins + s.losses;
  const logged = real(history).length;

  return (
    <Board id="dashboard" className="page tp-dashboard">
      <div className="row between page-head" data-fixed>
        <div><h1 className="page-title row" style={{ gap: 10 }}>Dashboard <ScopeTag /></h1><div className="muted">{longDate(today())}</div></div>
        <div className="row wrap"><button className="btn sm" onClick={()=>nav('/progress?book='+scope)}>Goals &amp; scenarios</button><button className="btn sm" onClick={() => openModal('report')}>Reports</button><button className="btn sm primary" onClick={() => openModal('log')}><Plus size={14} /> Log trade</button></div>
      </div>

      <div className="tp-performance row between wrap" data-blk="perf-head">
        <Seg options={['7D','30D','90D','All']} value={range} onChange={setRange}/>
        <div className="row wrap">
          <button className="btn sm" onClick={toggleHide}>{hidePnl ? <EyeOff size={15}/> : <Eye size={15}/>} {hidePnl ? 'Show' : 'Hide'} P&amp;L</button>
          <ExportRows name="dashboard" data={() => tradeRecords(trades, 'Performance / ' + scope + ' / ' + range, s)} hidden={hidePnl} disabled={!s.count}/>
        </div>
      </div>
      <div data-blk="cum" data-span={8} className="card tp-performance-chart">
        <div className="row between wrap">
          <div className="row"><Activity size={17} className="blue"/><b>Cumulative P&amp;L</b></div>
          <button className="row blue small" onClick={() => nav('/analytics')}>Analytics <ArrowUpRight size={15}/></button>
        </div>
        <div className="tp-chart-total">{hidePnl ? '$•••' : money(s.total)}</div>
        <div className="muted small">{s.count} trades · {cum.length} trading days · {range === 'All' ? 'All time' : 'Last ' + parseInt(range) + ' days'}</div>
        <div className="tp-curve">{cum.length ?
          <ResponsiveContainer>
            <AreaChart data={cum} margin={{top:9,right:13,left:0,bottom:0}}>
              <defs><linearGradient id="tp-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--blue)" stopOpacity=".23"/><stop offset="1" stopColor="var(--blue)" stopOpacity=".01"/></linearGradient></defs>
              <CartesianGrid vertical={false} strokeDasharray="3 4"/>
              <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} tickMargin={9}/>
              <YAxis tickLine={false} axisLine={false} width={51} tickFormatter={v => hidePnl ? '•' : '$' + Intl.NumberFormat('en',{notation:'compact'}).format(v)}/>
              {!hidePnl && <Tooltip content={<ChartTip/>}/>}
              <Area dataKey="cum" name="Net" stroke="var(--blue)" strokeWidth={2.5} fill="url(#tp-fill)" dot={cum.length === 1} animationDuration={350}/>
            </AreaChart>
          </ResponsiveContainer> :
          <div className="tp-zero"><Activity size={24}/>{logged ? 'No trades in this period' : 'Your curve starts with the first trade.'}
            {logged ? <button className="btn sm" onClick={()=>setRange('All')}>Show all time</button> : <button className="btn sm" onClick={()=>openModal('quick')}>Log first trade</button>}
          </div>}
        </div>
      </div>
      <div className="card tp-week" data-blk="week" data-span={4}>
        <div className="row between"><span className="row"><CalendarDays size={16}/> Last 7 days</span><span>{dayMonth(ws)} – {dayMonth(now)}</span></div>
        <div className="tp-chart-total">{hidePnl ? '$•••' : money(week.total)}</div>
        <div className="small">{outcomes(week)}</div>
        <div className="tp-bars">{series.map((v,i) => {
          const date = addDays(ws,i);
          return <button key={date} disabled={date>now} onClick={() => nav('/journal?date='+date)}
            title={dayMonth(date)+(v==null||hidePnl?'':'  '+money(v))}>
            <span><i style={{ height:v==null?0:Math.max(2,Math.abs(v)/max*49)+'%', ...(v<0?{top:'50%',background:'#ff929e'}:{bottom:'50%'}) }}/></span>
            {parseYmd(date).toLocaleDateString('en-US',{weekday:'short'})}
          </button>;
        })}</div>
        <button className="row between tp-week-link" onClick={() => nav('/journal')}>Open journal <ArrowRight size={16}/></button>
      </div>
      <div className="card tp-kpi" data-blk="winrate" data-span={4}>
        <div><span><Crosshair size={16}/> Win rate</span><b>{decided ? s.winRate.toFixed(1)+'%' : '—'}</b><small>{outcomes(s)}</small></div>
        <Ring value={s.winRate}/>
      </div>
      <div className="card tp-kpi" data-blk="rr" data-span={4}>
        <div><span><TrendingUp size={16}/> Average winning R</span><b>{s.avgWinRR != null ? s.avgWinRR.toFixed(2)+'R' : '—'}</b><small>Profit factor {decided ? Number.isFinite(s.profitFactor) ? s.profitFactor.toFixed(2) : '∞' : '—'}</small></div>
      </div>
      <div className="card tp-kpi" data-blk="avgwl" data-span={4}>
        <div><span><ShieldCheck size={16}/> Average per trade</span><b>{s.count ? <Money value={s.expectancy}/> : '—'}</b><small>Win <Money value={s.avgWin} cents={false}/> · Loss <Money value={-s.avgLoss} cents={false}/></small></div>
      </div>
      <div data-blk="hero" className="tp-strip card">
        <div><span title="Largest fall from a previous high in cumulative end-of-day journal P&L">Max daily-close drawdown</span><b>{cum.length ? <Money value={cum.at(-1).maxDD}/> : '—'}</b></div>
        <div><span>Best trade</span><b>{s.count ? <Money value={s.best}/> : '—'}</b></div>
        <div><span>Worst trade</span><b>{s.count ? <Money value={s.worst}/> : '—'}</b></div>
        <div><span>Positive days</span><b>{cum.filter(d=>d.pnl>0).length} / {cum.length}</b></div>
      </div>
      {!!s.count&&<TradeTrend data-blk="results-trend" stats={curve} hidden={hidePnl}/>}
      <PremarketCard data-blk="premarket" />

      {scope === 'funded' ? <FundedPanel data-blk="funded" style={{ marginTop: 22 }} /> : <FundedStrip data-blk="funded-strip" style={{ marginTop: 22 }} />}

      {logged === 0 && (
        <Reveal data-blk="first" className="banner" style={{ marginTop: 22 }}>
          <div className="grow"><b style={{ fontSize: 18 }}>Log your first trade</b><div className="muted">Quick Log takes 5 seconds: symbol, direction, P&amp;L, grade. Press Q anywhere.</div></div>
          <button className="btn primary" onClick={() => openModal('quick')}>Quick log</button>
          <button className="btn" onClick={() => nav('/propfirm')}>Add a prop account</button>
        </Reveal>
      )}

      <>

        <WeekPlan data-blk="weekplan" style={{ marginTop: 14 }} />
      </>

      <div data-blk="range"><RangeCheck /></div>

      {s.count > 0 && <div data-blk="exec"><ExecutionStats trades={trades} be={breakEven} /></div>}

      <Goals data-blk="goals" user={user} updateUser={updateUser} notify={notify} />

      <Reveal data-blk="calendar" className="card">
        <h3>P&amp;L calendar</h3>
        <div className="sub" style={{ marginBottom: 14 }}>Evals and funded accounts kept apart · click a day to see its trades</div>
        <Calendar split trades={modeTrades} onDay={(d) => nav(`/journal?date=${d}`)} />
      </Reveal>
    </Board>
  );
}

function Ring({ value }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <svg width="64" height="64" viewBox="0 0 130 130" style={{ flex: 'none' }}>
      <circle cx="65" cy="65" r={r} stroke="var(--panel3)" strokeWidth="10" fill="none" />
      <motion.circle cx="65" cy="65" r={r} stroke="var(--blue)" strokeWidth="10" fill="none" strokeLinecap="round" transform="rotate(-90 65 65)" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value / 100) }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }} />
      <text x="65" y="72" textAnchor="middle" fill="var(--text)" fontSize="21" fontWeight="700">{value.toFixed(1)}%</text>
    </svg>
  );
}

function Goals({ user, updateUser, notify }) {
  const [edit, setEdit] = useState(false);
  const [g, setG] = useState(user.goals || {});
  const has = Object.values(user.goals || {}).some(Boolean);
  return (
    <Reveal className="card" style={{ marginTop: 14, padding: 28 }}>
      <h2 style={{ margin: 0, fontSize: 30, letterSpacing: '-.03em' }}>What are you trading for?</h2>
      {!edit && !has && <><p className="muted" style={{ maxWidth: 620, fontSize: 16, lineHeight: 1.5 }}>Set a goal for this week, this month, this year and your life, and the reason behind it.</p><button className="btn" onClick={() => setEdit(true)}>Set your goals</button></>}
      {!edit && has && (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', marginTop: 18 }}>
          {['week', 'month', 'year', 'life', 'why'].filter((k) => user.goals[k]).map((k) => <div key={k} className="card" style={{ background: 'var(--panel2)' }}><div className="eyebrow">{k === 'why' ? 'My why' : `This ${k}`}</div><p style={{ marginBottom: 0, lineHeight: 1.5 }}>{user.goals[k]}</p></div>)}
          <button className="btn ghost" onClick={() => setEdit(true)}>Edit goals</button>
        </div>
      )}
      {edit && (
        <div className="fgrid" style={{ marginTop: 18 }}>
          {['week', 'month', 'year', 'life'].map((k) => <Field key={k} label={k === 'life' ? 'Life' : `This ${k}`}><input className="input" value={g[k] || ''} onChange={(e) => setG({ ...g, [k]: e.target.value })} /></Field>)}
          <div style={{ gridColumn: '1/-1' }}><Field label="Why"><textarea className="textarea" value={g.why || ''} onChange={(e) => setG({ ...g, why: e.target.value })} /></Field></div>
          <button className="btn primary" onClick={async () => { await updateUser({ goals: g }); setEdit(false); notify('Goals saved'); }}>Save goals</button>
        </div>
      )}
    </Reveal>
  );
}
