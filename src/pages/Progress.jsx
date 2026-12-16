import { useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Target, ArrowUpRight, SlidersHorizontal, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { today } from '../lib/dates.js';
import { Seg, Dialog, Field } from '../components/ui.jsx';
import ExportRows from '../components/ExportRows.jsx';
import { progressStats, orderedTrades, scenarios } from '../lib/progress.js';
import { isDerivative } from '../lib/contracts.js';
import { TradeTrend, Ring, Breakdown, ScenarioChart, cash, percent } from '../components/ProgressCharts.jsx';

const choices = [
  { value: 'evals', label: 'Evals' },
  { value: 'funded', label: 'Funded' },
  { value: 'IN', label: 'India F&O' },
  { value: 'US', label: 'US F&O' },
];
export default function Progress() {
  const {
    settings,
    mode,
    scope,
    setScope,
    inScope,
    trades,
    usTrades,
    indiaTrades,
    breakEven,
    hidePnl,
    toggleHide,
  } = useApp();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(false);
  const [horizon, setHorizon] = useState('30');
  const [sample, setSample] = useState('Last 50');
  const [onPlan, setOnPlan] = useState(false);
  const choice =
    choices.find((x) => x.value === params.get('book')) || choices.find((x) => x.value === scope);
  const book = choice.value,
    key = mode + '-' + book;
  const goal = settings.progressGoals?.[key];
  const now = today(),
    currency = book === 'IN' ? 'INR' : 'USD',
    be = book === 'IN' ? 0 : breakEven;
  const value = (v) => (hidePnl ? '•••' : cash(v, currency));
  const all = useMemo(
    () =>
      orderedTrades(
        book === 'IN'
          ? indiaTrades.filter(isDerivative)
          : book === 'US'
            ? usTrades
            : trades.filter((t) => inScope(t, book)),
        now,
      ),
    [book, now, indiaTrades, usTrades, trades, inScope],
  );
  const current = useMemo(() => all.filter((t) => !goal || t.date >= goal.start), [all, goal]);
  const stats = useMemo(() => progressStats(current, be), [current, be]);
  const sampleRows = useMemo(() => {
    const pool = onPlan ? all.filter((t) => t.followedPlan === true) : all;
    return sample === 'All history' ? pool : pool.slice(-Number(sample.split(' ')[1]));
  }, [all, sample, onPlan]);
  const model = useMemo(
    () =>
      hidePnl
        ? null
        : scenarios(sampleRows, { be, horizon: +horizon, base: stats.total, goal: goal?.amount }),
    [sampleRows, be, horizon, stats.total, goal, hidePnl],
  );
  const progress = goal ? Math.max(0, (100 * stats.total) / goal.amount) : null;
  const target = goal?.amount;
  const report = () => ({
    title: 'Scenarios / ' + choice.label + ' / ' + mode + ' / ' + currency,
    summary: [
      sampleRows.length + (onPlan ? ' trades marked on plan' : ' historical trades'),
      model.runs + ' simulations',
      'Target ' + (target ? cash(target, currency) : 'unset'),
      'Illustrative estimates only',
    ],
    columns: ['Trades ahead', 'Downside P10', 'Median P50', 'Upside P90', 'Current pace'],
    rows: model.path.map((r) => [r.step, r.low, r.median, r.high, r.pace]),
  });
  return (
    <div className="page pr-page">
      <div className="row between wrap">
        <div>
          <div className="eyebrow">
            {mode} · {currency}
          </div>
          <h1>Goals &amp; scenarios</h1>
        </div>
        <div className="row wrap">
          <button className="btn sm" onClick={toggleHide}>
            {hidePnl ? <EyeOff size={16} /> : <Eye size={16} />} {hidePnl ? 'Show' : 'Hide'} P&amp;L
          </button>
          <button className="btn primary" onClick={() => setEditing(true)}>
            <Target size={16} />
            {goal ? 'Edit goal' : 'Set goal'}
          </button>
        </div>
      </div>
      <div className="row between wrap pr-choices">
        <Seg
          options={choices}
          value={book}
          onChange={(book) => {
            setParams({ book });
            setEditing(false);
          }}
        />
        <Link
          className="blue row small"
          onClick={() => {
            if (['evals', 'funded'].includes(book) && book !== scope) setScope(book);
          }}
          to={book === 'IN' || book === 'US' ? '/derivatives?market=' + book : '/journal'}
        >
          Open journal <ArrowUpRight size={15} />
        </Link>
      </div>
      <div className="pr-summary card">
        <div>
          <div className="eyebrow">{goal ? 'Since ' + goal.start : 'All recorded history'}</div>
          <strong className="pr-value">{value(stats.total)}</strong>
          <small>
            {stats.count} closed trades · {stats.wins}W / {stats.losses}L / {stats.be} flat
          </small>
        </div>
        <Ring
          label="Net goal"
          value={hidePnl ? null : progress}
          display={hidePnl ? '•••' : progress > 999 ? '999%+' : undefined}
          caption={
            hidePnl
              ? 'Target hidden'
              : goal
                ? stats.total >= target
                  ? 'Goal reached'
                  : value(target - stats.total) + ' remaining'
                : 'Set your own target'
          }
        />
        <Ring
          label="Win rate"
          tone="var(--green)"
          value={stats.wins + stats.losses ? stats.winRate : null}
          caption={stats.wins + stats.losses + ' decided trades'}
        />
        <Ring
          label="Plan adherence"
          value={stats.planRate}
          tone="#9771dc"
          caption={
            goal
              ? 'Goal ' + goal.discipline + '% · ' + stats.reviewed + ' rated'
              : stats.reviewed + ' rated trades'
          }
        />
      </div>
      <div className="pr-split">
        <TradeTrend stats={stats} currency={currency} hidden={hidePnl} />
        <div className="card pr-stats">
          <h3>Performance review</h3>
          {[
            ['Average result', stats.count ? value(stats.expectancy) : '—'],
            ['Average win', stats.wins ? value(stats.avgWin) : '—'],
            ['Average loss', stats.losses ? value(-stats.avgLoss) : '—'],
            ['Worst drawdown', stats.count ? value(stats.worstDrawdown) : '—'],
            ['Best / worst trade', stats.count ? value(stats.best) + ' / ' + value(stats.worst) : '—'],
            ['Flat threshold', value(be)],
          ].map(([label, n]) => (
            <div key={label}>
              <span>{label}</span>
              <b>{n}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="card pr-chart">
        <div className="row wrap between">
          <h3 className="row">
            <SlidersHorizontal size={17} /> Future scenarios
          </h3>
          {model && <ExportRows name={'scenarios-' + key} data={report} />}
        </div>
        <div className="row between wrap pr-model">
          <label>
            History{' '}
            <select className="select" value={sample} onChange={(e) => setSample(e.target.value)}>
              {['Last 20', 'Last 50', 'Last 100', 'All history'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={onPlan} onChange={(e) => setOnPlan(e.target.checked)} />
            Only trades marked on plan
          </label>
          <div className="row wrap">
            Trades ahead <Seg options={['10', '30', '60', '100']} value={horizon} onChange={setHorizon} />
          </div>
        </div>
        {hidePnl ? (
          <p className="pr-empty">Show P&amp;L to review the scenario ranges.</p>
        ) : !model ? (
          <div className="pr-empty">
            <b>{sampleRows.length} historical trades in this sample</b>
            <br />
            Scenarios need 10 or more completed trades with at least one win and one loss. Try a longer
            history or import existing records.
          </div>
        ) : (
          <>
            <div className="pr-results">
              {[
                ['Downside · P10', model.end.low, 'neg'],
                ['Median · P50', model.end.median, 'blue'],
                ['Upside · P90', model.end.high, 'pos'],
                ['Current pace', model.end.pace, ''],
              ].map(([label, v, tone]) => (
                <div key={label}>
                  <small>{label}</small>
                  <b className={tone}>{value(v)}</b>
                </div>
              ))}
            </div>
            <ScenarioChart model={model} goal={target} currency={currency} />
            <div className="pr-results">
              <div>
                <small>Finish at or above goal</small>
                <b>{target ? percent(model.goalRate) : 'Set a goal'}</b>
              </div>
              <div>
                <small>Finish below current net</small>
                <b>{percent(model.lossRate)}</b>
              </div>
              <div>
                <small>Drawdown · P10</small>
                <b>{value(model.adverseDrawdown)}</b>
              </div>
              <div>
                <small>Historical sample</small>
                <b>{sampleRows.length} trades</b>
              </div>
            </div>
            <details className="pr-info">
              <summary>Best and worst stress cases</summary>
              <p>
                If the best historical result repeated {horizon} times, cumulative net would be{' '}
                {value(model.best)}. Repeating the worst gives {value(model.worst)}. Both are extreme
                illustrations. Actual losses can be larger.
              </p>
            </details>
            <p className="muted small">
              The chart starts at {value(stats.total)}. Each of {model.runs.toLocaleString()} simulations
              draws wins, losses and flats at their observed frequencies, then samples a net result from that
              group. P10 and P90 show the lower and upper tenths at each step. Current pace uses average net
              per trade.
            </p>
            <p className="muted small">
              {onPlan &&
                'Only trades marked as following your plan are sampled. Actual goal progress includes all closed trades. '}
              The sample may include trades before the goal start date. Assumes similar sizing and independent
              trades. Changes in market conditions, clustered losses, account limits and withdrawals can
              change the outcome. These estimates are hypothetical.
            </p>
          </>
        )}
      </div>
      <Breakdown rows={current} currency={currency} hidden={hidePnl} />
      {editing && (
        <GoalDialog
          key={key}
          id={key}
          label={choice.label + ' · ' + mode}
          currency={currency}
          goal={goal}
          close={() => setEditing(false)}
        />
      )}
    </div>
  );
}
function GoalDialog({ id, label, currency, goal, close }) {
  const { settings, updateUser, notify } = useApp();
  const [form, set] = useState(goal || { start: today().slice(0, 8) + '01', amount: '', discipline: 90 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const next = {
        ...settings.progressGoals,
        [id]: { ...form, amount: +form.amount, discipline: +form.discipline },
      };
      const saved = await updateUser({ settings: { progressGoals: next } });
      const result = saved.settings?.progressGoals?.[id];
      if (
        result?.amount !== +form.amount ||
        result?.start !== form.start ||
        result?.discipline !== +form.discipline
      )
        throw new Error('Update the server to enable goal sync.');
      notify('Goal saved');
      close();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onClose={close} title={'Set goal · ' + label}>
      <form className="col pr-form" onSubmit={save}>
        <p>Track net results from your start date. Each journal and mode has a separate goal.</p>
        {[
          ['start', 'Start date', 'date'],
          ['amount', 'Net profit goal (' + currency + ')', 'number'],
          ['discipline', 'Plan adherence goal (%)', 'number'],
        ].map(([key, text, type]) => (
          <Field key={key} label={text}>
            <input
              className="input"
              aria-label={text}
              required
              type={type}
              min={key === 'amount' ? 0.01 : key === 'discipline' ? 1 : undefined}
              step={key === 'amount' ? 0.01 : 1}
              max={key === 'start' ? today() : key === 'discipline' ? 100 : 1e9}
              value={form[key]}
              onChange={(e) => set({ ...form, [key]: e.target.value })}
            />
          </Field>
        ))}
        {error && (
          <div className="neg" role="alert">
            {error}
          </div>
        )}
        <button className="btn primary" disabled={busy}>
          Save goal
        </button>
      </form>
    </Dialog>
  );
}
