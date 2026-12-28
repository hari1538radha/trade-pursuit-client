import test from 'node:test';
import assert from 'node:assert/strict';
import { study, stats, wilson, signals } from '../src/quant/engine.js';
import { studies, concepts } from '../src/quant/catalog.js';
const day = (i) => '2026-11-' + String(i).padStart(2, '0');
const entry = (pnl, i, extra = {}) => ({
  pnl,
  date: day(i),
  symbol: 'XAUUSD',
  entryTime: '09:35',
  exitTime: '09:42',
  direction: 'long',
  session: 'London',
  playbook: 'Sweep',
  confluences: ['Liquidity sweep', '15m bias aligned'],
  confirmations: ['1m BOS'],
  followedPlan: true,
  emotionsPos: ['Patient'],
  exitHow: 'tp',
  mae: 5,
  mfe: 35,
  realizedRR: pnl / 10,
  plannedRR: 2,
  ...extra,
});
const sample = Array.from({ length: 20 }, (_, i) => entry(((i % 3) - 1) * 10, i + 1));
test('All study routes work for populated and empty journals', () => {
  assert.equal(studies.length, 32);
  assert.equal(new Set(studies.map((s) => s.to)).size, studies.length);
  assert.equal(Object.values(concepts).flat().length, 40);
  for (const { id } of studies) {
    for (const a of [[], sample]) {
      const v = study(id, a);
      assert.equal(v.names.length, v.types.length, id);
      assert.equal(v.rows.length > 0, !!a.length, id);
      for (const row of v.rows) {
        assert.equal(row.length, v.names.length, id);
        for (const x of row) assert.ok(x === null || typeof x === 'string' || Number.isFinite(x), id);
      }
    }
  }
});
test('Exclude plans, no-trade days, missing P&L and future dates', () => {
  const a = [
    entry(10, 1),
    entry(20, 2, { contract: { status: 'planned' } }),
    entry(10, 3, { noTrade: true }),
    entry(200, 6),
    entry(null, 4),
  ];
  assert.deepEqual(study('curve', a, { asOf: day(5) }).rows, [[day(1), 10, 10, 10, 1]]);
});
test('Day close drawdown begins at zero and recovers', () => {
  const a = [entry(-5, 1), entry(4, 2), entry(1, 2), entry(2, 3), entry(-6, 4)];
  assert.deepEqual(
    study('drawdown', a).rows.map((x) => x.slice(1, 3)),
    [
      [-5, 1],
      [0, 0],
      [0, 0],
      [-6, 1],
    ],
  );
});
test('One trade per signal across all sets and compare against other tagged trades', () => {
  const a = [
    entry(10, 1, { confluences: ['A', 'B'], confirmations: ['A'], bonus: ['B'] }),
    entry(-3, 2, { confluences: ['B'], confirmations: [] }),
    entry(300, 3, { confluences: [], confirmations: [] }),
  ];
  assert.deepEqual(signals(a[0]), ['A', 'B']);
  assert.deepEqual(study('signals', a).rows, [
    ['A', 10, 1, 100, -3, 1, 13],
    ['B', 3.5, 2, 50, null, 0, null],
  ]);
  assert.deepEqual(study('pairs', a).rows, [['A + B', 10, 1, 100, -3, 1, 13]]);
});
test('Wilson range and break-even threshold', () => {
  const [lo, hi] = wilson(5, 10);
  assert.ok(Math.abs(lo - 23.66) < 0.01 && Math.abs(hi - 76.34) < 0.01);
  assert.deepEqual(wilson(0, 0), [null, null]);
  const s = stats([entry(20, 1), entry(-10, 2), entry(1, 3)], 1);
  assert.equal(s.rate, 50);
  assert.ok(Math.abs(s.required - 100 / 3) < 1e-9);
  assert.equal(s.net, 11);
});
test('Daily cap keeps the overshoot, resets the next day and does not edit the input', () => {
  const a = [entry(-80, 1), entry(-40, 1), entry(100, 1), entry(10, 2)];
  assert.deepEqual(study('limits', a, { limit: 100 }).rows, [
    [day(1), -120, -20, -100, 1],
    [day(2), 10, 10, 0, 0],
  ]);
  assert.equal(a[2].pnl, 100);
});
test('Rolling means and tail losses use trades and whole days respectively', () => {
  const a = [entry(-10, 1), entry(-8, 1), entry(8, 2), entry(15, 3), entry(20, 4)];
  assert.equal(study('rolling', a, { window: 2 }).rows[0][1], -9);
  assert.deepEqual(study('tails', a).rows[0], ['1%', -18, -18, 1, 4]);
});
test('Holdout never splits the same date', () => {
  const a = [entry(5, 1), entry(15, 1), entry(-4, 2)];
  assert.deepEqual(study('split', a, { split: 50 }).rows[0], ['Sweep', -4, 10, 2, 1, -14]);
});
test('Trade order after a loss resets daily, without treating a missing time as midnight', () => {
  const a = [entry(-8, 1), entry(2, 1), entry(3, 2, { entryTime: '' })];
  assert.deepEqual(
    study('sequence', a).rows.map((r) => r.slice(0, 3)),
    [
      ['First entry', -2.5, 2],
      ['After loss', 2, 1],
    ],
  );
  assert.equal(study('timing', a).rows.length, 1);
  assert.equal(study('duration', [entry(1, 1, { exitTime: '01:30' })]).rows.length, 0);
});
test('Blocks, R and missing fields', () => {
  assert.equal(study('structure', sample).rows[0][0], 'Sweep + break');
  assert.equal(study('capture', [entry(-2, 1, { mfe: 0 })]).rows.length, 0);
  assert.deepEqual(
    study('targets', [entry(-5, 1, { realizedRR: null, entry: 12, exit: 11, stopLoss: 10 })]).rows[0].slice(
      1,
    ),
    [-0.5, 2, -2.5, -25],
  );
});
test('Sampling uses whole days and the selected horizon reproducibly', () => {
  for (const id of ['paths', 'bootstrap']) {
    assert.deepEqual(study(id, sample).rows, study(id, sample).rows);
    assert.equal(study(id, sample.slice(0, 9)).rows.length, 0);
  }
  const a = sample.flatMap((t) => [
    { ...t, pnl: 10 },
    { ...t, pnl: -10 },
  ]);
  assert.deepEqual(study('paths', a, { horizon: 3 }).rows.at(-1), ['Day 3', 0, 0, 0, 0]);
  assert.equal(study('bootstrap', a).rows.at(-1)[1], 0);
});

import { draftFor, prepareContract } from '../src/lib/contracts.js';
test('India and US derivative plans keep signals without adding P&L until closed', () => {
  for (const m of ['IN', 'US']) {
    const initial = {
      ...draftFor(m, {}, 'planned', 'TEST'),
      date: '2025-06-01',
      expiry: '2025-06-12',
      entry: 2,
      target: 3,
      stopLoss: 1,
      strike: 100,
      multiplier: 10,
      confluences: ['1m BOS'],
    };
    const plan = prepareContract(initial, m).data;
    assert.equal(plan.pnl, null);
    const final = {
      ...draftFor(m, plan),
      exit: 3,
      exitHow: 'tp',
      mfe: 10,
      mae: 0,
      emotionsPos: ['Calm'],
      fees: 1,
      feeSource: 'manual',
    };
    const closed = prepareContract(final, m, {}, plan).data;
    assert.equal(closed.pnl, 9);
    assert.deepEqual(closed.confluences, ['1m BOS']);
    assert.deepEqual(closed.emotionsPos, ['Calm']);
    assert.equal(closed.mae, 0);
    assert.ok(prepareContract({ ...final, mae: -1 }, m).error);
  }
});
