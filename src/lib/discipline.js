// Discipline maths: trading guard, monk mode, body composition and learning. Pure functions.
import { ymd, addDays, parseYmd } from './dates.js';

const r1 = (n) => Math.round(n * 10) / 10;
const sum = (xs, f = (x) => x) => xs.reduce((a, x) => a + (Number(f(x)) || 0), 0);

// ------------------------------------------------------------------ Trading guard
export const DEFAULT_GUARD = {
  enabled: true, lock: true,
  dailyLossLimit: 0, maxTradesPerDay: 0, // USD journal
  inLossLimit: 0, inMaxTrades: 0, // Indian markets (₹)
  maxLossStreak: 2, cooldownMin: 30, // losses in a row → forced break
};
export const guardOf = (settings) => ({ ...DEFAULT_GUARD, ...(settings?.guardrails || {}) });

const stamp = (t) => {
  if (t.exitTime && /^\d{2}:\d{2}/.test(t.exitTime)) return parseYmd(t.date).getTime() + (+t.exitTime.slice(0, 2) * 60 + +t.exitTime.slice(3, 5)) * 60000;
  return t.createdAt ? Date.parse(t.createdAt) : parseYmd(t.date).getTime();
};

/**
 * Where you stand today against your own rules.
 * state: clear | caution | cooldown | locked, plus the reasons and when a cooldown ends.
 */
export function guardStatus(trades, settings, market = 'GLOBAL', now = new Date()) {
  const g = guardOf(settings);
  const day = ymd(now);
  const mine = trades.filter((t) => (t.market || 'GLOBAL') === market && t.date === day && !t.noTrade).sort((a, b) => stamp(a) - stamp(b));
  const pnl = sum(mine, (t) => t.pnl);
  const limit = market === 'IN' ? g.inLossLimit : g.dailyLossLimit;
  const maxN = market === 'IN' ? g.inMaxTrades : g.maxTradesPerDay;
  let streak = 0;
  for (let i = mine.length - 1; i >= 0 && (mine[i].pnl || 0) < 0; i--) streak++;
  const last = mine.at(-1);
  const out = { state: 'clear', reasons: [], trades: mine.length, maxTrades: maxN || null, pnl, limit: limit || null, streak, until: null, ruleBreaks: mine.filter((t) => t.ruleBreak).length };
  if (!g.enabled) return { ...out, state: 'off' };
  if (limit > 0 && pnl <= -limit) { out.state = 'locked'; out.reasons.push(`Daily loss limit reached (${market === 'IN' ? '₹' : '$'}${limit.toLocaleString('en-IN')}). Done for today.`); }
  if (maxN > 0 && mine.length >= maxN) { out.state = 'locked'; out.reasons.push(`${mine.length} of ${maxN} trades taken. Done for today.`); }
  if (out.state !== 'locked' && g.maxLossStreak > 0 && streak >= g.maxLossStreak && last) {
    const until = stamp(last) + (g.cooldownMin || 30) * 60000;
    if (until > now.getTime()) { out.state = 'cooldown'; out.until = new Date(until); out.reasons.push(`${streak} losses in a row. Step away until ${new Date(until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`); }
  }
  if (out.state === 'clear') {
    if (limit > 0 && pnl <= -0.7 * limit) out.reasons.push(`Down ${Math.round((-pnl / limit) * 100)}% of today's loss limit. Only A+ setups.`);
    if (maxN > 0 && mine.length === maxN - 1) out.reasons.push('One trade left today. Make it count, or don’t take it.');
    if (g.maxLossStreak > 1 && streak === g.maxLossStreak - 1) out.reasons.push(`One more loss starts a ${g.cooldownMin}-minute cool-down.`);
    if (out.reasons.length) out.state = 'caution';
  }
  return out;
}
export const GUARD_LABEL = { clear: 'Clear to trade', caution: 'Caution', cooldown: 'Cool-down', locked: 'Locked for today', off: 'Guard off' };

/**
 * Revenge and tilt patterns over a set of trades: re-entries within 15 minutes of a loss,
 * trades after hitting a limit, size jumps after a loss, tagged emotions.
 */
export function tiltReport(trades) {
  const real = trades.filter((t) => !t.noTrade).sort((a, b) => stamp(a) - stamp(b));
  let quick = 0, quickNet = 0, upsized = 0;
  for (let i = 1; i < real.length; i++) {
    const p = real[i - 1], t = real[i];
    if (p.date !== t.date || (p.pnl || 0) >= 0) continue;
    if (stamp(t) - stamp(p) <= 15 * 60000) { quick++; quickNet += t.pnl || 0; }
    const ps = p.india?.qty ?? p.size, ts = t.india?.qty ?? t.size;
    if (ps && ts && ts > ps * 1.25) upsized++;
  }
  const tagged = real.filter((t) => (t.emotionsNeg || []).some((e) => ['Revenge', 'Fomo', 'Frustrated', 'Greedy'].includes(e)));
  const offPlan = real.filter((t) => t.followedPlan === false);
  return {
    n: real.length, quickAfterLoss: quick, quickNet, upsizedAfterLoss: upsized,
    tilted: tagged.length, tiltedNet: sum(tagged, (t) => t.pnl),
    offPlan: offPlan.length, offPlanNet: sum(offPlan, (t) => t.pnl),
    ruleBreaks: real.filter((t) => t.ruleBreak).length, ruleBreakNet: sum(real.filter((t) => t.ruleBreak), (t) => t.pnl),
    planRate: real.length ? ((real.length - offPlan.length) / real.length) * 100 : null,
  };
}

// ------------------------------------------------------------------ Monk mode
export const MONK_PRESETS = [
  { id: 'wake', label: 'Wake by 5:30' }, { id: 'nosocial', label: 'No social media' }, { id: 'workout', label: 'Workout 45 min' },
  { id: 'clean', label: 'Clean eating, no sugar' }, { id: 'learn', label: '1 h backtest or study' }, { id: 'journal', label: 'Journal every trade' },
  { id: 'rules', label: 'No rule breaks in trading' }, { id: 'read', label: 'Read 20 pages' }, { id: 'meditate', label: 'Meditate 10 min' },
  { id: 'sleep', label: 'Sleep by 10:30' }, { id: 'water', label: '3 L water' }, { id: 'nofap', label: 'No porn' },
];

export function monkProgress(ch, now = new Date()) {
  if (!ch) return null;
  const today = ymd(now);
  const elapsed = Math.floor((parseYmd(today) - parseYmd(ch.start)) / 864e5) + 1; // day number today
  const dayNo = Math.max(0, Math.min(elapsed, ch.days));
  const nRules = ch.rules.length || 1;
  const checks = ch.checks || {};
  const days = Array.from({ length: ch.days }, (_, i) => {
    const date = addDays(ch.start, i);
    const kept = (checks[date] || []).filter((id) => ch.rules.some((r) => r.id === id)).length;
    return { i: i + 1, date, kept, perfect: kept === nRules, future: date > today, today: date === today };
  });
  const past = days.filter((d) => !d.future);
  const perfect = past.filter((d) => d.perfect).length;
  // Streak of perfect days, counting back from today (today counts only once it's perfect)
  let streak = 0;
  for (let i = past.length - 1; i >= 0; i--) { if (past[i].perfect) streak++; else if (past[i].today) continue; else break; }
  const keptAll = sum(past, (d) => d.kept);
  const byRule = ch.rules.map((r) => ({ ...r, kept: past.filter((d) => (checks[d.date] || []).includes(r.id)).length }));
  return {
    dayNo, days, elapsed, started: elapsed >= 1, finished: elapsed > ch.days,
    perfect, streak, rate: past.length ? (keptAll / (past.length * nRules)) * 100 : 0,
    todayKept: checks[today] || [], byRule: byRule.sort((a, b) => a.kept - b.kept),
    left: Math.max(0, ch.days - Math.max(elapsed, 0)),
  };
}

// ------------------------------------------------------------------ Body
const age = (birthYear, now = new Date()) => (birthYear ? now.getFullYear() - birthYear : null);
/** Basal metabolic rate (Mifflin–St Jeor) */
export function bmr(p, weight) {
  const a = age(p.birthYear);
  if (!weight || !p.heightCm || a == null) return null;
  return Math.round(10 * weight + 6.25 * p.heightCm - 5 * a + (p.sex === 'female' ? -161 : 5));
}
/** Body fat % from tape measurements (US Navy method), when the scale doesn't give one */
export function navyBodyFat(p, d) {
  const h = p.heightCm, w = d.waist, n = d.neck, hip = d.hip;
  if (!h || !w || !n || w <= n) return null;
  const v = p.sex === 'female'
    ? (hip ? 495 / (1.29579 - 0.35004 * Math.log10(w + hip - n) + 0.221 * Math.log10(h)) - 450 : null)
    : 495 / (1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h)) - 450;
  return v != null && v > 2 && v < 60 ? r1(v) : null;
}
export const intakeOf = (d) => (d?.foods?.length ? sum(d.foods, (f) => f.kcal) : d?.calories ?? null);
export const macrosOf = (d) => ({ protein: d?.foods?.length ? sum(d.foods, (f) => f.protein) : d?.protein ?? null, carbs: d?.foods?.length ? sum(d.foods, (f) => f.carbs) : d?.carbs ?? null, fat: d?.foods?.length ? sum(d.foods, (f) => f.fat) : d?.fat ?? null });

/**
 * The weight journey from daily logs: smoothed weight, weekly rate, fat and lean mass,
 * energy balance and a projected date for the goal.
 */
export function bodyJourney(days, profile = {}, now = new Date()) {
  const logs = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const withW = logs.filter((d) => d.weight > 0);
  // 7-day average weight, so one salty dinner doesn't look like a gain
  const series = withW.map((d, i) => {
    const win = withW.slice(0, i + 1).filter((x) => x.date > addDays(d.date, -7));
    const bf = d.bodyFat || navyBodyFat(profile, d);
    return { date: d.date, weight: d.weight, trend: r1(sum(win, (x) => x.weight) / win.length), bodyFat: bf, fat: bf ? r1((d.weight * bf) / 100) : null, lean: bf ? r1(d.weight - (d.weight * bf) / 100) : null };
  });
  const first = series[0], last = series.at(-1);
  // Weekly rate from a straight-line fit over the last 28 days
  const recent = series.filter((s) => s.date > addDays(ymd(now), -28));
  let weekly = null;
  if (recent.length >= 4) {
    const xs = recent.map((s) => (parseYmd(s.date) - parseYmd(recent[0].date)) / 864e5), ys = recent.map((s) => s.weight);
    const mx = sum(xs) / xs.length, my = sum(ys) / ys.length;
    const den = sum(xs.map((x) => (x - mx) ** 2));
    if (den > 0) weekly = Math.round((sum(xs.map((x, i) => (x - mx) * (ys[i] - my))) / den) * 7 * 100) / 100;
  }
  const comp = series.filter((s) => s.fat != null);
  const c0 = comp[0], c1 = comp.at(-1);
  // Energy balance: what you ate vs what you burned (BMR × 1.2 + active energy from Apple Health)
  const energy = logs.map((d) => {
    const intake = intakeOf(d);
    const w = d.weight || last?.trend;
    const base = bmr(profile, w);
    const burn = base ? Math.round(base * 1.2 + (d.activeKcal || 0)) : null;
    return { date: d.date, intake, burn, balance: intake != null && burn != null ? intake - burn : null, active: d.activeKcal ?? null, steps: d.steps ?? null };
  });
  const bal = energy.filter((e) => e.balance != null);
  const goal = profile.goalWeight;
  let eta = null;
  if (goal && last && weekly && Math.sign(goal - last.trend) === Math.sign(weekly) && weekly !== 0) {
    const weeks = (goal - last.trend) / weekly;
    if (weeks > 0 && weeks < 260) eta = addDays(ymd(now), Math.round(weeks * 7));
  }
  return {
    series, energy, start: first, now: last, weekly, eta, goal,
    lost: first && last ? r1(first.trend - last.trend) : null,
    fatLost: c0 && c1 && c0 !== c1 ? r1(c0.fat - c1.fat) : null,
    leanGained: c0 && c1 && c0 !== c1 ? r1(c1.lean - c0.lean) : null,
    bodyFat: c1?.bodyFat ?? null,
    avgBalance: bal.length ? Math.round(sum(bal, (e) => e.balance) / bal.length) : null,
    // 7,700 kcal ≈ 1 kg of body fat
    expectedFatKg: bal.length ? r1(-sum(bal, (e) => e.balance) / 7700) : null,
    bmr: bmr(profile, last?.trend),
  };
}
/** A daily calorie target for losing about `rate` kg a week (default 0.5) */
export function calorieTarget(profile, weight, active = 300, rate = 0.5) {
  const b = bmr(profile, weight);
  if (!b) return null;
  const floor = profile.sex === 'female' ? 1200 : 1500;
  return Math.max(floor, Math.round((b * 1.2 + active - (rate * 7700) / 7) / 50) * 50);
}

// ------------------------------------------------------------------ Learning
export const LEARN_KINDS = [
  { value: 'backtest', label: 'Backtest' }, { value: 'study', label: 'Study' }, { value: 'review', label: 'Chart review' },
  { value: 'course', label: 'Course' }, { value: 'reading', label: 'Reading' }, { value: 'other', label: 'Other' },
];
export function learnStats(logs, now = new Date(), dailyGoal = 60) {
  const today = ymd(now);
  const byDay = new Map();
  for (const l of logs) byDay.set(l.date, (byDay.get(l.date) || 0) + (l.minutes || 0));
  let streak = 0;
  for (let d = today; ; d = addDays(d, -1)) {
    if ((byDay.get(d) || 0) >= Math.min(dailyGoal, 15)) streak++;
    else if (d === today) continue;
    else break;
    if (streak > 3650) break;
  }
  const week = logs.filter((l) => l.date > addDays(today, -7));
  const bt = logs.filter((l) => l.kind === 'backtest' && l.trades > 0);
  const btTrades = sum(bt, (l) => l.trades), btWins = sum(bt, (l) => l.wins);
  return {
    today: byDay.get(today) || 0, weekMin: sum(week, (l) => l.minutes), totalMin: sum(logs, (l) => l.minutes), streak,
    byKind: LEARN_KINDS.map((k) => ({ ...k, min: sum(logs.filter((l) => (l.kind || 'other') === k.value), (l) => l.minutes) })).filter((k) => k.min > 0),
    backtest: { sessions: bt.length, trades: btTrades, winRate: btTrades ? (btWins / btTrades) * 100 : null, r: sum(bt, (l) => l.r) },
    last14: Array.from({ length: 14 }, (_, i) => { const d = addDays(today, i - 13); return { date: d, min: byDay.get(d) || 0 }; }),
  };
}

// ------------------------------------------------------------------ To-dos
/** Does a to-do show on this day, and is it done there? */
export function todoOn(t, day) {
  const dow = parseYmd(day).getDay();
  if (t.repeat === 'daily') return t.date ? day >= t.date : true;
  if (t.repeat === 'weekdays') return dow > 0 && dow < 6 && (!t.date || day >= t.date);
  if (t.repeat === 'weekly') return t.date ? day >= t.date && parseYmd(t.date).getDay() === dow : true;
  return !t.date || t.date === day || (t.date < day && !t.done); // undated, today, or overdue
}
export const todoDone = (t, day) => (t.repeat && t.repeat !== 'none' ? (t.doneOn || []).includes(day) : !!t.done);

// ------------------------------------------------------------------ Profile: strong and weak sides
/** Short tags for what works and what costs you, from your own trades (needs a few trades) */
export function tradingSides(trades) {
  const real = trades.filter((t) => !t.noTrade);
  if (real.length < 5) return { strong: [], weak: [] };
  const groups = (key) => {
    const m = new Map();
    for (const t of real) for (const k of [].concat(key(t) || [])) { if (!k) continue; const g = m.get(k) || { k, n: 0, pnl: 0, wins: 0 }; g.n++; g.pnl += t.pnl || 0; if ((t.pnl || 0) > 0) g.wins++; m.set(k, g); }
    return [...m.values()];
  };
  const strong = [], weak = [];
  const best = (gs, min) => gs.filter((g) => g.n >= min && g.pnl > 0).sort((a, b) => b.pnl - a.pnl)[0];
  const worst = (gs, min) => gs.filter((g) => g.n >= min && g.pnl < 0).sort((a, b) => a.pnl - b.pnl)[0];
  const sess = groups((t) => (t.session && !['No session', 'NSE'].includes(t.session) ? t.session : null));
  const pb = groups((t) => t.playbook);
  const pos = groups((t) => t.emotionsPos);
  const neg = groups((t) => t.emotionsNeg);
  const s1 = best(sess, 3); if (s1) strong.push(`${s1.k} session`);
  const p1 = best(pb, 3); if (p1) strong.push(p1.k);
  const e1 = best(pos, 2); if (e1) strong.push(e1.k);
  const tr = tiltReport(real);
  if (tr.planRate != null && tr.planRate >= 80) strong.push('Follows the plan');
  const winRate = (real.filter((t) => (t.pnl || 0) > 0).length / real.length) * 100;
  if (winRate >= 55) strong.push('High win rate');
  const n1 = worst(neg, 2); if (n1) weak.push(n1.k === 'Fomo' ? 'FOMO' : n1.k);
  const s2 = worst(sess, 3); if (s2 && s2.k !== s1?.k) weak.push(`${s2.k} session`);
  if (tr.quickAfterLoss >= 2) weak.push('Revenge re-entries');
  if (tr.upsizedAfterLoss >= 1) weak.push('Sizing up after losses');
  if (tr.offPlan >= 2 && tr.offPlanNet < 0) weak.push('Breaking the plan');
  if (tr.ruleBreaks) weak.push('Ignoring the guard');
  // "Revenge" as an emotion tag and the re-entry pattern say the same thing: show it once
  const w = weak.includes('Revenge re-entries') ? weak.filter((x) => x !== 'Revenge') : weak;
  return { strong: [...new Set(strong)].slice(0, 4), weak: [...new Set(w)].slice(0, 4) };
}
