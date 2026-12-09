// Indian markets (NSE/BSE): instruments, lot sizes and the charges on every trade.
// Rates are the statutory ones; brokerage comes from your own settings. All amounts in ₹.

export const INDICES = [
  // [symbol, name, default lot size] — NSE revises lot sizes from time to time, so the form lets you change it
  ['NIFTY', 'Nifty 50', 65], ['BANKNIFTY', 'Nifty Bank', 30], ['FINNIFTY', 'Nifty Financial Services', 60],
  ['MIDCPNIFTY', 'Nifty Midcap Select', 120], ['NIFTYNXT50', 'Nifty Next 50', 25], ['SENSEX', 'BSE Sensex', 20], ['BANKEX', 'BSE Bankex', 30],
];
export const STOCKS = ['RELIANCE', 'HDFCBANK', 'ICICIBANK', 'INFY', 'TCS', 'SBIN', 'AXISBANK', 'KOTAKBANK', 'LT', 'ITC', 'BHARTIARTL', 'TATAMOTORS', 'M&M', 'MARUTI', 'BAJFINANCE', 'HINDUNILVR', 'SUNPHARMA', 'TATASTEEL', 'ADANIENT', 'WIPRO'];
export const lotSizeOf = (u) => INDICES.find(([s]) => s === String(u || '').toUpperCase())?.[2] || null;
export const exchangeOf = (u) => (['SENSEX', 'BANKEX'].includes(String(u || '').toUpperCase()) ? 'BSE' : 'NSE');

export const SEGMENTS = [
  { value: 'options', label: 'Options' },
  { value: 'futures', label: 'Futures' },
  { value: 'equity', label: 'Equity' },
];
export const PRODUCTS = {
  options: [{ value: 'NRML', label: 'NRML' }, { value: 'MIS', label: 'MIS (intraday)' }],
  futures: [{ value: 'NRML', label: 'NRML' }, { value: 'MIS', label: 'MIS (intraday)' }],
  equity: [{ value: 'MIS', label: 'Intraday (MIS)' }, { value: 'CNC', label: 'Delivery (CNC)' }],
};

// Budget 2026 raised STT on futures and options from 1 April 2026
const STT_CHANGE = '2026-04-01';
/** Statutory rates (fractions, not %) for a segment on a date */
export function rates(segment, product, exchange = 'NSE', date = '9999-12-31') {
  const newStt = date >= STT_CHANGE;
  if (segment === 'options') return {
    sttSell: newStt ? 0.0015 : 0.001, sttBuy: 0,
    exch: exchange === 'BSE' ? 0.000325 : 0.0003503,
    stampBuy: 0.00003,
  };
  if (segment === 'futures') return {
    sttSell: newStt ? 0.0005 : 0.0002, sttBuy: 0,
    exch: exchange === 'BSE' ? 0 : 0.0000173,
    stampBuy: 0.00002,
  };
  const delivery = product === 'CNC';
  return {
    sttSell: delivery ? 0.001 : 0.00025, sttBuy: delivery ? 0.001 : 0,
    exch: exchange === 'BSE' ? 0.0000375 : 0.0000297,
    stampBuy: delivery ? 0.00015 : 0.00003,
  };
}
const SEBI = 0.000001; // ₹10 per crore
const GST = 0.18;
const r2 = (n) => Math.round(n * 100) / 100;
const num = (v) => { const n = parseFloat(String(v ?? '').replace(/[₹,]/g, '')); return Number.isFinite(n) ? n : null; };

/** Your broker's fees, from Settings (defaults: ₹20 an order, free delivery) */
export const DEFAULT_BROKER = { name: '', perOrder: 20, pctCap: 0.03, deliveryFree: true, orders: 2 };

/**
 * One round trip: buy and sell value, gross P&L and every charge.
 * t: { segment, product, exchange, direction, entry, exit, qty, date, orders }
 */
export function tradeCharges(t, broker = DEFAULT_BROKER) {
  const entry = num(t.entry), exit = num(t.exit), qty = num(t.qty);
  if (entry == null || exit == null || !qty) return null;
  const long = t.direction !== 'short';
  const buy = (long ? entry : exit) * qty;
  const sell = (long ? exit : entry) * qty;
  const turnover = buy + sell;
  const R = rates(t.segment, t.product, t.exchange, t.date);
  const orders = Math.max(1, num(t.orders) || broker.orders || 2);
  let brokerage;
  if (t.segment === 'equity' && t.product === 'CNC' && broker.deliveryFree) brokerage = 0;
  else if (t.segment === 'options') brokerage = (broker.perOrder ?? 20) * orders;
  else {
    // ₹X an order or pctCap% of the order value, whichever is lower (equity intraday and futures)
    const per = broker.perOrder ?? 20, cap = (broker.pctCap ?? 0.03) / 100;
    brokerage = [buy, sell].map((v) => (cap > 0 ? Math.min(per, v * cap) : per)).reduce((a, b) => a + b, 0) * (orders / 2);
  }
  const stt = Math.round(sell * R.sttSell + buy * R.sttBuy); // STT is rounded to the rupee on contract notes
  const exchange = turnover * R.exch;
  const sebi = turnover * SEBI;
  const stamp = Math.round(buy * R.stampBuy);
  const gst = (brokerage + exchange + sebi) * GST;
  const total = brokerage + stt + exchange + sebi + stamp + gst;
  const gross = sell - buy;
  return {
    buy: r2(buy), sell: r2(sell), turnover: r2(turnover), gross: r2(gross),
    charges: { brokerage: r2(brokerage), stt: r2(stt), exchange: r2(exchange), sebi: r2(sebi), stamp: r2(stamp), gst: r2(gst), total: r2(total) },
    net: r2(gross - total),
    // How far price must move in your favour just to cover costs, in points
    breakeven: qty ? r2(total / qty) : null,
  };
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
/** "NIFTY 16 DEC 24500 CE", "BANKNIFTY DEC FUT", "RELIANCE" */
export function instrumentName(i = {}, symbol = '') {
  const u = i.underlying || symbol || '';
  const d = i.expiry ? new Date(`${i.expiry}T00:00:00`) : null;
  const exp = d ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : '';
  if (i.segment === 'options') return [u, exp, i.strike, i.optionType].filter(Boolean).join(' ');
  if (i.segment === 'futures') return [u, d ? MONTHS[d.getMonth()] : '', 'FUT'].filter(Boolean).join(' ');
  return u;
}

export const inr = (n, { sign = false, dec } = {}) => {
  if (n == null || !Number.isFinite(n)) return '—';
  const abs = Math.abs(n);
  const s = abs.toLocaleString('en-IN', { maximumFractionDigits: dec ?? (abs >= 1000 ? 0 : 2), minimumFractionDigits: 0 });
  return `${n < 0 ? '−' : sign && n > 0 ? '+' : ''}₹${s}`;
};

/** Summary of a list of Indian trades (net P&L after charges) */
export function indiaStats(trades) {
  const real = trades.filter((t) => !t.noTrade);
  const wins = real.filter((t) => (t.pnl || 0) > 0), losses = real.filter((t) => (t.pnl || 0) < 0);
  const sum = (xs, f) => xs.reduce((a, x) => a + (f(x) || 0), 0);
  const net = sum(real, (t) => t.pnl);
  const charges = sum(real, (t) => t.india?.charges?.total);
  const gross = sum(real, (t) => t.india?.gross ?? ((t.pnl || 0) + (t.india?.charges?.total || 0)));
  const bySeg = Object.fromEntries(SEGMENTS.map(({ value }) => { const xs = real.filter((t) => t.india?.segment === value); return [value, { n: xs.length, net: sum(xs, (t) => t.pnl) }]; }));
  const byU = new Map();
  for (const t of real) { const u = t.india?.underlying || t.symbol || '—'; const x = byU.get(u) || { u, n: 0, net: 0 }; x.n++; x.net += t.pnl || 0; byU.set(u, x); }
  const avgWin = wins.length ? sum(wins, (t) => t.pnl) / wins.length : 0;
  const avgLoss = losses.length ? sum(losses, (t) => t.pnl) / losses.length : 0;
  // Options buyers vs sellers, expiry-day trades
  const expiryDay = real.filter((t) => t.india?.expiry && t.india.expiry === t.date);
  return {
    n: real.length, net: r2(net), gross: r2(gross), charges: r2(charges),
    chargeShare: gross > 0 ? (charges / gross) * 100 : null,
    winRate: real.length ? (wins.length / real.length) * 100 : null,
    avgWin: r2(avgWin), avgLoss: r2(avgLoss), payoff: avgLoss ? Math.abs(avgWin / avgLoss) : null,
    bySeg, byUnderlying: [...byU.values()].map((x) => ({ ...x, net: r2(x.net) })).sort((a, b) => b.net - a.net),
    expiryDay: { n: expiryDay.length, net: r2(sum(expiryDay, (t) => t.pnl)) },
    ruleBreaks: real.filter((t) => t.ruleBreak).length,
  };
}
