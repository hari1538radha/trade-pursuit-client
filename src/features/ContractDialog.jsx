import { useState } from 'react';
import Confluences from '../components/Confluences.jsx';
import { POS, NEG, EXIT_HOW } from '../lib/tradeFields.js';
import { Dialog, Field, Seg, ChipGroup } from '../components/ui.jsx';
import { GuardGate, gateOpen, useGuard } from '../components/Guard.jsx';
import { useApp } from '../store/AppContext.jsx';
import { draftFor, prepareContract } from '../lib/contracts.js';
import { lotSizeOf, exchangeOf, INDICES, STOCKS } from '../lib/india.js';
import { cash } from '../components/ProgressCharts.jsx';

export default function ContractDialog({ market, action, close }) {
  const { saveContract, settings, notify, mode } = useApp();
  const { trade, status, symbol, segment } = action;
  const [f, patch] = useState(() => draftFor(market, trade, status, symbol, segment));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const guard = useGuard(market);
  const planning = status === 'planned',
    india = market === 'IN',
    option = f.segment === 'options';
  const currency = india ? 'INR' : 'USD';
  const converting = trade?.contract?.status === 'planned' && !planning;
  const original = trade?.contract?.original || (converting ? trade : null);
  const result = prepareContract(f, market, settings, trade);
  const set = (p) => {
    patch((x) => ({ ...x, ...p }));
    setMessage('');
  };
  const field = (key, label, type = 'number', extra = {}) => (
    <Field label={label}>
      <input
        className="input"
        aria-label={label}
        type={type}
        value={f[key]}
        onChange={(e) => set({ [key]: e.target.value })}
        {...(type === 'number' ? { step: 'any', min: 0 } : {})}
        {...extra}
      />
    </Field>
  );
  async function save() {
    if (busy || !result.data) return;
    setBusy(true);
    try {
      await saveContract(result.data, trade?.id);
      notify(planning ? 'Plan saved' : 'Trade recorded');
      close(planning ? 'Plans' : 'Closed');
    } catch (e) {
      setMessage(
        e.status === 404
          ? 'This server does not yet support contract journals. Your entry was not saved.'
          : e.message,
      );
    } finally {
      setBusy(false);
    }
  }
  const heading = converting ? 'Record result' : (trade ? 'Edit ' : 'New ') + (planning ? 'plan' : 'trade');
  return (
    <Dialog open wide onClose={() => close()} title={heading + ' · ' + market + ' / ' + mode}>
      <div className="col pr-form">
        {original && (
          <div className="pr-note">
            Original plan · {original.date} · Entry {original.entry} · Stop {original.stopLoss} · Target{' '}
            {original.target}
            {original.notes && <p>{original.notes}</p>}
          </div>
        )}
        <div className="row between wrap">
          <Seg
            options={[
              { value: 'options', label: 'Options' },
              { value: 'futures', label: 'Futures' },
            ]}
            value={f.segment}
            onChange={(v) => set({ segment: v, ...(!india && { multiplier: '' }) })}
          />
          <Seg
            options={[
              { value: 'long', label: 'Long' },
              { value: 'short', label: 'Short' },
            ]}
            value={f.direction}
            onChange={(direction) => set({ direction })}
          />
          {option && (
            <Seg
              options={[
                { value: 'call', label: india ? 'Call · CE' : 'Call' },
                { value: 'put', label: india ? 'Put · PE' : 'Put' },
              ]}
              value={f.right}
              onChange={(right) => set({ right })}
            />
          )}
        </div>
        <div className="pr-fields">
          {field('date', planning ? 'Planned date' : 'Trade date', 'date')}
          {field('symbol', 'Underlying', 'text', {
            list: 'contract-symbols',
            maxLength: 20,
            placeholder: india ? 'NIFTY' : 'Ticker',
            onChange: (e) => {
              const symbol = e.target.value.toUpperCase();
              set({
                symbol,
                ...(india
                  ? { exchange: exchangeOf(symbol), multiplier: lotSizeOf(symbol) || '' }
                  : { multiplier: '' }),
              });
            },
          })}
          <datalist id="contract-symbols">
            {(india
              ? [...INDICES.map((i) => i[0]), ...STOCKS]
              : option
                ? ['SPY', 'QQQ', 'SPX', 'IWM', 'AAPL']
                : ['ES', 'MES', 'NQ', 'MNQ', 'GC', 'MGC']
            ).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </datalist>
          {field('expiry', 'Expiry', 'date', { min: f.date })}
          {option && field('strike', 'Strike')}
          {india && (
            <Field label="Exchange">
              <select
                className="select"
                aria-label="Exchange"
                value={f.exchange}
                onChange={(e) => set({ exchange: e.target.value })}
              >
                <option>NSE</option>
                <option>BSE</option>
              </select>
            </Field>
          )}
          {india && (
            <Field label="Product">
              <select
                className="select"
                aria-label="Product"
                value={f.product}
                onChange={(e) => set({ product: e.target.value })}
              >
                <option>NRML</option>
                <option>MIS</option>
              </select>
            </Field>
          )}
          {field('contracts', india ? 'Lots' : 'Contracts', 'number', { step: 1, min: 1 })}
          {field('multiplier', india ? 'Units per lot' : option ? 'Contract multiplier' : 'USD per point')}
          {field('entry', option ? 'Entry premium' : 'Entry price')}
          {!planning && field('exit', option ? 'Exit premium' : 'Exit price')}
          {field('stopLoss', 'Stop price')}
          {field('target', 'Target price')}
          {!planning && field('entryTime', 'Entry time', 'time')}
          {!planning && field('exitTime', 'Exit time', 'time')}
          {india && !planning && (
            <Field label="Fee source">
              <select
                className="select"
                aria-label="Fee source"
                value={f.feeSource}
                onChange={(e) => set({ feeSource: e.target.value })}
              >
                <option value="estimate">Estimate from settings</option>
                <option value="manual">Broker statement</option>
              </select>
            </Field>
          )}
          {(!india || planning || f.feeSource === 'manual') &&
            field('fees', 'Total charges (' + currency + ')', 'number', { placeholder: '0', step: 0.01 })}
          {field('playbook', 'Setup', 'text', { maxLength: 60, placeholder: 'Strategy or pattern' })}
          {!planning && (
            <Field label="Grade">
              <select
                className="select"
                aria-label="Grade"
                value={f.grade}
                onChange={(e) => set({ grade: e.target.value })}
              >
                <option value="">Unrated</option>
                {['A+', 'A', 'B', 'C', 'F'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
          )}
        </div>
        <div className="muted small">
          Check the {india ? 'lot size and estimated fees' : 'multiplier and round-trip charges'} against your
          broker statement. Blank charges count as zero. Record each leg separately.
        </div>
        <details className="q-context">
          <summary>Confluences &amp; execution · {f.confluences.length} signals</summary>
          <Confluences
            options={settings.tags?.confluences}
            value={f.confluences}
            onChange={(confluences) => set({ confluences })}
          />
          {!planning && (
            <>
              <div className="q-form">
                {field('mae', 'MAE (' + currency + ')')}
                {field('mfe', 'MFE (' + currency + ')')}
                <Field label="Exit method">
                  <select
                    className="select"
                    value={f.exitHow}
                    onChange={(e) => set({ exitHow: e.target.value })}
                  >
                    <option value="">Not recorded</option>
                    {EXIT_HOW.map((x) => (
                      <option key={x.value} value={x.value}>
                        {x.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <p>Positive emotions</p>
              <ChipGroup
                options={POS}
                value={f.emotionsPos}
                onChange={(emotionsPos) => set({ emotionsPos })}
              />
              <p>Negative emotions</p>
              <ChipGroup
                options={NEG}
                value={f.emotionsNeg}
                onChange={(emotionsNeg) => set({ emotionsNeg })}
              />
            </>
          )}
        </details>
        <Field label={planning ? 'Trade thesis and invalidation' : 'Review notes'}>
          <textarea
            className="input"
            rows={2}
            aria-label="Notes"
            maxLength={5000}
            value={f.notes}
            onChange={(e) => set({ notes: e.target.value })}
          />
        </Field>
        {!planning && (
          <>
            <label className="row">
              <input
                type="checkbox"
                checked={f.followedPlan}
                onChange={(e) => set({ followedPlan: e.target.checked })}
              />{' '}
              Followed my plan
            </label>
            <GuardGate
              market={market}
              date={f.date}
              reason={f.ruleBreak}
              setReason={(ruleBreak) => set({ ruleBreak })}
            />
          </>
        )}
        <div className="pr-note" role="status">
          {result.error ||
            (planning
              ? 'At stop ' +
                cash(result.stopResult, currency) +
                ' · At target ' +
                cash(result.targetResult, currency) +
                ' · Excluded from results until closed'
              : 'Gross ' +
                cash(result.gross, currency) +
                ' · Charges ' +
                cash(result.fees, currency) +
                ' · Net ' +
                cash(result.data.pnl, currency))}
        </div>
        {message && (
          <div role="alert" className="neg">
            {message}
          </div>
        )}
        <div className="row wrap" style={{ justifyContent: 'flex-end' }}>
          <button className="btn" onClick={() => close()}>
            Cancel
          </button>
          <button
            className="btn primary"
            onClick={save}
            disabled={
              busy || !!result.error || (!planning && !gateOpen(guard, settings, f.ruleBreak, f.date))
            }
          >
            {busy ? 'Saving…' : planning ? 'Save plan' : 'Save trade'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
