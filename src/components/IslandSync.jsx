import { useEffect } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { useGuard } from './Guard.jsx';
import { islandDay, islandEnd } from '../lib/island.js';
import { GUARD_LABEL } from '../lib/discipline.js';
import { inr } from '../lib/india.js';
import { isNative } from '../lib/native.js';

/** Xcode app: keep the Dynamic Island showing today's trading (when it's switched on in To-do → Daily notes) */
export default function IslandSync() {
  const { settings } = useApp();
  const usd = useGuard('GLOBAL');
  const ind = useGuard('IN');
  const on = !!settings.notify?.island;
  useEffect(() => {
    if (!isNative()) return;
    if (!on) { islandEnd(); return; }
    if (usd.state === 'cooldown' || ind.state === 'cooldown') return; // the cool-down countdown owns the island
    const main = ind.trades > usd.trades ? ind : usd;
    const fmt = main === ind ? inr(main.pnl, { sign: true }) : `${main.pnl < 0 ? '−' : '+'}$${Math.abs(Math.round(main.pnl)).toLocaleString('en-US')}`;
    islandDay({ pnl: fmt, trades: main.trades, cap: main.maxTrades, guard: GUARD_LABEL[main.state], positive: main.pnl >= 0 }).catch(() => {});
  }, [on, usd.pnl, usd.trades, usd.state, ind.pnl, ind.trades, ind.state]);
  return null;
}
