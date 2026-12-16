import { loadHistory } from '../src/lib/history.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { draftFor, prepareContract, isDerivative, details } from '../src/lib/contracts.js';
import { orderedTrades, progressStats, scenarios } from '../src/lib/progress.js';
import { mistakeFeed } from '../src/lib/mistakes.js';
const fill = {
  ...draftFor('US'),
  date: '2025-01-03',
  symbol: 'xyz',
  expiry: '2025-01-31',
  contracts: 2,
  multiplier: 100,
  strike: 120,
  entry: 1.25,
  exit: 2.75,
  fees: 3.5,
};
test('Bought and written options use the same multiplier, including expiry at zero', () => {
  const bought = prepareContract(fill, 'US');
  assert.equal(bought.data.pnl, 296.5);
  const sold = prepareContract({ ...fill, direction: 'short', right: 'put', exit: 0 }, 'US');
  assert.equal(sold.data.pnl, 246.5);
  assert.equal(sold.data.contract.right, 'put');
  assert.equal(sold.data.india, undefined);
});
test('Futures use dollar point value and clear option-only fields', () => {
  const { data } = prepareContract(
    { ...fill, segment: 'futures', multiplier: 5, entry: 2202.25, exit: 2201, direction: 'short' },
    'US',
  );
  assert.equal(data.pnl, 9);
  assert.equal(data.contract.strike, null);
  assert.equal(data.contract.right, null);
});
test('Indian contracts project to existing India reports with fee override', () => {
  const { data } = prepareContract({ ...fill, exchange: 'NSE', multiplier: 20 }, 'IN');
  assert.equal(data.india.qty, 40);
  assert.equal(data.india.charges.total, 3.5);
  assert.equal(data.pnl, 56.5);
  const legacy = { india: { segment: 'options', optionType: 'PE', lots: 4 } };
  assert.ok(isDerivative(legacy));
  assert.equal(details(legacy).right, 'put');
  assert.equal(isDerivative({ india: { segment: 'equity' } }), false);
});
test('Contract validation distinguishes missing prices from 0 and plans from results', () => {
  for (const patch of [
    { exit: '' },
    { expiry: '2024-12-11' },
    { symbol: ' ' },
    { multiplier: 0 },
    { contracts: 0.5 },
    { fees: -1 },
    { strike: 0 },
    { status: 'planned', stopLoss: 2, target: 1 },
  ]) {
    assert.ok(prepareContract({ ...fill, ...patch }, 'US').error);
  }
  const plan = prepareContract({ ...fill, status: 'planned', stopLoss: 1, target: 2, notes: 'Thesis' }, 'US');
  assert.equal(plan.data.exit, null);
  assert.equal(plan.data.pnl, null);
  assert.equal(plan.stopResult, -53.5);
  assert.equal(prepareContract(fill, 'US', {}, plan.data).data.contract.original.notes, 'Thesis');
});
const sample = [10, -7, 8, -6, 0, 3, -2, 7, -9, 2, -3, 10].map((pnl, i) => ({
  id: String(i),
  date: '2025-01-' + String(i + 1).padStart(2, '0'),
  pnl,
  followedPlan: i % 2 === 0,
}));
test('Trend orders trades and excludes plans, no-trade entries, missing results and future dates', () => {
  const list = orderedTrades(
    [...sample].reverse().concat([
      { ...sample[0], noTrade: true },
      { ...sample[0], contract: { status: 'planned' } },
      { ...sample[0], pnl: null },
    ]),
    '2025-01-10',
  );
  assert.deepEqual(list, sample.slice(0, 10));
  const stats = progressStats(list, 2, 3);
  assert.equal(stats.series[4].rate, 50);
  assert.equal(stats.series.at(-1).rate, 50);
  assert.equal(stats.planRate, 50);
  assert.equal(stats.worstDrawdown, -9);
  assert.equal(stats.series.at(-1).net, stats.total);
});
test('Simulations require both outcomes, bound stress cases and are repeatable', () => {
  assert.equal(scenarios(sample.slice(0, 9)), null);
  assert.equal(scenarios(sample.map((t) => ({ ...t, pnl: 2 }))), null);
  const args = { horizon: 10, runs: 200, base: 42, goal: 145 };
  const s = scenarios(sample, args);
  assert.deepEqual(s, scenarios(sample, args));
  assert.equal(s.goalRate, 0);
  assert.equal(s.path[0].median, 42);
  assert.equal(s.best, 142);
  assert.equal(s.worst, -48);
  assert.equal(s.path.length, 11);
  assert.ok(s.path.every((p) => p.low <= p.median && p.median <= p.high));
  assert.equal(s.end.pace, 52.83);
  assert.ok(s.adverseDrawdown <= 0);
});
test('Mistake costs stay separated by market', () => {
  const rows = ['IN', 'US', 'GLOBAL'].map((market, i) => ({
    ...sample[0],
    market,
    id: String(i),
    pnl: -2,
    followedPlan: false,
  }));
  const result = mistakeFeed(rows, {}, sample[0].date);
  const groups = result.week.filter((x) => x.code === 'offplan');
  assert.equal(groups.length, 3);
  assert.ok(groups.every((g) => g.cost === -2));
});

test('Paged history includes every journal, deduplicates overlaps and stops after sign-out', async () => {
  const calls = [];
  const list = async ({ includeContracts, skip = 0 }) => {
    assert.equal(includeContracts, 1);
    calls.push(skip);
    return {
      trades: [sample[0], sample[1], sample[1], sample[2], sample[3]].slice(skip, skip + 2),
      total: 5,
    };
  };
  assert.deepEqual(await loadHistory(list), sample.slice(0, 4));
  assert.deepEqual(calls, [0, 2, 4]);
  calls.length = 0;
  await loadHistory(list, () => false);
  assert.deepEqual(calls, [0]);
});
