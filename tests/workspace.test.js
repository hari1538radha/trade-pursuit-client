import { parsePropsCsv } from '../src/lib/propsCsv.js';
import { fromCSV, toCSV } from '../src/lib/csv.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconcile } from '../src/lib/reconcile.js';
import { propAnalysis } from '../src/lib/personal.js';
import { csvField, recordsCsv, tradeRecords } from '../src/lib/records.js';
import { recordsPdf } from '../src/lib/recordsPdf.js';
import { periodStats, summary } from '../src/lib/stats.js';

const date = '2025-03-12';
const account = (id, paid) => ({ id, firmName: 'Funding Pips', size: 10000, paid, purchasedAt: date });
const buy = (id, fee) => ({ id, date, firm: 'FundingPips', fee });

test('One recorded fee offsets only one exact synced fee and cannot be reused', () => {
  const rows = reconcile([account('a', 30), account('b', 30)], [buy('one', 30)], []);
  assert.equal(rows.buys.length, 2);
  assert.equal(rows.exactFees, 1);
  assert.equal(rows.matches.length, 0);
  assert.equal(propAnalysis(rows.buys, []).spent, 60);
});

test('Same-day grouped fees require an explicit decision that can be undone', () => {
  const accounts = [account('small', 20), account('large', 60)];
  const recorded = Object.freeze(buy('one', 79.94));
  const review = reconcile(accounts, [recorded], []);
  assert.equal(review.buys.length, 3);
  assert.equal(review.matches.length, 1);
  const { id, amount } = review.matches[0];
  assert.equal(amount, 80);
  assert.equal(reconcile(accounts, [recorded], [], { [id]: 'distinct' }).buys.length, 3);
  const linked = reconcile(accounts.slice().reverse(), [recorded], [], { [id]: 'linked' });
  assert.equal(linked.linkedFees, 2);
  assert.equal(linked.buys[0].links.length, 2);
  assert.equal(propAnalysis(linked.buys, []).spent, 79.94);
  assert.equal(reconcile(accounts, [recorded], [], {}).buys.length, 3);
  assert.equal(reconcile(accounts, [buy('one', 80.1)], [], { [id]: 'linked' }).linkedFees, 0);
});

test('Ambiguous, unrelated or different-day entries stay independent', () => {
  for (const rows of [
    [buy('a', 49.9), buy('b', 49.8)],
    [buy('a', 15)],
    [{ ...buy('a', 49.9), firm: 'Example' }],
    [{ ...buy('a', 49.9), date: '2025-03-11' }],
  ]) {
    const ledger = reconcile([account(1, 50)], rows, []);
    assert.equal(ledger.matches.length, 0);
    assert.equal(ledger.buys.length, rows.length + 1);
  }
});

test('Withdrawal matching uses net receipts, counts repeated payouts and preserves charges', () => {
  const reward = { date, amount: 120, gross: 125, charges: { bank: 2, rise: 3 } };
  const data = reconcile(
    [{ ...account('main', 0), payouts: [reward, reward] }],
    [],
    [{ id: 'x', firm: 'FundingPips', date, net: 120, gross: 125, fee: 5 }],
  );
  assert.equal(data.exactRewards, 1);
  assert.equal(data.pays.length, 2);
  const stats = propAnalysis([], data.pays);
  assert.equal(stats.net, 240);
  assert.equal(stats.fees, 10);
  assert.equal(stats.gross, 250);
});

test('Month buckets include gaps and round cumulative net cash to cents', () => {
  const stats = propAnalysis(
    [buy(1, 30.04), buy(2, 10.01)],
    [{ date: '2025-05-04', firm: 'FundingPips', net: 120.25 }],
  );
  assert.deepEqual(
    stats.monthly.map((m) => m.cum),
    [-40.05, -40.05, 80.2],
  );
  assert.equal(stats.monthly.at(-1).cum, stats.position);
  assert.equal(stats.monthly[1].count, 0);
  assert.deepEqual(propAnalysis([], []).monthly, []);
});

test('Daily and weekly views use journal thresholds and exclude no-trade days', () => {
  const trades = [
    { date, pnl: 3 },
    { date, pnl: 0.2 },
    { date: '2025-03-13', pnl: -1 },
    { date: '2025-03-21', noTrade: true },
  ];
  const weekly = periodStats(trades, true, 0.5);
  assert.equal(weekly.length, 1);
  assert.equal(weekly[0].days, 2);
  assert.equal(weekly[0].key, '2025-03-09');
  assert.equal(weekly[0].wr, 50);
  assert.equal(weekly[0].be, 1);
  assert.equal(periodStats(trades, false, 0.5)[1].wr, 100);
  assert.equal(tradeRecords(trades, 'Journal', summary(trades, 0.5)).rows.length, 3);
});

test('CSV protects spreadsheet text and preserves numbers, Unicode, quotes and line breaks', () => {
  for (const text of ['=1+1', '  +1', '-cmd', '\tname', '@X']) assert.equal(csvField(text), "'" + text);
  assert.equal(
    recordsCsv({ columns: ['Amount', 'Note'], rows: [[-1.5, '₹50, "hi"\nnext']] }),
    'Amount,Note\r\n-1.5,"₹50, ""hi""\nnext"',
  );
});

test('Long exports create multiple A4 landscape PDF pages', () => {
  const doc = recordsPdf({
    title: 'Example',
    columns: ['Date', 'Amount'],
    rows: Array.from({ length: 100 }, (_, i) => [date, i]),
  });
  assert.ok(doc.getNumberOfPages() > 1);
  assert.ok(doc.internal.pageSize.width > doc.internal.pageSize.height);
  assert.equal(doc.output().slice(0, 5), '%PDF-');
});

test('Journal CSV keeps a local calendar day and multiline notes containing commas and quotes', () => {
  const trade = { date, symbol: 'ABC', direction: 'short', pnl: -9.4, notes: 'Test, "idea"\nsecond line' };
  const restored = fromCSV(toCSV([trade]));
  assert.equal(restored.length, 1);
  for (const key of Object.keys(trade)) assert.equal(restored[0][key], trade[key]);
});

test('Ledger CSV recognizes net vs gross and skips copies of synced accounts', () => {
  const fees = parsePropsCsv(
    'Date,Firm,Program,Fee USD,Debit INR,Status,Source\n2025-05-06,Example,A,35,3010,active,Recorded\n2025-05-06,Example,B,65,,active,Synced',
  );
  assert.equal(fees.skipped, 1);
  assert.equal(fees.purchases.length, 1);
  assert.equal(fees.purchases[0].inr, 3010);
  const rewards = parsePropsCsv(
    'Date,Firm,Account,Gross USD,Costs USD,Net USD,Source\n2025-05-16,Example,A,200,10,190,Recorded',
  );
  assert.equal(rewards.purchases.length, 0);
  assert.equal(rewards.payouts[0].net, 190);
  assert.equal(rewards.payouts[0].fee, 10);
  assert.equal(rewards.payouts[0].gross, 200);
  assert.equal(parsePropsCsv('type;date;firm;amount\npurchase;06/05/2025;Example;35').purchases[0].fee, 35);
});
