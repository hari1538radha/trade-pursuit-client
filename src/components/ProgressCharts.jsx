import { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { dayMonth } from '../lib/dates.js';
import { Seg } from './ui.jsx';

const fmt = Object.fromEntries(
  ['INR', 'USD'].map((c) => [
    c,
    new Intl.NumberFormat(c === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: c,
      maximumFractionDigits: 2,
    }),
  ]),
);
export const cash = (n, c = 'USD') => (n == null ? '—' : fmt[c].format(n));
export const percent = (n) => (n == null ? '—' : n.toFixed(1) + '%');
const tick = { fontSize: 11, fill: 'var(--muted)' };
const panel = {
  background: 'var(--panel)',
  border: '1px solid var(--line)',
  borderRadius: 12,
  fontSize: 12,
  color: 'var(--text)',
};
const axis = { axisLine: false, tickLine: false, tick };
const unit = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export function Ring({ value, label, caption, tone = 'var(--blue)', display }) {
  return (
    <div className="pr-ring">
      <svg viewBox="0 0 100 100" role="img" aria-label={label + ' ' + (display || percent(value))}>
        <circle cx="50" cy="50" r="42" fill="none" stroke="var(--panel3)" strokeWidth="9" />
        {value > 0 && (
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke={tone}
            strokeWidth="9"
            strokeLinecap="round"
            transform="rotate(-90 50 50)"
            pathLength="100"
            strokeDasharray={Math.min(value, 100) + ' 100'}
          />
        )}
        <text x="50" y="56" textAnchor="middle" fill="var(--text)" fontWeight="680" fontSize="16">
          {display ?? percent(value)}
        </text>
      </svg>
      <div>
        <strong>{label}</strong>
        <small>{caption}</small>
      </div>
    </div>
  );
}
export function TradeTrend({ stats, currency = 'USD', hidden = false, initial = 'Win rate' }) {
  const [selected, set] = useState(initial);
  const metric = hidden ? 'Win rate' : selected;
  const rate = metric === 'Win rate',
    key = rate ? 'rate' : metric === 'Net P&L' ? 'net' : 'drawdown';
  const stroke = rate ? 'var(--blue)' : key === 'net' ? 'var(--green)' : 'var(--red)';
  const last = stats.series.at(-1)?.[key];
  const format = rate ? percent : (n) => cash(n, currency);
  return (
    <div className="card pr-chart">
      <div className="row wrap between">
        <div>
          <div className="eyebrow">{rate ? 'Rolling win rate' : metric + ' · ' + currency}</div>
          <strong className="pr-value">{format(last)}</strong>
        </div>
        {!hidden && <Seg options={['Win rate', 'Net P&L', 'Drawdown']} value={metric} onChange={set} />}
      </div>
      <p className="muted small">
        {rate
          ? 'Last 20 trades at each point, or all available so far. Flat trades are excluded from the rate.'
          : key === 'net'
            ? 'Cumulative result at each recorded trade.'
            : 'Decline from the highest cumulative result, starting at zero.'}
      </p>
      {stats.count ? (
        <div className="pr-plot" role="img" aria-label={metric + ' across ' + stats.count + ' closed trades'}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={stats.series} margin={{ top: 10, right: 16, bottom: 4, left: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 5" stroke="var(--line)" />
              <XAxis dataKey="index" {...axis} minTickGap={30} tickFormatter={(i) => '#' + i} />
              <YAxis
                {...axis}
                width={50}
                domain={rate ? [0, 100] : ['auto', 'auto']}
                tickFormatter={(v) => (rate ? v + '%' : unit.format(v))}
              />
              <Tooltip
                contentStyle={panel}
                labelFormatter={(i, payload) =>
                  '#' + i + ' · ' + (payload?.[0] ? dayMonth(payload[0].payload.date) : '')
                }
                formatter={(v) => [format(v), metric]}
              />
              {rate && <ReferenceLine y={50} stroke="var(--dim)" strokeDasharray="4 4" />}
              <Area
                type="linear"
                dataKey={key}
                dot={stats.count < 4}
                stroke={stroke}
                strokeWidth={2.5}
                fill={stroke}
                fillOpacity={0.09}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="pr-empty">Log a completed trade to start the chart.</p>
      )}
    </div>
  );
}
export function ScenarioChart({ model, goal, currency }) {
  return (
    <div className="pr-plot" role="img" aria-label={'Simulated net results in ' + currency}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={model.path} margin={{ top: 10, right: 14, left: 0, bottom: 4 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 5" stroke="var(--line)" />
          <XAxis dataKey="step" {...axis} minTickGap={28} tickFormatter={(i) => (i ? '+' + i : 'Now')} />
          <YAxis width={54} {...axis} domain={['auto', 'auto']} tickFormatter={(v) => unit.format(v)} />
          <Tooltip
            contentStyle={panel}
            labelFormatter={(i) => (i ? 'After ' + i + ' trades' : 'Current net')}
            formatter={(v) => cash(v, currency)}
          />
          {goal != null && (
            <ReferenceLine
              y={goal}
              stroke="var(--muted)"
              strokeDasharray="5 4"
              label={{ value: 'Goal', position: 'insideTopLeft', fill: 'var(--muted)' }}
            />
          )}
          {[
            ['high', 'Upside', 'green'],
            ['median', 'Median', 'blue'],
            ['low', 'Downside', 'red'],
            ['pace', 'Current pace', 'muted'],
          ].map(([key, label, tone]) => (
            <Line
              key={key}
              dataKey={key}
              name={label}
              strokeDasharray={key === 'pace' ? '4 4' : undefined}
              dot={false}
              stroke={'var(--' + tone + ')'}
              strokeWidth={key === 'median' ? 2.8 : 1.8}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
export function Breakdown({ rows, currency, hidden, initial = 'Symbol' }) {
  const [by, choose] = useState(initial);
  const groups = new Map();
  for (const t of rows) {
    const key =
      by === 'Symbol'
        ? t.symbol
        : by === 'Setup'
          ? t.playbook
          : t.followedPlan === true
            ? 'Followed'
            : t.followedPlan === false
              ? 'Off plan'
              : '';
    const name = key || 'Unspecified';
    const g = groups.get(name) || { name, total: 0, n: 0 };
    g.total += t.pnl;
    g.n++;
    groups.set(name, g);
  }
  const items = [...groups.values()].sort((a, b) => b.n - a.n).slice(0, 8);
  const max = Math.max(1, ...items.map((x) => Math.abs(x.total)));
  if (!items.length || hidden) return null;
  return (
    <div className="card pr-chart">
      <div className="row wrap between">
        <b>Net by {by.toLowerCase()}</b>
        <Seg options={['Symbol', 'Setup', 'Plan']} value={by} onChange={choose} />
      </div>
      <p className="muted small">Up to eight groups by trade count · {currency}</p>
      {items.map((x) => (
        <div className="pr-break" key={x.name}>
          <span>
            {x.name} <small>({x.n})</small>
          </span>
          <div>
            <i
              style={{
                width: (Math.abs(x.total) / max) * 50 + '%',
                background: x.total < 0 ? 'var(--red)' : 'var(--green)',
                [x.total < 0 ? 'right' : 'left']: '50%',
              }}
            />
          </div>
          <b>{cash(x.total, currency)}</b>
        </div>
      ))}
    </div>
  );
}
