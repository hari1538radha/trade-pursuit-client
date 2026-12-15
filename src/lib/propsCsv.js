import { cleanCharges, chargesTotal } from './charges.js';
import { csvRows } from './csv.js';

/** Your own purchases and payouts from a spreadsheet: type,date,firm,amount[,gross,fee,program,status,account,note] */
export function parsePropsCsv(text) {
  const header = text.trimStart().split(/\r?\n/, 1)[0];
  const delimiter = header.includes('\t') ? '\t' : header.includes(';') ? ';' : ',';
  const rows = csvRows(text, delimiter);
  if (!rows.length) return { purchases: [], payouts: [], errors: ['The file is empty'] };
  const head = rows[0].map((h) => h.toLowerCase().replace(/[^a-z]/g, ''));
  let skipped = 0;
  const col = (names) => head.findIndex((h) => names.includes(h));
  const ix = {
    inr: col(['inr', 'debitinr']),
    source: col(['source']),
    type: col(['type', 'kind']),
    date: col(['date']),
    firm: col(['firm', 'propfirm', 'company']),
    amount: col(['amount', 'fee', 'net', 'usd', 'value', 'feeusd', 'netusd']),
    gross: col(['gross', 'grossusd']),
    wfee: col(['withdrawalfee', 'payoutfee', 'costsusd']),
    rise: col(['rise', 'risefee']),
    bank: col(['bank', 'bankcharges', 'bankfee']),
    other: col(['other', 'othercharges']),
    program: col(['program', 'size', 'plan']),
    status: col(['status']),
    account: col(['account']),
    note: col(['note', 'notes', 'comment']),
  };
  const errors = [];
  if (ix.date < 0 || ix.firm < 0 || ix.amount < 0)
    return {
      purchases: [],
      payouts: [],
      errors: ['The first row must name the columns, at least: type, date, firm, amount'],
    };
  const purchases = [],
    payouts = [];
  const ymd = (v) => {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v) || null;
    if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    const d = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v);
    return d ? `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}` : null;
  };
  const num = (v) => {
    const t = String(v || '').replace(/[$,₹\s]/g, '');
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };
  rows.slice(1).forEach((l, i) => {
    const c = l.map((v) => v.trim()),
      get = (k) => (ix[k] >= 0 ? c[ix[k]] || '' : '');
    if (get('source') === 'Synced') {
      skipped++;
      return;
    }
    const date = ymd(get('date')),
      firm = get('firm').slice(0, 60),
      amt = num(get('amount'));
    const t = get('type').toLowerCase() || (head.includes('netusd') ? 'payout' : 'purchase');
    if (!date || !firm || amt == null || amt < 0) {
      errors.push(`Row ${i + 2}: needs a date (YYYY-MM-DD or DD/MM/YYYY), a firm and an amount`);
      return;
    }
    if (/pay|with|receiv/.test(t)) {
      const charges = cleanCharges({
        rise: num(get('rise')),
        bank: num(get('bank')),
        other: num(get('other')),
      });
      const gross = num(get('gross')) ?? (charges ? amt + chargesTotal(charges) : amt),
        fee = charges ? chargesTotal(charges) : (num(get('wfee')) ?? Math.max(0, gross - amt));
      payouts.push({
        date,
        firm,
        gross,
        fee,
        net: amt,
        ...(charges && { charges }),
        account: get('account').slice(0, 60) || undefined,
        note: get('note').slice(0, 300) || undefined,
        src: 'CSV import',
      });
    } else
      purchases.push({
        date,
        firm,
        fee: amt,
        inr: num(get('inr')),
        program: get('program').slice(0, 60) || undefined,
        status: get('status').slice(0, 30) || undefined,
        note: get('note').slice(0, 300) || undefined,
        src: 'CSV import',
      });
  });
  return { purchases, payouts, errors, skipped };
}
