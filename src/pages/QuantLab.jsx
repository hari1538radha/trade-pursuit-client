import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Activity,
  SlidersHorizontal,
  Search,
  Eye,
  EyeOff,
  ShieldCheck,
  Layers,
  Crosshair,
  X,
  BookOpen,
  FlaskConical,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { useApp } from '../store/AppContext.jsx';
import { Seg } from '../components/ui.jsx';
import ExportRows from '../components/ExportRows.jsx';
import { today, addDays, WEEKDAYS } from '../lib/dates.js';
import { orderedTrades } from '../lib/progress.js';
import { isDerivative } from '../lib/contracts.js';
import { study, signals, stats } from '../quant/engine.js';
import { collections, studies } from '../quant/catalog.js';

const groups = Object.keys(collections);
const icons = [Activity, ShieldCheck, Layers, Crosshair];
const books = { evals: 'Evals', funded: 'Funded', IN: 'India F&O', US: 'US F&O' };
const colors = ['var(--q-violet)', 'var(--q-cyan)', 'var(--q-pink)', 'var(--q-gold)'];
const choices = (arr) =>
  arr.map((x) => (
    <option key={x} value={x}>
      {x}
    </option>
  ));
const unique = (arr) => [...new Set(arr.filter(Boolean))].sort();
function select(label, current, items, onChange) {
  return (
    <label className="q-control">
      {label}
      <select className="select" value={current} onChange={(e) => onChange(e.target.value)}>
        {items}
      </select>
    </label>
  );
}
function Directory({ url }) {
  const [q, set] = useState(''),
    [category, choose] = useState('All');
  const hit = studies.filter(
    (p) =>
      (category === 'All' || category === p.group) &&
      (p.title + ' ' + p.hint + ' ' + p.group).toLowerCase().includes(q.toLowerCase().trim()),
  );
  return (
    <>
      <div className="q-discover">
        <div className="q-tabs">
          {['All', ...groups].map((k) => (
            <button
              key={k}
              className={'btn sm ' + (k === category ? 'primary' : 'ghost')}
              aria-pressed={k === category}
              onClick={() => choose(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <label className="q-search">
          <Search size={16} />
          <input
            type="search"
            value={q}
            placeholder="Find a study"
            aria-label="Find a study"
            onChange={(e) => set(e.target.value)}
          />
        </label>
      </div>
      {!hit.length && (
        <p className="muted">
          No matching studies.{' '}
          <button
            className="blue"
            onClick={() => {
              set('');
              choose('All');
            }}
          >
            Clear search
          </button>
        </p>
      )}
      {groups.map((k, i) => {
        const list = hit.filter((t) => t.group === k),
          Icon = icons[i];
        return (
          list.length > 0 && (
            <section className="q-shelf" key={k} style={{ '--tone': colors[i] }}>
              <h2>
                <Icon size={20} />
                {k}
                <small>{list.length}</small>
              </h2>
              <div>
                {list.map((p) => (
                  <Link key={p.id} className="card q-tile" to={url(p.to)}>
                    <b>
                      {p.title}
                      <ArrowUpRight size={15} />
                    </b>
                    <span>{p.hint}</span>
                  </Link>
                ))}
              </div>
            </section>
          )
        );
      })}
    </>
  );
}
export default function QuantLab() {
  const {
    scoped,
    scope,
    setScope,
    mode,
    inScope,
    trades,
    indiaTrades,
    usTrades,
    breakEven,
    hidePnl,
    toggleHide,
    openModal,
  } = useApp();
  const [search, set] = useSearchParams(),
    { slug } = useParams(),
    page = studies.find((p) => p.id === slug);
  const param = (k) => search.get(k) || '';
  const book = Object.hasOwn(books, param('book')) ? param('book') : scope,
    cur = book === 'IN' ? 'INR' : 'USD',
    be = book === 'IN' ? 0 : breakEven;
  const now = today(),
    range = ['7D', '30D', '90D'].includes(param('range')) ? param('range') : 'All';
  const source = useMemo(
    () =>
      orderedTrades(
        book === 'IN'
          ? indiaTrades.filter(isDerivative)
          : book === 'US'
            ? usTrades
            : book === scope
              ? scoped
              : trades.filter((t) => inScope(t, book)),
        now,
      ),
    [scoped, scope, book, indiaTrades, usTrades, trades, inScope, now],
  );
  const update = (k, v) => {
    const p = new URLSearchParams(search);
    if (k === 'book') {
      ['symbol', 'session', 'signal', 'side', 'account'].forEach((x) => p.delete(x));
    }
    if (v) p.set(k, v);
    else p.delete(k);
    set(p, { replace: true });
  };
  const url = (to) => to + (search.size ? '?' + search : '');
  const subset = useMemo(() => {
    const from = range === 'All' ? '' : addDays(now, 1 - parseInt(range));
    return source.filter(
      (t) =>
        t.date >= from &&
        (!param('symbol') || t.symbol === param('symbol')) &&
        (!param('session') || t.session === param('session')) &&
        (!param('side') || t.direction === param('side')) &&
        (!param('signal') || signals(t).includes(param('signal'))) &&
        (!param('plan') || (t.followedPlan === true && !t.ruleBreak?.trim())),
    );
  }, [source, range, now, search]);
  const filter = (label, k, values) =>
    select(
      label,
      param(k),
      [
        <option key="" value="">
          All
        </option>,
        ...choices(unique([...values, param(k)])),
      ],
      (v) => update(k, v),
    );
  const amount = new Intl.NumberFormat(cur === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency: cur,
    maximumFractionDigits: 2,
  });
  const fmt = (v, type) =>
    v == null
      ? '—'
      : type === '$'
        ? hidePnl
          ? '•••'
          : amount.format(v)
        : type === 's'
          ? String(v)
          : type === 'n'
            ? String(v)
            : v.toFixed(type === '%' ? 1 : 2) + (type === '%' ? '%' : type === 'r' ? 'R' : '');
  const s = stats(subset, be),
    idx = studies.indexOf(page);
  const filters = !!(
    param('symbol') ||
    param('side') ||
    param('session') ||
    param('signal') ||
    param('plan') ||
    param('range')
  );
  const toJournal = book === 'US' || book === 'IN' ? '/derivatives?market=' + book : '/journal';
  return (
    <div className="page q-lab">
      <div className="q-head">
        <div>
          {page && (
            <Link to={url('/quant')} className="q-back">
              <ArrowLeft size={14} /> Quant Lab <span>/</span> {page.group}
            </Link>
          )}
          <h1 className="page-title">{page?.title || 'Quant Lab'}</h1>
          <p>{page?.hint || studies.length + ' studies for your journal. Choose a question to explore.'}</p>
        </div>
        <div className="q-actions">
          {page && (
            <>
              <Link
                className="icon-btn"
                aria-label="Previous study"
                to={url(studies[(idx + studies.length - 1) % studies.length].to)}
              >
                <ArrowLeft size={16} />
              </Link>
              <Link
                className="icon-btn"
                aria-label="Next study"
                to={url(studies[(idx + 1) % studies.length].to)}
              >
                <ArrowRight size={16} />
              </Link>
            </>
          )}
          <button className="icon-btn" aria-label={hidePnl ? 'Show P&L' : 'Hide P&L'} onClick={toggleHide}>
            {hidePnl ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
          <Link className="btn sm" to={toJournal}>
            <BookOpen size={16} />
            Journal
          </Link>
        </div>
      </div>
      <div className="q-filters card">
        <div className="q-form">
          {select(
            'Book',
            book,
            Object.entries(books).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            )),
            (v) => {
              if (v === 'evals' || v === 'funded') setScope(v);
              update('book', v);
            },
          )}
          {filter(
            'Instrument',
            'symbol',
            source.map((t) => t.symbol),
          )}
          {filter(
            'Session',
            'session',
            source.map((t) => t.session),
          )}
          {filter('Side', 'side', ['long', 'short'])}
          {filter('Signal', 'signal', source.flatMap(signals))}
          <label className="q-check">
            <input
              type="checkbox"
              checked={!!param('plan')}
              onChange={(e) => update('plan', e.target.checked ? '1' : '')}
            />{' '}
            On plan
          </label>
          {filters && (
            <button className="blue small" onClick={() => set({ book })}>
              Reset
            </button>
          )}
          <Seg
            options={['7D', '30D', '90D', 'All']}
            value={range}
            onChange={(v) => update('range', v === 'All' ? '' : v)}
          />
        </div>
        <div className="q-sample">
          <span>
            {mode} · {cur}
          </span>
          <b>{s.count} trades</b>
          <span>Avg {fmt(s.avg, '$')}</span>
          <span>Wins {fmt(s.rate, '%')}</span>
          <span>{s.d} decided</span>
          <span>{subset.length ? subset[0].date + ' → ' + subset.at(-1).date : 'No matches'}</span>
        </div>
      </div>
      {!page ? (
        <Directory url={url} />
      ) : !s.count ? (
        <div className="card q-empty">
          <FlaskConical />
          <b>No completed trades in this selection</b>
          {filters ? (
            <button className="btn" onClick={() => set({ book })}>
              Reset filters
            </button>
          ) : (
            <Link className="btn" to={toJournal}>
              Open journal
            </Link>
          )}
        </div>
      ) : (
        <Results
          key={mode + book + slug + search.toString()}
          id={slug}
          title={page.title}
          rows={subset}
          be={be}
          fmt={fmt}
          cur={cur}
          hidden={hidePnl}
          book={book}
          mode={mode}
          openModal={openModal}
        />
      )}
    </div>
  );
}
function Results({ rows, id, title, be, fmt, cur, hidden, book, mode, openModal }) {
  const navigate = useNavigate();
  const [params, set] = useState({ window: 10, horizon: 20, minimum: 1, limit: 100, cost: 1, split: 70 });
  const [sort, order] = useState(null),
    [drill, inspect] = useState(null),
    [count, more] = useState(24);
  function change(k, v) {
    set((prev) => ({ ...prev, [k]: Number(v) }));
    inspect(null);
    more(24);
  }
  const option = (k, label, values) => select(label, params[k], choices(values), (v) => change(k, v));
  const v = useMemo(() => study(id, rows, { be, ...params }), [rows, id, be, params]);
  const min = v.names.includes('With n') || v.names[0] === 'Group';
  const control =
    id === 'rolling' || id === 'volatility'
      ? option('window', 'Window', [5, 10, 20, 30, 50])
      : id === 'paths'
        ? option('horizon', 'Days', [5, 10, 20, 40, 60])
        : id === 'split'
          ? option('split', 'Training %', [50, 60, 70, 80])
          : min
            ? option('minimum', 'Minimum trades', [1, 3, 5, 10, 20, 50])
            : null;
  const k = id === 'limits' ? 'limit' : id === 'friction' ? 'cost' : null;
  const filtered = v.rows.map((r, i) => ({ r, i })).filter(({ r }) => !min || r[2] >= params.minimum);
  if (id === 'distribution') filtered.sort((x, y) => x.r[0] - y.r[0]);
  const list = filtered.slice();
  if (sort)
    list.sort((a, b) => {
      const x = a.r[sort.index],
        y = b.r[sort.index];
      return x == null
        ? 1
        : y == null
          ? -1
          : sort.dir * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y)));
    });
  const value = (x, j) => fmt(x, v.types[j]);
  const metric = v.metric;
  const extremes = filtered
    .filter(({ r }) => Number.isFinite(r[metric]))
    .sort((a, b) => a.r[metric] - b.r[metric]);
  const last = filtered.at(-1)?.r;
  const report = () => ({
    title,
    columns: v.names.map((name, j) => name + ({ $: ' (' + cur + ')', '%': ' (%)' }[v.types[j]] || '')),
    summary: [
      books[book],
      mode,
      cur,
      rows.length + ' trades',
      rows[0].date + ' to ' + rows.at(-1).date,
      ...(k ? [k + ' ' + params[k]] : []),
      ...(min ? ['min ' + params.minimum] : []),
    ],
    rows: list.map((x) => x.r),
  });
  const selected = drill == null ? null : v.members?.[drill];
  return (
    <>
      <div className="q-results">
        <section className="card q-plot">
          <div className="q-plot-head">
            <h3>
              <Activity size={16} /> {v.names[metric]}
            </h3>
            {control}
            {k && (
              <label className="q-control">
                {k === 'limit' ? 'Daily loss cap' : 'Extra cost'} ({cur})
                <input
                  className="input"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={params[k] || ''}
                  onChange={(e) => change(k, Math.min(1e9, Math.max(0, +e.target.value)))}
                />
              </label>
            )}
          </div>
          {k && params[k] < 0.01 ? (
            <div className="q-empty">Enter an amount of at least 0.01</div>
          ) : !filtered.length ? (
            <div className="q-empty">
              <SlidersHorizontal />
              <b>{v.rows.length ? 'Lower the minimum sample' : 'This study needs more data'}</b>
              <span>{v.note}</span>
            </div>
          ) : hidden && v.types.includes('$') ? (
            <div className="q-empty">
              <EyeOff />
              Show P&amp;L to reveal the plot.
            </div>
          ) : v.chart === 'line' ? (
            <Curve {...{ v, filtered, value }} />
          ) : v.chart === 'heat' ? (
            <Heat {...{ filtered, inspect, value }} />
          ) : (
            <Bars {...{ filtered, v, value, inspect }} />
          )}
        </section>
        <section className="card q-read">
          <h3>
            <FlaskConical size={17} /> Reading the results
          </h3>
          {extremes.length > 0 && !(k && params[k] < 0.01) && (
            <div className="q-highlight">
              {[
                [
                  v.chart === 'line' ? 'Last point' : 'Highest',
                  v.chart === 'line' ? last : extremes.at(-1).r,
                ],
                ['Lowest', extremes[0].r],
              ].map(([label, r]) => (
                <div key={label}>
                  <small>{label}</small>
                  <b>{value(r[metric], metric)}</b>
                  <span>
                    {value(r[0], 0)}
                    {min && ' · n = ' + r[2]}
                  </span>
                </div>
              ))}
            </div>
          )}
          <p>{v.note}</p>
          {min && filtered.some(({ r }) => r[2] < 5) && (
            <div className="q-caution">
              Some groups have fewer than five trades. Raise the minimum to compare larger samples.
            </div>
          )}
          {rows.length < 30 && (
            <div className="q-caution">
              Small sample · {rows.length} entries. Treat differences as exploratory.
            </div>
          )}
          <small>
            Win rates exclude flat trades within ±{fmt(be, '$')}. A dash means the value is unavailable.
          </small>
        </section>
      </div>
      {selected && (
        <section className="card q-drill">
          <div className="row between">
            <h3>
              {value(v.rows[drill][0], 0)} · {selected.length} trades
            </h3>
            <button aria-label="Close details" onClick={() => inspect(null)}>
              <X size={18} />
            </button>
          </div>
          <div>
            {selected.map((t, i) => (
              <button
                key={t.id || i}
                onClick={() =>
                  book === 'US' || book === 'IN'
                    ? navigate('/derivatives?market=' + book + '&edit=' + encodeURIComponent(t.id))
                    : openModal('log', { trade: rows.find((row) => row.id === t.id) })
                }
              >
                <span>
                  {t.date} {t.entryTime}
                </span>
                <b>{t.symbol}</b>
                <span>{t.playbook}</span>
                <strong>{fmt(t.pnl, '$')}</strong>
              </button>
            ))}
          </div>
        </section>
      )}
      {!!list.length && !(k && params[k] < 0.01) && (
        <section className="card q-table">
          <div className="q-plot-head">
            <h3>
              Breakdown <small>{list.length}</small>
            </h3>
            <ExportRows name={'quant-' + id} data={report} hidden={hidden} />
          </div>
          <div className="q-scroll">
            <table>
              <thead>
                <tr>
                  {v.names.map((x, j) => (
                    <th key={x}>
                      <button onClick={() => order({ index: j, dir: sort?.index === j ? -sort.dir : -1 })}>
                        {x}
                        {sort?.index === j ? sort.dir === 1 ? ' ↑' : ' ↓' : <ChevronDown size={12} />}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.slice(0, count).map(({ r, i }) => (
                  <tr key={i}>
                    {r.map((x, j) => (
                      <td key={j}>
                        {!j && v.members ? (
                          <button
                            className="blue"
                            onClick={() => {
                              inspect(i);
                              requestAnimationFrame(() =>
                                document.querySelector('.q-drill')?.scrollIntoView({ block: 'center' }),
                              );
                            }}
                          >
                            {value(x, j)} <ArrowUpRight size={12} />
                          </button>
                        ) : (
                          value(x, j)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {count < list.length && (
            <button className="btn sm" onClick={() => more(count + 50)}>
              Show more
            </button>
          )}
        </section>
      )}
    </>
  );
}
function Curve({ v, filtered, value }) {
  const keys = [v.metric, ...(v.extra || [])];
  const data = filtered.map(({ r }) => Object.fromEntries(r.map((x, i) => ['k' + i, x])));
  return (
    <>
      <div className="q-legend">
        {keys.map((j, i) => (
          <span key={j} style={{ '--tone': colors[i] }}>
            {v.names[j]}
          </span>
        ))}
      </div>
      <div style={{ height: 245 }}>
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ left: 0, right: 12, top: 12 }}>
            <defs>
              <linearGradient id="q-area" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="var(--q-violet)" stopOpacity=".3" />
                <stop offset="100%" stopColor="var(--q-violet)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
              dataKey="k0"
              axisLine={false}
              tickLine={false}
              minTickGap={40}
            />
            <YAxis
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(x) => Intl.NumberFormat('en', { notation: 'compact' }).format(x)}
              width={50}
            />
            <ReferenceLine y={0} stroke="var(--line2)" />
            <Tooltip
              contentStyle={{ background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 10 }}
              formatter={(x, name) => [value(x, v.names.indexOf(name)), name]}
            />
            {keys.map((j, i) => (
              <Area
                type="linear"
                isAnimationActive={false}
                key={j}
                dataKey={'k' + j}
                name={v.names[j]}
                strokeWidth={i ? 1.5 : 2.3}
                stroke={colors[i]}
                fill={i ? 'none' : 'url(#q-area)'}
                dot={data.length < 2}
                strokeDasharray={i ? '4 4' : undefined}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
function Bars({ v, filtered, value, inspect }) {
  const j = v.metric,
    m = filtered.reduce((max, x) => Math.max(max, Math.abs(x.r[j] || 0)), 0.01);
  return (
    <div className="q-bars">
      {filtered.map(({ r, i }) => {
        const x = r[j];
        return (
          <button key={i} disabled={!v.members} onClick={() => inspect(i)}>
            <span>{value(r[0], 0)}</span>
            <i>
              <b
                style={{
                  width: (Math.abs(x) / m) * 50 + '%',
                  ...(x < 0 ? { right: '50%', background: 'var(--q-pink)' } : { left: '50%' }),
                }}
              />
            </i>
            <strong>{value(x, j)}</strong>
          </button>
        );
      })}
    </div>
  );
}
function Heat({ filtered, inspect, value }) {
  const hours = unique(filtered.map(({ r }) => r[0].split(' ')[1])),
    map = new Map(filtered.map((x) => [x.r[0], x]));
  const max = filtered.reduce((m, x) => Math.max(m, Math.abs(x.r[1])), 0.01);
  return (
    <div className="q-scroll">
      <div className="q-heat">
        <span />
        {WEEKDAYS.map((d) => (
          <b key={d}>{d}</b>
        ))}
        {hours.flatMap((h) => [
          <span key={h}>{h}</span>,
          ...WEEKDAYS.map((d) => {
            const k = d + ' ' + h,
              hit = map.get(k);
            if (!hit) return <span key={k}>·</span>;
            const [, x, n] = hit.r;
            return (
              <button
                key={k}
                title={k + ' · ' + value(x, 1)}
                onClick={() => inspect(hit.i)}
                style={{
                  background:
                    'color-mix(in srgb, var(--q-' +
                    (x < 0 ? 'pink' : 'cyan') +
                    ') ' +
                    (12 + (35 * Math.abs(x)) / max) +
                    '%, transparent)',
                }}
              >
                {value(x, 1)}
                <small>{n} trades</small>
              </button>
            );
          }),
        ])}
      </div>
    </div>
  );
}
