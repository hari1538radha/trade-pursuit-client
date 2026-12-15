import { useMemo, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  ArrowDownUp,
  Pencil,
  GitMerge,
  ChevronDown,
  CircleCheck,
  Undo2,
} from 'lucide-react';
import { Seg } from '../components/ui.jsx';
import ExportRows from '../components/ExportRows.jsx';
import { fmtUsd } from '../lib/personal.js';
import { chargesLabel } from '../lib/charges.js';
import { useApp } from '../store/AppContext.jsx';

const source = (row) => (row.links ? 'Matched' : row.synced ? 'Synced' : 'Recorded');
const state = (row) =>
  row.status || [...new Set((row.links || []).map((x) => x.status).filter(Boolean))].join(', ');
const detail = (row) => row.program || row.account || row.links?.map((x) => x.program).join(' + ') || '';
const total = (rows, field) => rows.reduce((sum, r) => sum + Math.round(100 * (r[field] || 0)), 0) / 100;
const initial = { firm: '', source: '', status: '', q: '', from: '', to: '', order: 'recent' };

export function MatchReview({ matches, choose, openRow }) {
  const todo = matches.filter((m) => !m.decision);
  if (!matches.length) return null;
  return (
    <details className="tp-review card">
      <summary>
        <GitMerge size={17} />
        <b>{todo.length ? 'Review possible overlaps (' + todo.length + ')' : 'Review saved matches'}</b>
        <span>
          {todo.length
            ? fmtUsd(total(todo, 'amount')) + ' in synced fees to check'
            : 'Decisions saved on this device'}
        </span>
        <ChevronDown size={17} />
      </summary>
      <p>
        Check the receipts before linking. A match keeps the recorded fee and excludes the listed synced fees
        from this page. All original records stay editable. Choices apply to this browser only.
      </p>
      {matches.map(({ id, entry, linked, decision, amount }) => (
        <div key={id} className="tp-pair">
          <div>
            <b>
              {entry.firm} · {entry.date}
            </b>
            <div>
              <button onClick={() => openRow('props/purchases', entry)}>Recorded {fmtUsd(entry.fee)}</button>{' '}
              vs. synced {fmtUsd(amount)}
            </div>
            {linked.map((a) => (
              <button key={a.id} onClick={() => openRow('props/purchases', a)}>
                {a.program} · {fmtUsd(a.fee)} · {a.status || 'Unknown'}
              </button>
            ))}
          </div>
          <div className="row wrap">
            {decision ? (
              <>
                <CircleCheck size={16} /> {decision === 'linked' ? 'Matched' : 'Kept separate'}
                <button className="btn sm" onClick={() => choose(id, null)}>
                  <Undo2 size={14} /> Undo
                </button>
              </>
            ) : (
              <>
                <button className="btn sm" onClick={() => choose(id, 'distinct')}>
                  Keep separate
                </button>
                <button className="btn sm primary" onClick={() => choose(id, 'linked')}>
                  Match fees
                </button>
              </>
            )}
          </div>
        </div>
      ))}
    </details>
  );
}

export default function Ledger({ buys, pays, openRow }) {
  const { hidePnl } = useApp();
  const [tab, setTab] = useState('Purchases');
  const [filter, setFilter] = useState(initial);
  const [expanded, setExpanded] = useState(false);
  const [limit, setLimit] = useState(40);
  const buying = tab === 'Purchases';
  const field = buying ? 'fee' : 'net';
  const rows = buying ? buys : pays;
  const update = (patch) => {
    setFilter((f) => ({ ...f, ...patch }));
    setLimit(40);
  };
  const firms = useMemo(() => [...new Set(rows.map((r) => r.firm))].sort(), [rows]);
  const statuses = useMemo(() => [...new Set(rows.map(state).filter(Boolean))].sort(), [rows]);
  const filtered = useMemo(() => {
    const q = filter.q.trim().toLowerCase().replace(/\s/g, '');
    const out = rows.filter(
      (r) =>
        (!filter.firm || filter.firm === r.firm) &&
        (!filter.source || source(r) === filter.source) &&
        (!filter.status || state(r) === filter.status) &&
        (!filter.from || r.date >= filter.from) &&
        (!filter.to || r.date <= filter.to) &&
        (!q ||
          [r.firm, r.date, r.note, r.ref, detail(r), state(r), r[field]]
            .join(' ')
            .toLowerCase()
            .replace(/\s/g, '')
            .includes(q)),
    );
    if (filter.order === 'amount') out.sort((a, b) => b[field] - a[field]);
    if (filter.order === 'old') out.reverse();
    return out;
  }, [filter, rows, field]);
  const sum = total(filtered, field);
  function records() {
    return {
      title: tab + ' / ' + (filter.firm || 'All firms'),
      columns: buying
        ? ['Date', 'Firm', 'Program', 'Fee USD', 'Debit INR', 'Status', 'Source']
        : ['Date', 'Firm', 'Account', 'Gross USD', 'Costs USD', 'Net USD', 'Source'],
      summary: [
        filtered.length + ' records',
        (buying ? 'Fees ' : 'Net ') + fmtUsd(sum),
        'Every matching record, including rows beyond this screen',
      ],
      rows: filtered.map((r) => [
        r.date,
        r.firm,
        detail(r),
        ...(buying ? [r.fee, r.inr, state(r)] : [r.gross, r.fee, r.net]),
        source(r),
      ]),
    };
  }
  return (
    <section className="card tp-ledger">
      <div className="tp-ledger-top row between wrap">
        <Seg
          options={['Purchases', 'Payouts']}
          value={tab}
          onChange={(v) => {
            setTab(v);
            update(initial);
          }}
        />
        <ExportRows name={tab.toLowerCase()} disabled={!filtered.length} hidden={hidePnl} data={records} />
      </div>
      <div className="row wrap tp-ledger-tools tp-noprint">
        <label>
          <Search size={16} />
          <input
            type="search"
            placeholder="Search transactions"
            value={filter.q}
            onChange={(e) => update({ q: e.target.value })}
          />
        </label>
        <select
          className="select"
          aria-label="Filter firm"
          value={filter.firm}
          onChange={(e) => update({ firm: e.target.value })}
        >
          <option value="">All firms</option>
          {firms.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <button className="btn sm" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <SlidersHorizontal size={15} />
          Filters
        </button>
        <label>
          <ArrowDownUp size={15} />
          <select
            aria-label="Sort transactions"
            value={filter.order}
            onChange={(e) => update({ order: e.target.value })}
          >
            <option value="recent">Newest</option>
            <option value="old">Oldest</option>
            <option value="amount">Highest amount</option>
          </select>
        </label>
        {expanded && (
          <div className="row wrap tp-ledger-extra">
            <label>
              From{' '}
              <input type="date" value={filter.from} onChange={(e) => update({ from: e.target.value })} />
            </label>
            <label>
              To{' '}
              <input
                type="date"
                min={filter.from}
                value={filter.to}
                onChange={(e) => update({ to: e.target.value })}
              />
            </label>
            <select
              className="select"
              aria-label="Filter source"
              value={filter.source}
              onChange={(e) => update({ source: e.target.value })}
            >
              <option value="">All sources</option>
              {['Recorded', 'Synced', 'Matched'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            {buying && (
              <select
                className="select"
                aria-label="Filter status"
                value={filter.status}
                onChange={(e) => update({ status: e.target.value })}
              >
                <option value="">All statuses</option>
                {statuses.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>
      <div className="tp-filter-total row between wrap" aria-live="polite">
        <span>
          {filtered.length} of {rows.length} records · {buying ? 'Fees' : 'Net payouts'} <b>{fmtUsd(sum)}</b>
        </span>
        {Object.keys(initial).some((k) => filter[k] !== initial[k]) && (
          <button className="blue tp-noprint" onClick={() => update(initial)}>
            Reset filters
          </button>
        )}
      </div>
      <div className="tp-line tp-line-head">
        <span>Date</span>
        <span>Firm / source</span>
        <span>{buying ? 'Program' : 'Account'}</span>
        <span>{buying ? 'Debit (INR)' : 'Charges'}</span>
        <span>{buying ? 'Status' : 'Gross'}</span>
        <span>{buying ? 'Fee' : 'Net'} (USD)</span>
        <span />
      </div>
      {filtered.slice(0, limit).map((r) => {
        const status = state(r);
        return (
          <button
            key={r.id}
            className="tp-line tp-record"
            onClick={() => openRow('props/' + tab.toLowerCase(), r)}
          >
            <span className="tp-date">{r.date}</span>
            <span className="tp-firm">
              <b>{r.firm}</b>
              <small>
                {source(r)}
                {r.links ? ' · ' + r.links.length + ' synced' : ''}
              </small>
            </span>
            <span className="tp-description">
              {detail(r) || '—'}
              {(r.note || r.ref) && <small>{[r.note, r.ref].filter(Boolean).join(' · ')}</small>}
            </span>
            <span className="tp-debit" data-caption={!buying ? 'Costs' : undefined}>
              {buying ? (
                r.inr != null ? (
                  '₹' + Number(r.inr).toLocaleString('en-IN', { minimumFractionDigits: 2 })
                ) : (
                  '—'
                )
              ) : (
                <>
                  {fmtUsd(r.fee)}
                  <small>{chargesLabel(r.charges)}</small>
                </>
              )}
            </span>
            <span className="tp-status" data-caption={!buying ? 'Gross' : undefined}>
              {buying ? (
                status ? (
                  <i className={/breach|fail/.test(status) ? 'bad' : /pass|fund/.test(status) ? 'ok' : ''}>
                    {status}
                  </i>
                ) : (
                  '—'
                )
              ) : (
                fmtUsd(r.gross)
              )}
            </span>
            <strong className={buying ? '' : 'pos'} data-caption={!buying ? 'Net' : undefined}>
              {fmtUsd(r[field])}
            </strong>
            <Pencil size={13} />
          </button>
        );
      })}
      {!filtered.length && (
        <div className="empty">
          {filter.from && filter.to && filter.from > filter.to
            ? 'Choose an end date after the start date.'
            : 'No matching transactions.'}
        </div>
      )}
      {filtered.length > limit && (
        <button className="btn tp-next" onClick={() => setLimit(limit + 40)}>
          Show 40 more · {filtered.length - limit} left
        </button>
      )}
    </section>
  );
}
