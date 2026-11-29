// Broad macro regime for the Terminal: growth and inflation scores built from several signals,
// plus policy and financial conditions. Every signal is compared with its own last 10 years
// (z-score) and only uses data that was public at the time.
import { series, valueAt, addDays, mean, stdev, lastLE } from '../lib/macro.js';

const S = (M, id) => (M?.series?.[id]?.points?.length ? series(M.series[id].points, M.series[id].lag || 0) : null);
const ann = (s, d, k) => { const a = valueAt(s, d), b = valueAt(s, d, k); return a && b ? ((a / b) ** (12 / k) - 1) * 100 : null; };
const yoy = (s, d) => { const a = valueAt(s, d), b = valueAt(s, d, 12); return a && b ? (a / b - 1) * 100 : null; };
const chg = (s, d, days) => { const a = valueAt(s, d), b = valueAt(s, addDays(d, -days)); return a != null && b != null ? a - b : null; };

export const SIGNALS = {
  growth: [
    { key: 'cfnai', label: 'Activity index (CFNAI, 3-month avg)', f: (x, d) => { const i = lastLE(x.CFNAI?.d || [], d); return i >= 2 ? mean(x.CFNAI.v.slice(i - 2, i + 1)) : null; } },
    { key: 'claims', label: 'Jobless claims trend (inverted)', f: (x, d) => { const a = valueAt(x.ICSA, d), b = mean([0, 4, 8, 13, 17, 21, 26, 30, 34, 39, 43, 47, 52].map((w) => valueAt(x.ICSA, addDays(d, -7 * w))).filter((v) => v != null)); return a && b ? -(a / b - 1) * 100 : null; } },
    { key: 'unemp', label: 'Unemployment trend (inverted)', f: (x, d) => { const i = lastLE(x.UNRATE?.d || [], d); return i >= 11 ? -(mean(x.UNRATE.v.slice(i - 2, i + 1)) - mean(x.UNRATE.v.slice(i - 11, i + 1))) : null; } },
    { key: 'ip', label: 'Industrial production, 6-month change', f: (x, d) => ann(x.INDPRO, d, 6) },
    { key: 'retail', label: 'Retail sales minus inflation, 6-month change', f: (x, d) => { const a = ann(x.RSAFS, d, 6), b = ann(x.CPIAUCSL, d, 6); return a != null && b != null ? a - b : null; } },
  ],
  inflation: [
    { key: 'core', label: 'Core CPI: last 3 months vs last 12', f: (x, d) => { const a = ann(x.CPILFESL, d, 3), b = yoy(x.CPILFESL, d); return a != null && b != null ? a - b : null; } },
    { key: 'ppi', label: 'PPI: last 3 months vs last 12', f: (x, d) => { const a = ann(x.PPIFIS, d, 3), b = yoy(x.PPIFIS, d); return a != null && b != null ? a - b : null; } },
    { key: 'be', label: 'Inflation expectations, 3-month change', f: (x, d) => chg(x.T10YIE, d, 91) },
    { key: 'cpi', label: 'Headline CPI, change in yearly rate over 3 months', f: (x, d) => { const a = yoy(x.CPIAUCSL, d), b = yoy(x.CPIAUCSL, addDays(d, -91)); return a != null && b != null ? a - b : null; } },
  ],
  conditions: [
    { key: 'nfci', label: 'Financial conditions (inverted)', f: (x, d) => { const v = valueAt(x.NFCI, d); return v == null ? null : -v; } },
    { key: 'hy', label: 'High-yield spread, 3-month change (inverted)', f: (x, d) => { const c = chg(x.BAMLH0A0HYM2, d, 91); return c == null ? null : -c; } },
    { key: 'real', label: 'Real yield, 3-month change (inverted)', f: (x, d) => { const c = chg(x.DFII10, d, 91); return c == null ? null : -c; } },
  ],
};
export const QUAD = {
  goldilocks: { label: 'Goldilocks', text: 'Growth improving, inflation easing', favours: 'Broad equities, especially quality growth and cyclicals' },
  reflation: { label: 'Reflation', text: 'Growth improving, inflation rising', favours: 'Commodities, energy, materials, financials' },
  slowdown: { label: 'Disinflationary slowdown', text: 'Growth slowing, inflation easing', favours: 'Bonds and defensive stocks; watch earnings risk' },
  stagflation: { label: 'Stagflation', text: 'Growth slowing, inflation rising', favours: 'Pricing power, strong balance sheets, selective commodities; hard for most stocks' },
};

function build(M) {
  const ids = ['CFNAI', 'ICSA', 'UNRATE', 'INDPRO', 'RSAFS', 'CPIAUCSL', 'CPILFESL', 'PPIFIS', 'T10YIE', 'NFCI', 'BAMLH0A0HYM2', 'DFII10', 'FEDFUNDS', 'DFEDTARU', 'DGS2'];
  return Object.fromEntries(ids.map((id) => [id, S(M, id)]));
}
const monthEnds = (from, to) => { const out = []; const d = new Date(from + 'T00:00:00Z'); for (let y = d.getUTCFullYear(), m = d.getUTCMonth(); ; m++) { const e = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10); if (e > to) break; out.push(e); } return out; };

/** Regime now and month by month, with each signal's z-score against its own last 10 years */
export function regimeHistory(M, today) {
  const x = build(M);
  const dates = [...monthEnds('2006-01-31', today), today];
  const raw = dates.map((d) => Object.fromEntries(Object.values(SIGNALS).flat().map((s) => [s.key, s.f(x, d)])));
  const z = (k, i) => {
    const v = raw[i][k]; if (v == null) return null;
    const hist = raw.slice(Math.max(0, i - 120), i).map((r) => r[k]).filter((u) => u != null);
    if (hist.length < 36) return null;
    const s = stdev(hist); return s ? Math.max(-2.5, Math.min(2.5, (v - mean(hist)) / s)) : null;
  };
  const rows = dates.map((d, i) => {
    const part = (grp) => SIGNALS[grp].map((s) => ({ ...s, raw: raw[i][s.key], z: z(s.key, i) })).filter((p) => p.z != null);
    const g = part('growth'), inf = part('inflation'), c = part('conditions');
    const gs = g.length >= 2 ? mean(g.map((p) => p.z)) : null, is = inf.length >= 2 ? mean(inf.map((p) => p.z)) : null, cs = c.length >= 2 ? mean(c.map((p) => p.z)) : null;
    const ff = x.DFEDTARU ? [valueAt(x.DFEDTARU, d), valueAt(x.DFEDTARU, addDays(d, -182))] : [null, null];
    const fed = ff[0] == null || ff[1] == null ? null : ff[0] - ff[1] <= -0.24 ? 1 : ff[0] - ff[1] >= 0.24 ? -1 : 0;
    const key = gs == null || is == null ? null : gs >= 0 ? (is >= 0 ? 'reflation' : 'goldilocks') : (is >= 0 ? 'stagflation' : 'slowdown');
    return { d, key, growth: gs, inflation: is, conditions: cs, fed, parts: { growth: g, inflation: inf, conditions: c }, y2chg: chg(x.DGS2, d, 91), credit: cs == null ? null : cs > 0.3 ? 'easing' : cs < -0.3 ? 'tightening' : 'steady' };
  }).filter((r) => r.key);
  return rows;
}

/** What each asset did after each regime: monthly closes -> forward returns */
export function forwardByRegime(rows, closes, horizons = [1, 3, 6]) {
  if (!closes?.length) return null;
  const d = closes.map((r) => r[0]), c = closes.map((r) => r[1]);
  const at = (day) => { const i = lastLE(d, day); return i >= 0 ? c[i] : null; };
  const addM = (day, n) => { const x = new Date(day + 'T00:00:00Z'); return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + n + 1, 0)).toISOString().slice(0, 10); };
  const lastDay = d.at(-1);
  const out = { all: {}, regime: {}, fed: {} };
  const push = (bucket, k, h, v) => { ((bucket[k] ||= {})[h] ||= []).push(v); };
  for (const r of rows.slice(0, -1)) {
    const p0 = at(r.d); if (!p0 || r.d < d[0]) continue;
    for (const h of horizons) { const e = addM(r.d, h); if (e > lastDay) continue; const v = (at(e) / p0 - 1) * 100; push(out.all, 'all', h, v); push(out.regime, r.key, h, v); if (r.fed != null) push(out.fed, r.fed, h, v); }
  }
  const sum = (o) => Object.fromEntries(Object.entries(o).map(([k, hs]) => [k, Object.fromEntries(Object.entries(hs).map(([h, xs]) => [h, { n: xs.length, mean: mean(xs), up: (xs.filter((v) => v > 0).length / xs.length) * 100 }]))]));
  return { all: sum(out.all).all, regime: sum(out.regime), fed: sum(out.fed) };
}
