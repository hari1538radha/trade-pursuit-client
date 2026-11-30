// Mirrors the server's src/lib/permissions.js: what each admin can open.
export const JOURNAL_PERMS = [
  ['options', 'Options'], ['stocks', 'Stocks'], ['goldbach', 'Goldbach'], ['levels', 'Daily levels'],
  ['notes', 'Notes'], ['quiz', 'Quiz'], ['calm', 'Calm'], ['payouts', 'Payouts'], ['money', 'Money'],
  ['lifestyle', 'Lifestyle'], ['traders', 'Traders (read every journal)'],
];
export const TERMINAL_MODULES = ['GLOBE', 'MON', 'HEAT', 'MOVE', 'WATCH', 'CHART', 'PERF', 'FXC', 'NEWS', 'ECO', 'REGIME', 'CAL', 'DESK', 'SECT', 'BRDTH', 'SENT', 'FLOW', 'EQ', 'SCORE', 'QUANT', 'RISK', 'LEARN'];
export const TERMINAL_PERMS = TERMINAL_MODULES.map((m) => `terminal:${m}`);
export const ALL_PERMS = [...JOURNAL_PERMS.map(([k]) => k), ...TERMINAL_PERMS];

/** Same rule as the server: super admin = everything; admin without a saved list = everything */
export function can(user, key) {
  const role = user?.role;
  if (role === 'superadmin') return true;
  if (role !== 'admin') return false;
  if (!Array.isArray(user.perms)) return true;
  return user.perms.includes(key);
}
export const canAnyTerminal = (user) => TERMINAL_PERMS.some((k) => can(user, k));

/** Terminal screens by group, for the Access page (labels match the Terminal's menu) */
export const TERMINAL_GROUPS = [
  ['Live', [['GLOBE', '3D world'], ['MON', 'Market monitor'], ['HEAT', 'Heat maps'], ['MOVE', 'Top movers'], ['WATCH', 'Watchlists'], ['CHART', 'Chart wall'], ['PERF', 'Performance'], ['FXC', 'Currency strength'], ['NEWS', 'Live news']]],
  ['Macro', [['ECO', 'Economy'], ['REGIME', 'Regime & outlook'], ['CAL', 'Calendar'], ['DESK', 'Gold & Nasdaq desk']]],
  ['Markets', [['SECT', 'Sectors & rotation'], ['BRDTH', 'Breadth'], ['SENT', 'Risk appetite'], ['FLOW', 'Positioning']]],
  ['Research', [['EQ', 'Security analysis'], ['SCORE', 'Scorecard & plan'], ['QUANT', 'Quant lab'], ['RISK', 'Sizing & portfolio'], ['LEARN', 'Process & glossary']]],
];
/** Ready-made levels (same as the server's LEVELS) */
export const LEVELS = [
  { key: 'full', label: 'Full admin', perms: ALL_PERMS },
  { key: 'terminal', label: 'Terminal only', perms: TERMINAL_PERMS },
  { key: 'journal', label: 'Journal tools only', perms: JOURNAL_PERMS.map(([k]) => k).filter((k) => k !== 'traders') },
  { key: 'markets', label: 'Markets viewer', perms: ['terminal:GLOBE', 'terminal:MON', 'terminal:HEAT', 'terminal:MOVE', 'terminal:WATCH', 'terminal:CHART', 'terminal:PERF', 'terminal:FXC', 'terminal:NEWS', 'terminal:SECT', 'terminal:BRDTH', 'terminal:EQ', 'terminal:LEARN', 'levels', 'stocks'] },
];
