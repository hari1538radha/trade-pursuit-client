import { useMemo, useState, lazy, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Pencil, Trash2, NotebookPen, ArrowUpRight, Search, ClipboardList } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { Seg } from '../components/ui.jsx';
import { GuardCard } from '../components/Guard.jsx';
import ExportRows from '../components/ExportRows.jsx';
import { TradeTrend, Breakdown, Ring, cash } from '../components/ProgressCharts.jsx';
import { progressStats, orderedTrades } from '../lib/progress.js';
import { details, isDerivative, contractName } from '../lib/contracts.js';
import { today } from '../lib/dates.js';
import { recordsCsv } from '../lib/records.js';
import ContractDialog from '../features/ContractDialog.jsx';

const Legacy = lazy(() => import('./India.jsx').then((m) => ({ default: m.IndiaTradeDialog })));
const markets = [
  { value: 'IN', label: 'India · INR' },
  { value: 'US', label: 'US · USD' },
];
const segments = [
  { value: 'all', label: 'All contracts' },
  { value: 'call', label: 'Calls' },
  { value: 'put', label: 'Puts' },
  { value: 'futures', label: 'Futures' },
];
const initial = { q: '', kind: 'all', from: '', to: '' };
export default function Derivatives() {
  const [params, setParams] = useSearchParams();
  const { mode } = useApp();
  const market = params.get('market') === 'US' ? 'US' : 'IN';
  return <Book key={market + mode} market={market} params={params} setParams={setParams} />;
}
function Book({ market, params, setParams }) {
  const {
    mode,
    indiaTrades,
    usTrades,
    contractPlans,
    breakEven,
    deleteTrade,
    confirmAsk,
    notify,
    hidePnl,
    hiddenPages,
  } = useApp();
  const view = params.get('tab') === 'plans' ? 'Plans' : params.get('tab') === 'review' ? 'Review' : 'Closed';
  const [filter, setFilter] = useState(initial);
  const [limit, setLimit] = useState(40);
  const plans = view === 'Plans',
    currency = market === 'IN' ? 'INR' : 'USD',
    now = today();
  const rows = useMemo(
    () => (market === 'IN' ? indiaTrades.filter(isDerivative) : usTrades),
    [market, indiaTrades, usTrades],
  );
  const ideas = useMemo(() => contractPlans.filter((t) => t.market === market), [contractPlans, market]);
  const [edit, setEdit] = useState(() => {
    const trade = rows.find((t) => t.id === params.get('edit'));
    if (trade) return { trade, status: 'closed' };
    if (params.get('plan'))
      return {
        status: 'planned',
        symbol: params.get('plan').toUpperCase().slice(0, 20),
        segment: params.get('type') === 'futures' ? 'futures' : 'options',
      };
    return null;
  });
  const filtered = useMemo(() => {
    const q = filter.q.toLowerCase().trim();
    return (plans ? ideas : rows)
      .filter((t) => {
        const c = details(t);
        return (
          (!filter.from || t.date >= filter.from) &&
          (!filter.to || t.date <= filter.to) &&
          (filter.kind === 'all' || filter.kind === c.right || filter.kind === c.segment) &&
          (!q || [contractName(t), t.playbook, t.notes, t.direction, ...(t.confluences || [])].join(' ').toLowerCase().includes(q))
        );
      })
      .sort((a, b) =>
        plans
          ? a.date.localeCompare(b.date)
          : b.date.localeCompare(a.date) || (b.entryTime || '').localeCompare(a.entryTime || ''),
      );
  }, [rows, ideas, filter, plans]);
  const stats = useMemo(
    () => progressStats(orderedTrades(filtered, now), market === 'IN' ? 0 : breakEven),
    [filtered, market, breakEven, now],
  );
  const amount = (n) => (hidePnl ? '•••' : cash(n, currency));
  const change = (patch) => {
    setFilter({ ...filter, ...patch });
    setLimit(40);
  };
  const switchView = (v) => {
    setFilter(initial);
    setLimit(40);
    setParams({ market, ...(v === 'Closed' ? {} : { tab: v.toLowerCase() }) }, { replace: true });
  };
  const close = (v) => {
    setEdit(null);
    if (v) switchView(v);
    else if (params.has('edit') || params.has('plan')) setParams({ market }, { replace: true });
  };
  async function remove(t) {
    if (!(await confirmAsk('Delete this ' + (plans ? 'plan' : 'trade') + ' permanently?', 'danger'))) return;
    try {
      await deleteTrade(t.id);
      notify('Removed');
    } catch (e) {
      notify(e.message);
    }
  }
  const report = () => ({
    title: [market, view, 'contracts', currency, mode].join(' / '),
    summary: [filtered.length + ' records', plans ? 'Plans excluded from P&L' : 'Net ' + amount(stats.total)],
    columns: [
      'Date',
      'Instrument',
      'Side',
      'Qty',
      'Multiplier',
      'Entry',
      ...(plans ? ['Stop', 'Target'] : ['Exit', 'Fees', 'Net']),
    ],
    rows: filtered.map((t) => {
      const c = details(t);
      return [
        t.date,
        contractName(t),
        t.direction,
        c.contracts,
        c.multiplier,
        t.entry,
        ...(plans ? [t.stopLoss, t.target] : [t.exit, c.fees, t.pnl]),
      ];
    }),
  });
  const csv = () => {
    const { columns, rows } = report();
    return recordsCsv({
      columns: [...columns, 'Currency', 'Mode', 'Setup', 'Original entry', 'Grade', 'Followed plan', 'Notes'],
      rows: rows.map((r, i) => {
        const t = filtered[i];
        return [
          ...r,
          currency,
          mode,
          t.playbook,
          t.contract?.original?.entry,
          t.grade,
          plans ? '' : t.followedPlan,
          t.notes,
        ];
      }),
    });
  };
  return (
    <div className="page pr-page">
      <div className="row wrap between">
        <div>
          <div className="eyebrow">Derivatives journal · {mode}</div>
          <h1>Options &amp; futures</h1>
        </div>
        <div className="row wrap">
          <button className="btn" onClick={() => setEdit({ status: 'planned' })}>
            <ClipboardList size={16} />
            New plan
          </button>
          <button className="btn primary" data-log-contract onClick={() => setEdit({ status: 'closed' })}>
            <Plus size={16} />
            Log trade
          </button>
        </div>
      </div>
      <div className="row wrap between pr-choices">
        <Seg
          options={markets}
          value={market}
          onChange={(market) =>
            setParams({ market, ...(view === 'Closed' ? {} : { tab: view.toLowerCase() }) })
          }
        />
        <div className="row wrap">
          {market === 'IN' && !hiddenPages.has('india') && (
            <Link className="btn sm" to="/india">
              India detail &amp; equity
            </Link>
          )}
          <Link className="btn sm" to={'/quant?book=' + market}>Quant Lab</Link>
          <Link className="btn sm" to={'/progress?book=' + market}>
            Goals &amp; scenarios <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
      <div className="card pr-ledger">
        <div className="row between wrap">
          <Seg options={['Closed', 'Plans', 'Review']} value={view} onChange={switchView} />
          <span className="muted small">
            {ideas.length} planned · {rows.length} closed
          </span>
          <ExportRows
            name={'contracts-' + market + '-' + view}
            data={report}
            csv={csv}
            hidden={hidePnl}
            disabled={!filtered.length}
          />
        </div>
        <div className="pr-filters row wrap">
          <label className="row">
            <Search size={16} />
            <input
              type="search"
              aria-label="Search contracts"
              placeholder="Symbol, setup or notes"
              value={filter.q}
              onChange={(e) => change({ q: e.target.value })}
            />
          </label>
          <select
            className="select"
            aria-label="Contract type"
            value={filter.kind}
            onChange={(e) => change({ kind: e.target.value })}
          >
            {segments.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          {['from', 'to'].map((k) => (
            <label key={k}>
              {k === 'from' ? 'From' : 'To'}{' '}
              <input type="date" value={filter[k]} onChange={(e) => change({ [k]: e.target.value })} />
            </label>
          ))}
          {Object.keys(filter).some((k) => filter[k] !== initial[k]) && (
            <button className="blue small" onClick={() => change(initial)}>
              Reset
            </button>
          )}
        </div>
        {!plans && (
          <div className="pr-results">
            <div>
              <small>Net · {currency}</small>
              <b>{amount(stats.total)}</b>
            </div>
            <div>
              <small>Charges</small>
              <b>{amount(filtered.reduce((s, r) => s + (details(r).fees || 0), 0))}</b>
            </div>
            <div>
              <small>Wins / losses / flat</small>
              <b>
                {stats.wins} / {stats.losses} / {stats.be}
              </b>
            </div>
            <div>
              <small>Average trade</small>
              <b>{stats.count ? amount(stats.expectancy) : '—'}</b>
            </div>
          </div>
        )}
        {!filtered.length ? (
          <div className="pr-empty">
            <NotebookPen size={28} />
            <h3>
              {filter.from && filter.to && filter.from > filter.to
                ? 'Check your date range'
                : (plans ? ideas : rows).length
                  ? 'No matching contracts'
                  : plans
                    ? 'Plan your next setup'
                    : 'No completed trades here yet'}
            </h3>
            <p>
              {(plans ? ideas : rows).length
                ? 'Clear your filters to see all records.'
                : plans
                  ? 'Save entry, stop and target levels without affecting your results.'
                  : 'Log a completed trade or record the result of a saved plan.'}
            </p>
            {!(plans ? ideas : rows).length && (
              <button className="btn" onClick={() => setEdit({ status: plans ? 'planned' : 'closed' })}>
                {plans ? 'Plan a trade' : 'Add first trade'}
              </button>
            )}
          </div>
        ) : (
          view !== 'Review' && (
            <>
              {filtered.slice(0, limit).map((t) => {
                const c = details(t);
                return (
                  <div className="pr-trade" key={t.id}>
                    <div>
                      <b>{contractName(t)}</b>
                      <small>
                        {t.date} · {t.direction} · {c.contracts} × {c.multiplier}{' '}
                        {t.playbook ? ' · ' + t.playbook : ''}
                      </small>
                    </div>
                    <div>
                      <b>{plans ? 'Entry ' + t.entry : t.entry + ' → ' + t.exit}</b>
                      <small>
                        {plans ? 'Stop ' + t.stopLoss + ' · Target ' + t.target : 'Fees ' + amount(c.fees)}
                      </small>
                    </div>
                    {plans ? (
                      <button className="btn sm" onClick={() => setEdit({ trade: t, status: 'closed' })}>
                        Record result
                      </button>
                    ) : (
                      <b className={t.pnl < 0 ? 'neg' : 'pos'}>{amount(t.pnl)}</b>
                    )}
                    <div className="row">
                      <button
                        className="icon-btn"
                        aria-label="Edit contract"
                        onClick={() => setEdit({ trade: t, status: c.status })}
                      >
                        <Pencil size={15} />
                      </button>
                      <button aria-label="Delete contract" className="icon-btn" onClick={() => remove(t)}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
              {filtered.length > limit && (
                <button className="btn" onClick={() => setLimit(limit + 40)}>
                  Show more
                </button>
              )}
            </>
          )
        )}
      </div>
      {!plans && !!stats.count && (
        <div className="pr-split">
          <TradeTrend
            stats={stats}
            currency={currency}
            hidden={hidePnl}
            initial={view === 'Review' ? 'Win rate' : 'Net P&L'}
          />
          <div className="card pr-rings">
            <Ring
              label="Win rate"
              value={stats.wins + stats.losses ? stats.winRate : null}
              caption={stats.count + ' completed trades'}
            />
            <Ring
              label="Plan adherence"
              tone="var(--green)"
              value={stats.planRate}
              caption={stats.reviewed + ' rated trades'}
            />
            <p className="muted small">Worst drawdown · {amount(stats.worstDrawdown)}</p>
          </div>
        </div>
      )}
      {view === 'Review' && <Breakdown rows={filtered} currency={currency} hidden={hidePnl} />}
      {!hidePnl && <GuardCard market={market} title={'Daily guard · ' + market} />}
      {edit &&
        (edit.trade && !edit.trade.contract ? (
          <Suspense fallback={<p>Opening trade…</p>}>
            <Legacy trade={edit.trade} onClose={() => close()} />
          </Suspense>
        ) : (
          <ContractDialog market={market} action={edit} close={close} />
        ))}
    </div>
  );
}
