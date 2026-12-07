// Charges taken out of a payout on its way to you: Rise's fee, the bank's charges, anything else.
// All amounts are USD, like the rest of the payout.

export const CHARGES = [
  ['rise', 'Rise fee'],
  ['bank', 'Bank charges'],
  ['other', 'Other charges'],
];

const num = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? 0 : Number(v));
const r2 = (v) => Math.round(v * 100) / 100;

/** Total of { rise, bank, other } */
export const chargesTotal = (c) => r2(CHARGES.reduce((s, [k]) => s + Math.max(0, num(c?.[k])), 0));

/** Form values → stored numbers; nothing stored when every charge is empty */
export function cleanCharges(c) {
  const out = {};
  for (const [k] of CHARGES) { const v = num(c?.[k]); if (v > 0) out[k] = r2(v); }
  return Object.keys(out).length ? out : undefined;
}

/** Gross payout minus every charge (never below zero) */
export const netOf = (gross, c) => r2(Math.max(0, num(gross) - chargesTotal(c)));

/** "Rise $5 · Bank $12" for whichever charges are there */
export const chargesLabel = (c, fmt = (v) => `$${v.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`) =>
  CHARGES.filter(([k]) => num(c?.[k]) > 0).map(([k, l]) => `${l.split(' ')[0]} ${fmt(num(c[k]))}`).join(' · ');
