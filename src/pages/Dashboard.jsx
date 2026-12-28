import { TradeTrend } from '../components/ProgressCharts.jsx';
import { orderedTrades, progressStats } from '../lib/progress.js';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Eye,
  EyeOff,
  Plus,
  Activity,
  Crosshair,
  TrendingUp,
  CalendarDays,
  ArrowRight,
  Wallet,
  Sparkles,
  Sun,
  Moon,
  Sunrise,
  ChartNoAxesCombined,
  Scale,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { useApp } from '../store/AppContext.jsx';
import { Money, Seg, Reveal, ChartTip, Field, SymbolIcon } from '../components/ui.jsx';
import Calendar from '../components/Calendar.jsx';
import ExecutionStats from '../components/ExecutionStats.jsx';
import RangeCheck from '../components/RangeCheck.jsx';
import PremarketCard from '../components/PremarketCard.jsx';
import Board from '../components/Board.jsx';
import { FundedPanel, FundedStrip, ScopeTag } from '../components/Scope.jsx';
import { WeekPlan } from '../components/Insights.jsx';
import { cumulative, real, byDay, groupBy } from '../lib/stats.js';
import { longDate, today, parseYmd, dayMonth, addDays } from '../lib/dates.js';
import { money } from '../lib/format.js';
import { tradeRecords } from '../lib/records.js';
import ExportRows from '../components/ExportRows.jsx';
import { signals } from '../quant/engine.js';

function Spark({ data }) {
  if (data.length < 2) return null;
  const lo = Math.min(...data),
    span = Math.max(...data) - lo || 1;
  return (
    <svg className="a-spark" viewBox="0 0 110 40" preserveAspectRatio="none" aria-hidden="true">
      <polyline
        points={data
          .map((y, i) => [(i * 108) / (data.length - 1) + 1, 36 - (32 * (y - lo)) / span].join(','))
          .join(' ')}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
function Overview({ s, rows, hidden, be, query }) {
  let net = 0,
    wins = 0,
    losses = 0,
    pos = 0,
    neg = 0;
  const points = rows
    .map((t, i) => {
      net += t.pnl;
      if (t.pnl > be) {
        wins++;
        pos += t.pnl;
      }
      if (t.pnl < -be) {
        losses++;
        neg -= t.pnl;
      }
      return [net, wins + losses ? wins / (wins + losses) : null, neg ? pos / neg : null, net / (i + 1)];
    })
    .slice(-24);
  const cash = (v) => (!rows.length ? '—' : hidden ? '•••' : money(v, { sign: false }));
  const items = [
    ['Net P&L', cash(s.total), rows.length + ' trades', Wallet, 'curve'],
    [
      'Win rate',
      s.wins + s.losses ? s.winRate.toFixed(1) + '%' : '—',
      s.wins + 'W · ' + s.losses + 'L',
      Crosshair,
      'confidence',
    ],
    [
      'Profit factor',
      !s.wins && !s.losses ? '—' : s.losses ? s.profitFactor.toFixed(2) : '∞',
      'Gains / losses',
      Scale,
      'payoff',
    ],
    ['Expectancy', cash(s.expectancy), 'Per trade', TrendingUp, 'rolling'],
  ];
  return (
    <div className="a-metrics">
      {items.map(([k, v, h, I, id], i) => (
        <Link
          to={'/quant/' + id + query}
          className="card a-metric"
          key={k}
          style={{ '--tone': ['var(--q-violet)', 'var(--q-cyan)', 'var(--q-pink)', 'var(--q-mint)'][i] }}
        >
          <div>
            <i>
              <I size={16} />
            </i>
            {k}
            <ArrowUpRight size={14} />
          </div>
          <b>{v}</b>
          <span>{h}</span>
          {!(hidden && (i === 0 || i === 3)) && (
            <Spark data={points.map((a) => a[i]).filter(Number.isFinite)} />
          )}
        </Link>
      ))}
    </div>
  );
}
function Mix({ s, series, ws, hidden }) {
  const nav = useNavigate();
  const mx = Math.max(1, ...series.map(Math.abs));
  const w = (100 * s.wins) / (s.count || 1),
    l = (100 * s.losses) / (s.count || 1);
  return (
    <div className="card a-mix">
      <div className="a-title">
        <h3>Trade outcomes</h3>
        <small>{s.count} total</small>
      </div>
      <div className="a-share">
        <div
          className="a-ring"
          style={{
            background: s.count
              ? 'conic-gradient(var(--q-cyan) ' +
                w +
                '%, var(--q-pink) ' +
                w +
                '% ' +
                (w + l) +
                '%, var(--q-violet) 0)'
              : 'var(--panel3)',
          }}
        >
          <div>
            <strong>{s.wins + s.losses ? s.winRate.toFixed(1) + '%' : '—'}</strong>
            <span>Win rate</span>
          </div>
        </div>
        <div>
          {[
            ['Wins', s.wins, 'cyan'],
            ['Losses', s.losses, 'pink'],
            ['Flat', s.be, 'violet'],
          ].map(([k, v, t]) => (
            <div key={k}>
              <i style={{ background: 'var(--q-' + t + ')' }} />
              {k}
              <b>{v}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="a-7">
        <span>Last 7 days</span>
        <b>
          {!hidden &&
            money(
              series.reduce((n, x) => n + (x || 0), 0),
              { cents: false },
            )}
        </b>
      </div>
      <div className="a-days">
        {series.map((x, i) => {
          const date = addDays(ws, i);
          return (
            <button
              key={date}
              title={dayMonth(date) + (x == null || hidden ? '' : ' · ' + money(x))}
              onClick={() => nav('/journal?date=' + date)}
            >
              <span>
                {!hidden && x != null && (
                  <i
                    style={{
                      height: Math.max(2, (Math.abs(x) / mx) * 47) + '%',
                      ...(x < 0 ? { top: '50%', background: 'var(--q-pink)' } : { bottom: '50%' }),
                    }}
                  />
                )}
              </span>
              {parseYmd(date).toLocaleDateString('en-US', { weekday: 'short' })}
            </button>
          );
        })}
      </div>
    </div>
  );
}
function Focus({ rows, be, hidden, query, s }) {
  const count = rows.filter((t) => signals(t).length).length;
  const groups = groupBy(rows, signals, be)
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);
  const on = rows.filter((t) => t.followedPlan === true && !t.ruleBreak?.trim()),
    off = rows.filter((t) => t.followedPlan === false || t.ruleBreak?.trim());
  const positive = rows.filter((t) => t.pnl > 0),
    best = positive.reduce((n, t) => Math.max(n, t.pnl), 0);
  const cn = rows.length;
  return (
    <div className="a-focus">
      <div className="card a-tags">
        <div className="a-title">
          <h3>Confluences</h3>
          <Link to={'/quant/signals' + query} aria-label="Study confluences">
            <ArrowUpRight size={17} />
          </Link>
        </div>
        <small>
          {count} of {cn} entries tagged
        </small>
        {groups.length ? (
          groups.map(({ key, count }, i) => (
            <Link
              key={key}
              to={'/quant/pairs' + query + '&signal=' + encodeURIComponent(key)}
              style={{ '--tone': ['var(--q-violet)', 'var(--q-cyan)', 'var(--q-pink)', 'var(--q-gold)'][i] }}
            >
              <span>
                {key}
                <b>{count}</b>
              </span>
              <i>
                <b style={{ width: (100 * count) / cn + '%' }} />
              </i>
            </Link>
          ))
        ) : (
          <p className="muted">Mark structure, liquidity and entry signals in the advanced log.</p>
        )}
      </div>
      <div className="card a-insights">
        <div className="a-title">
          <h3>
            <Sparkles size={16} />
            Review notes
          </h3>
          <Link to={'/quant' + query} aria-label="Open Quant Lab">
            <ArrowUpRight size={17} />
          </Link>
        </div>
        <Link to={'/quant/discipline' + query}>
          <span>Plan discipline</span>
          <b>
            {on.length + off.length ? Math.round((100 * on.length) / (on.length + off.length)) + '%' : '—'}
          </b>
          <i>
            <b style={{ width: (100 * on.length) / (on.length + off.length || 1) + '%' }} />
          </i>
        </Link>
        <p>
          {off.length
            ? off.length + ' off-plan ' + (off.length === 1 ? 'entry' : 'entries') + ' in this period.'
            : 'No off-plan trades recorded.'}
        </p>
        {best > 0 && !hidden ? (
          <Link className="a-note" to={'/quant/concentration' + query}>
            Without the best trade, net P&amp;L would be <b>{money(s.total - best)}</b>.
          </Link>
        ) : (
          <Link className="a-note" to={'/quant/sequence' + query}>
            Review entries after a loss →
          </Link>
        )}
      </div>
    </div>
  );
}
export default function Dashboard() {
  const {
    api,
    scoped: history,
    trades: modeTrades,
    scope,
    breakEven,
    openModal,
    hidePnl,
    toggleHide,
    user,
    updateUser,
    notify,
  } = useApp();
  const nav = useNavigate();
  const [range, setRange] = useState('All'),
    [metric, setMetric] = useState('Net P&L');
  const now = today(),
    ws = addDays(now, -6);
  const trades = useMemo(
    () =>
      orderedTrades(
        range === 'All' ? history : history.filter((t) => t.date > addDays(now, -parseInt(range, 10))),
        now,
      ),
    [history, range, now],
  );
  const s = useMemo(() => progressStats(trades, breakEven), [trades, breakEven]),
    curve = s;
  const cum = useMemo(() => cumulative(trades).map((d) => ({ ...d, label: dayMonth(d.date) })), [trades]);
  const days = useMemo(() => byDay(history), [history]);
  const series = Array.from({ length: 7 }, (_, i) => days.get(addDays(ws, i))?.pnl ?? null);
  const logged = real(history).length,
    query = '?range=' + range;
  const hour = new Date().getHours(),
    Greeting = hour < 12 ? Sunrise : hour < 18 ? Sun : Moon;
  const name = user.displayName?.trim().split(' ')[0] || user.username;
  const key = metric === 'Net P&L' ? 'cum' : 'dd',
    color = key === 'cum' ? 'var(--q-violet)' : 'var(--q-pink)';
  return (
    <Board id="dashboard" className="page tp-dashboard a-home">
      <div className="a-top" data-fixed>
        <div>
          <h1>
            <Greeting size={25} /> Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, {name}
          </h1>
          <div>
            {longDate(now)} <ScopeTag />
          </div>
        </div>
        <div className="a-act">
          {api.demo && <small className="a-sample">Sample trades</small>}
          <label className="a-date">
            <CalendarDays size={15} />
            <select aria-label="Dashboard range" value={range} onChange={(e) => setRange(e.target.value)}>
              {['7D', '30D', '90D', 'All'].map((x) => (
                <option key={x} value={x}>
                  {x === 'All' ? 'All time' : 'Last ' + parseInt(x) + ' days'}
                </option>
              ))}
            </select>
          </label>
          <button className="btn sm" aria-label={hidePnl ? 'Show P&L' : 'Hide P&L'} onClick={toggleHide}>
            {hidePnl ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
          <button className="btn sm primary" onClick={() => openModal('log')}>
            <Plus size={16} /> Log trade
          </button>
        </div>
      </div>
      <Overview data-blk="overview" s={s} rows={trades} hidden={hidePnl} be={breakEven} query={query} />
      <div className="card a-curve" data-blk="cum" data-span={8}>
        <div className="a-title">
          <h3>Performance</h3>
          <Seg options={['Net P&L', 'Drawdown']} value={metric} onChange={setMetric} />
        </div>
        <div className="a-total">
          {hidePnl ? '•••' : money(cum.at(-1)?.[key] || 0)} <small>{cum.length} trading days</small>
        </div>
        <div className="tp-curve">
          {cum.length && !hidePnl ? (
            <ResponsiveContainer>
              <AreaChart data={cum} margin={{ top: 10, bottom: 0, right: 14, left: -5 }}>
                <defs>
                  <linearGradient id="a-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={color} stopOpacity=".35" />
                    <stop offset="1" stopColor={color} stopOpacity=".015" />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <ReferenceLine y={0} stroke="var(--line2)" />
                <XAxis
                  tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                  tickMargin={9}
                />
                <YAxis
                  tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={60}
                  tickFormatter={(v) =>
                    Intl.NumberFormat('en', {
                      notation: 'compact',
                      style: 'currency',
                      currency: 'USD',
                      maximumFractionDigits: 1,
                    }).format(v)
                  }
                />
                <Tooltip content={<ChartTip />} />
                <Area
                  type="monotone"
                  dataKey={key}
                  name={metric}
                  stroke={color}
                  strokeWidth={2.5}
                  fill="url(#a-fill)"
                  dot={cum.length === 1}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="tp-zero">
              <Activity size={26} />
              {hidePnl
                ? 'Performance is hidden'
                : logged
                  ? 'No entries in this period'
                  : 'Log a closed trade to start tracking performance.'}
              <button
                className="btn sm"
                onClick={() => (hidePnl ? toggleHide() : logged ? setRange('All') : openModal('log'))}
              >
                {hidePnl ? 'Reveal P&L' : logged ? 'Show all time' : 'Log first trade'}
              </button>
            </div>
          )}
        </div>
      </div>
      <Mix s={s} series={series} ws={ws} hidden={hidePnl} data-blk="week" data-span={4} />
      <div className="card a-recent" data-blk="recent" data-span={6}>
        <div className="a-title">
          <h3>Recent trades</h3>
          <Link to="/journal">
            View all <ArrowRight size={14} />
          </Link>
        </div>
        {trades
          .slice(-5)
          .reverse()
          .map((t) => (
            <button key={t.id} onClick={() => openModal('log', { trade: t })}>
              <SymbolIcon symbol={t.symbol} />
              <b>{t.symbol}</b>
              <span>{dayMonth(t.date)}</span>
              <span className={'a-side ' + t.direction}>{t.direction}</span>
              <strong className={t.pnl < 0 ? 'neg' : t.pnl > 0 ? 'pos' : ''}>
                {hidePnl ? '•••' : money(t.pnl)}
              </strong>
            </button>
          ))}
        {!trades.length && <p className="muted">Your five latest trades will appear here.</p>}
      </div>
      <Focus
        data-blk="focus"
        data-span={6}
        rows={trades}
        s={s}
        be={breakEven}
        hidden={hidePnl}
        query={query}
      />
      <div className="a-resources" data-blk="perf-head">
        <Link to={'/quant' + query}>
          <ChartNoAxesCombined size={16} />
          Quant Lab
        </Link>
        <Link to={'/progress?book=' + scope}>Goals &amp; scenarios</Link>
        <button onClick={() => openModal('report')}>Reports</button>
        <ExportRows
          name="dashboard"
          data={() => tradeRecords(trades, 'Performance / ' + scope + ' / ' + range, s)}
          hidden={hidePnl}
          disabled={!s.count}
        />
      </div>
      <div data-blk="hero" className="tp-strip card">
        <div>
          <span title="Largest fall from a previous high in cumulative end-of-day journal P&L">
            Max daily-close drawdown
          </span>
          <b>{cum.length ? <Money value={cum.at(-1).maxDD} /> : '—'}</b>
        </div>
        <div>
          <span>Best trade</span>
          <b>{s.count ? <Money value={s.best} /> : '—'}</b>
        </div>
        <div>
          <span>Worst trade</span>
          <b>{s.count ? <Money value={s.worst} /> : '—'}</b>
        </div>
        <div>
          <span>Positive days</span>
          <b>
            {cum.filter((d) => d.pnl > 0).length} / {cum.length}
          </b>
        </div>
      </div>
      {!!s.count && <TradeTrend data-blk="results-trend" stats={curve} hidden={hidePnl} />}
      <PremarketCard data-blk="premarket" />

      {scope === 'funded' ? (
        <FundedPanel data-blk="funded" style={{ marginTop: 22 }} />
      ) : (
        <FundedStrip data-blk="funded-strip" style={{ marginTop: 22 }} />
      )}

      {logged === 0 && (
        <Reveal data-blk="first" className="banner" style={{ marginTop: 22 }}>
          <div className="grow">
            <b style={{ fontSize: 18 }}>Log your first trade</b>
            <div className="muted">
              Quick Log takes 5 seconds: symbol, direction, P&amp;L, grade. Press Q anywhere.
            </div>
          </div>
          <button className="btn primary" onClick={() => openModal('quick')}>
            Quick log
          </button>
          <button className="btn" onClick={() => nav('/propfirm')}>
            Add a prop account
          </button>
        </Reveal>
      )}

      <>
        <WeekPlan data-blk="weekplan" style={{ marginTop: 14 }} />
      </>

      <div data-blk="range">
        <RangeCheck />
      </div>

      {s.count > 0 && (
        <div data-blk="exec">
          <ExecutionStats trades={trades} be={breakEven} />
        </div>
      )}

      <Goals data-blk="goals" user={user} updateUser={updateUser} notify={notify} />

      <Reveal data-blk="calendar" className="card">
        <h3>P&amp;L calendar</h3>
        <div className="sub" style={{ marginBottom: 14 }}>
          Evals and funded accounts kept apart · click a day to see its trades
        </div>
        <Calendar split trades={modeTrades} onDay={(d) => nav(`/journal?date=${d}`)} />
      </Reveal>
    </Board>
  );
}

function Goals({ user, updateUser, notify }) {
  const [edit, setEdit] = useState(false);
  const [g, setG] = useState(user.goals || {});
  const has = Object.values(user.goals || {}).some(Boolean);
  return (
    <Reveal className="card" style={{ marginTop: 14, padding: 28 }}>
      <h2 style={{ margin: 0, fontSize: 30, letterSpacing: '-.03em' }}>What are you trading for?</h2>
      {!edit && !has && (
        <>
          <p className="muted" style={{ maxWidth: 620, fontSize: 16, lineHeight: 1.5 }}>
            Set a goal for this week, this month, this year and your life, and the reason behind it.
          </p>
          <button className="btn" onClick={() => setEdit(true)}>
            Set your goals
          </button>
        </>
      )}
      {!edit && has && (
        <div
          className="grid"
          style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', marginTop: 18 }}
        >
          {['week', 'month', 'year', 'life', 'why']
            .filter((k) => user.goals[k])
            .map((k) => (
              <div key={k} className="card" style={{ background: 'var(--panel2)' }}>
                <div className="eyebrow">{k === 'why' ? 'My why' : `This ${k}`}</div>
                <p style={{ marginBottom: 0, lineHeight: 1.5 }}>{user.goals[k]}</p>
              </div>
            ))}
          <button className="btn ghost" onClick={() => setEdit(true)}>
            Edit goals
          </button>
        </div>
      )}
      {edit && (
        <div className="fgrid" style={{ marginTop: 18 }}>
          {['week', 'month', 'year', 'life'].map((k) => (
            <Field key={k} label={k === 'life' ? 'Life' : `This ${k}`}>
              <input
                className="input"
                value={g[k] || ''}
                onChange={(e) => setG({ ...g, [k]: e.target.value })}
              />
            </Field>
          ))}
          <div style={{ gridColumn: '1/-1' }}>
            <Field label="Why">
              <textarea
                className="textarea"
                value={g.why || ''}
                onChange={(e) => setG({ ...g, why: e.target.value })}
              />
            </Field>
          </div>
          <button
            className="btn primary"
            onClick={async () => {
              await updateUser({ goals: g });
              setEdit(false);
              notify('Goals saved');
            }}
          >
            Save goals
          </button>
        </div>
      )}
    </Reveal>
  );
}
