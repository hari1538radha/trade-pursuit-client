import { chargesTotal } from './charges.js';
import { kfmt } from './format.js';

const names = new Map([
  ['fundingpips', 'FundingPips'],
  ['fundednext', 'FundedNext'],
  ['alphacapital', 'Alpha Capital'],
  ['ftmo', 'FTMO'],
]);
export function firmName(raw) {
  const text = String(raw || '').trim();
  return names.get(text.toLowerCase().replace(/[\s_-]+/g, '')) || text || 'Other';
}
const cents = (value) => Math.round(Number(value) * 100);
const group = (row) => row.date + '|' + row.firm.toLowerCase();
const key = (row, field) => group(row) + '|' + cents(row[field]);

// One recorded fee can cover only one exact match. Do not discard repeat trades or purchases.
function unmatched(manual, synced, field, used = new Set()) {
  const available = new Map();
  manual.forEach((row) => {
    const k = key(row, field);
    if (!available.has(k)) available.set(k, []);
    available.get(k).push(row);
  });
  return synced.filter((row) => {
    const k = key(row, field);
    const match = available.get(k)?.pop();
    if (!match) return true;
    used.add(match);
    return false;
  });
}

const normal = (row) => ({ ...row, firm: firmName(row.firm) });
const sorted = (rows) => rows.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
const sum = (rows) => rows.reduce((v, r) => v + cents(r.fee), 0);

// Review only full, same-day groups. With multiple manual rows there is no reliable allocation.
export function reconcile(accounts, buys, pays, decisions = {}) {
  const manual = buys.map(normal),
    withdrawals = pays.map(normal);
  const fees = [],
    rewards = [];
  for (const a of accounts) {
    const date = (a.purchasedAt || a.createdAt || '').slice(0, 10);
    const firm = firmName(a.firmName);
    const status =
      a.status === 'active' && a.kind === 'funded'
        ? 'funded'
        : a.status === 'passed' && a.phase === 'Phase 1'
          ? 'step 1 passed'
          : a.status;
    if (a.paid > 0)
      fees.push({
        id: 'acc-' + a.id,
        accountId: a.id,
        synced: true,
        date,
        firm,
        program: [kfmt(a.size), a.program, a.phase].filter(Boolean).join(' '),
        fee: Number(a.paid),
        status,
        note: a.name,
      });
    for (const [i, p] of (a.payouts || []).entries()) {
      rewards.push({
        id: 'acc-' + a.id + '-' + i,
        accountId: a.id,
        synced: true,
        date: p.date,
        firm,
        gross: Number(p.gross ?? p.amount),
        fee: chargesTotal(p.charges),
        charges: p.charges,
        net: Number(p.amount),
        account: a.name,
      });
    }
  }
  const used = new Set();
  const sBuys = unmatched(manual, fees, 'fee', used);
  const sPays = unmatched(withdrawals, rewards, 'net');
  const days = new Map();
  for (const row of [...manual, ...sBuys]) {
    if (used.has(row) || !row.date || !(row.fee > 0)) continue;
    const k = group(row);
    if (!days.has(k)) days.set(k, { manual: [], accounts: [] });
    days.get(k)[row.synced ? 'accounts' : 'manual'].push(row);
  }
  const matches = [],
    excluded = new Set();
  for (const { manual: recorded, accounts: linked } of days.values()) {
    if (recorded.length !== 1 || !linked.length) continue;
    const entry = recorded[0];
    const amount = sum(linked);
    // A small price discrepancy can reflect FX or discounts. Never decide on that basis alone.
    if (Math.abs(amount - cents(entry.fee)) > Math.min(500, Math.max(100, amount * 0.03))) continue;
    const id = JSON.stringify([
      group(entry),
      entry.id,
      cents(entry.fee),
      linked.map((a) => [a.id, cents(a.fee)]).sort(),
    ]);
    const decision = decisions[id];
    matches.push({ id, entry, linked, amount: amount / 100, decision });
    if (decision === 'linked') {
      linked.forEach((a) => excluded.add(a.id));
      entry.links = linked;
    }
  }
  return {
    buys: sorted([...manual, ...sBuys.filter((x) => !excluded.has(x.id))]),
    pays: sorted([...withdrawals, ...sPays]),
    matches,
    linkedFees: excluded.size,
    exactFees: fees.length - sBuys.length,
    exactRewards: rewards.length - sPays.length,
  };
}
