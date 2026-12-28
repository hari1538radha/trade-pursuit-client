import { lotSizeOf, exchangeOf, tradeCharges, DEFAULT_BROKER } from './india.js';
import { today } from './dates.js';

export const isDerivative = (t) => !!t.contract || ['options', 'futures'].includes(t.india?.segment);
export function details(t) {
  if (t.contract) return t.contract;
  const i = t.india || {};
  return {
    segment: i.segment,
    right: i.optionType === 'CE' ? 'call' : i.optionType === 'PE' ? 'put' : null,
    strike: i.strike,
    expiry: i.expiry,
    exchange: i.exchange,
    contracts: i.lots,
    multiplier: i.lotSize,
    gross: i.gross,
    fees: i.charges?.total,
    status: 'closed',
  };
}
export const contractName = (t) => {
  const c = details(t);
  return [t.symbol, c.expiry, c.strike, c.right?.toUpperCase() || 'FUT'].filter(Boolean).join(' ');
};
export function draftFor(market, trade = {}, status = 'closed', symbol = '', segment = 'options') {
  const c = trade.contract || {},
    india = market === 'IN';
  return {
    symbol: trade.symbol || symbol,
    date: trade.date || today(),
    direction: trade.direction || 'long',
    status,
    segment: c.segment || segment,
    exchange: c.exchange || (india ? exchangeOf(symbol) : 'US'),
    product: c.product || 'NRML',
    right: c.right || 'call',
    strike: c.strike ?? '',
    expiry: c.expiry || '',
    contracts: c.contracts || 1,
    multiplier: c.multiplier ?? (india ? lotSizeOf(symbol) : null) ?? '',
    entry: trade.entry ?? '',
    exit: trade.exit ?? '',
    entryTime: trade.entryTime || '',
    exitTime: trade.exitTime || '',
    stopLoss: trade.stopLoss ?? '',
    target: trade.target ?? '',
    feeSource: c.feeSource || (india && status === 'closed' ? 'estimate' : 'manual'),
    fees: c.fees ?? '',
    followedPlan: trade.followedPlan !== false,
    playbook: trade.playbook || '',
    confluences: trade.confluences || [],
    emotionsPos: trade.emotionsPos || [],
    emotionsNeg: trade.emotionsNeg || [],
    mae: trade.mae ?? '',
    mfe: trade.mfe ?? '',
    exitHow: trade.exitHow || '',
    notes: trade.notes || '',
    grade: trade.grade || '',
    ruleBreak: trade.ruleBreak || '',
  };
}
const n = (v) => (v === '' || v == null ? null : Number(v));
const round = (v) => Math.round(v * 100) / 100;
export function prepareContract(f, market, settings = {}, prior) {
  const planning = f.status === 'planned',
    isOption = f.segment === 'options',
    india = market === 'IN';
  const entry = n(f.entry),
    exit = planning ? null : n(f.exit),
    contracts = n(f.contracts),
    multiplier = n(f.multiplier),
    long = f.direction === 'long';
  const stopLoss = n(f.stopLoss),
    target = n(f.target),
    qty = contracts * multiplier;
  const symbol = f.symbol.trim().toUpperCase();
  if (!symbol || !f.date || !f.expiry) return { error: 'Enter the symbol, trade date and expiry.' };
  if (f.expiry < f.date || (!planning && f.date > today()))
    return { error: 'Check the trade date and expiry. Future entries belong in Plans.' };
  if (isOption && !(n(f.strike) > 0)) return { error: 'Enter a positive strike price.' };
  if (!(
    contracts > 0 &&
    Number.isInteger(contracts) &&
    multiplier > 0 &&
    (!india || Number.isInteger(multiplier))
  ))
    return { error: 'Check the contract count and multiplier.' };
  if (!(entry > 0) || (!planning && (exit == null || exit < 0)) || stopLoss < 0 || target < 0)
    return { error: 'Check entry, exit and planned prices.' };
  if (
    planning &&
    (target == null ||
      stopLoss == null ||
      !(long ? stopLoss < entry && entry < target : target < entry && entry < stopLoss))
  )
    return { error: 'Place the stop and target on opposite sides of entry for this direction.' };
  const feeSource = india && !planning ? f.feeSource : 'manual';
  const estimate =
    feeSource === 'estimate'
      ? tradeCharges({ ...f, qty }, { ...DEFAULT_BROKER, ...settings.india?.broker })
      : null;
  const fees = round(estimate?.charges.total ?? n(f.fees) ?? 0);
  if (fees < 0 || !Number.isFinite(fees)) return { error: 'Total charges must be zero or more.' };
  const gross = planning ? null : round((exit - entry) * qty * (long ? 1 : -1));
  const original =
    prior?.contract?.status === 'planned' && !planning
      ? {
          date: prior.date,
          entry: prior.entry,
          target: prior.target,
          stopLoss: prior.stopLoss,
          notes: prior.notes,
        }
      : prior?.contract?.original;
  const contract = {
    status: f.status,
    segment: f.segment,
    exchange: f.exchange,
    expiry: f.expiry,
    strike: isOption ? n(f.strike) : null,
    right: isOption ? f.right : null,
    contracts,
    multiplier,
    fees,
    feeSource,
    gross,
    original,
    ...(india && { product: f.product }),
  };
  if (!planning && [n(f.mae), n(f.mfe)].some(v=>v!=null && (!Number.isFinite(v) || v<0 || v>1e12)))
    return { error: 'Record MAE and MFE as positive cash amounts or zero.' };
  const data = {
    market,
    date: f.date,
    symbol,
    entry,
    exit,
    stopLoss,
    target,
    entryTime: f.entryTime,
    exitTime: planning ? '' : f.exitTime,
    direction: f.direction,
    playbook: f.playbook,
    confluences: f.confluences || [],
    ...(!planning && {
      emotionsPos: f.emotionsPos || [],
      emotionsNeg: f.emotionsNeg || [],
      mae: n(f.mae), mfe: n(f.mfe), exitHow: f.exitHow || '',
    }),
    notes: f.notes,
    grade: f.grade,
    followedPlan: f.followedPlan,
    ruleBreak: f.ruleBreak,
    assetClass: isOption ? 'Options' : 'Futures',
    session: f.exchange,
    size: qty,
    pnl: planning ? null : round(gross - fees),
    contract,
  };
  if (india)
    data.india = {
      segment: f.segment,
      exchange: f.exchange,
      product: f.product,
      underlying: symbol,
      expiry: f.expiry,
      strike: contract.strike,
      optionType: isOption ? (f.right === 'call' ? 'CE' : 'PE') : null,
      lots: contracts,
      lotSize: multiplier,
      qty,
      gross,
      charges: { total: fees },
    };
  return {
    data,
    fees,
    gross,
    qty,
    stopResult: stopLoss == null ? null : round((stopLoss - entry) * (long ? 1 : -1) * qty - fees),
    targetResult: target == null ? null : round((target - entry) * (long ? 1 : -1) * qty - fees),
  };
}
