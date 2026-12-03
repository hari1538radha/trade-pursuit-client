// Shared trade fields: sessions, emotions, how a trade ended, and what a new trade must have.

export const SESSIONS = ['Asia', 'London', 'NY AM', 'NY PM', 'No session'];
export const POS = ['Patient', 'Disciplined', 'Focused', 'Calm', 'Confident', 'Rule-Following', 'Selective', 'Prepared'];
export const NEG = ['Fomo', 'Revenge', 'Overconfident', 'Impatient', 'Fearful', 'Greedy', 'Distracted', 'Frustrated', 'Anxious'];
/** The short list Quick Log shows (the full lists stay in the full trade form) */
export const QUICK_POS = ['Calm', 'Confident', 'Patient', 'Focused'];
export const QUICK_NEG = ['Fomo', 'Fearful', 'Greedy', 'Revenge', 'Impatient', 'Distracted'];

export const EXIT_HOW = [
  { value: 'tp', label: 'Hit TP' },
  { value: 'sl', label: 'Hit SL' },
  { value: 'manual', label: 'Closed manually' },
  { value: 'be', label: 'Breakeven' },
];
export const SL_MOVED = [
  { value: 'no', label: "Didn't move" },
  { value: 'tighter', label: 'Moved closer' },
  { value: 'wider', label: 'Moved further' },
];
export const exitHowLabel = (v) => EXIT_HOW.find((x) => x.value === v)?.label || '';

const num = (v) => { const n = parseFloat(String(v ?? '').replace(/[$,]/g, '')); return Number.isFinite(n) ? n : null; };

/** Planned and realized R from prices (null when they can't be worked out) */
export function rrFromPrices({ entry, exit, stopLoss, target, direction }) {
  const e = num(entry), x = num(exit), sl = num(stopLoss), tp = num(target);
  if (e == null || sl == null || e === sl) return { plannedRR: null, realizedRR: null };
  const risk = Math.abs(e - sl);
  return {
    plannedRR: tp == null ? null : +(Math.abs(tp - e) / risk).toFixed(2),
    realizedRR: x == null ? null : +(((direction === 'short' ? e - x : x - e)) / risk).toFixed(2),
  };
}

/** Guess how it ended from the prices: at the stop → SL, at the target → TP, at entry → breakeven */
export function guessExit({ entry, exit, stopLoss, target }) {
  const e = num(entry), x = num(exit), sl = num(stopLoss), tp = num(target);
  if (x == null) return '';
  const near = (a, b) => a != null && Math.abs(a - b) <= Math.max(Math.abs(b) * 0.0002, 1e-9);
  if (near(sl, x)) return 'sl';
  if (near(tp, x)) return 'tp';
  if (near(e, x)) return 'be';
  return 'manual';
}

/** What a new trade still needs (Quick Log and the full form): [] when complete */
export function missingFields(f) {
  const miss = [];
  if (!f.session) miss.push('session');
  if (!(f.emotionsPos || []).length && !(f.emotionsNeg || []).length) miss.push('emotion');
  if (num(f.entry) == null) miss.push('entry');
  if (num(f.exit) == null) miss.push('exit');
  if (num(f.stopLoss) == null) miss.push('stop loss');
  if (num(f.target) == null) miss.push('take profit');
  if (!f.exitHow) miss.push('how it ended');
  return miss;
}
