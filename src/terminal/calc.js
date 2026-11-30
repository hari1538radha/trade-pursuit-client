// Terminal maths: technicals, market structure, volume, quant statistics, relative strength,
// fundamentals from SEC filings, and the research scorecard. Pure functions, no React.
// Bars are [ymd, open, high, low, close, volume].

export const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
export function sd(xs) { if (xs.length < 2) return null; const m = mean(xs); return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)); }
export function corr(a, b) {
  const n = Math.min(a.length, b.length); if (n < 10) return null;
  const ma = mean(a.slice(0, n)), mb = mean(b.slice(0, n)); let x = 0, y = 0, z = 0;
  for (let i = 0; i < n; i++) { x += (a[i] - ma) * (b[i] - mb); y += (a[i] - ma) ** 2; z += (b[i] - mb) ** 2; }
  return y && z ? x / Math.sqrt(y * z) : null;
}
export function ols(x, y) { const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0; x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sxx += (v - mx) ** 2; }); const b = sxx ? sxy / sxx : 0; return { a: my - b * mx, b }; }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const last = (xs) => xs[xs.length - 1];

// ───────────── moving averages and oscillators ─────────────
export function sma(xs, n) { const out = new Array(xs.length).fill(null); let s = 0; xs.forEach((x, i) => { s += x; if (i >= n) s -= xs[i - n]; if (i >= n - 1) out[i] = s / n; }); return out; }
export function ema(xs, n) { const k = 2 / (n + 1); const out = []; let e = null; xs.forEach((x, i) => { e = e == null ? x : e + (x - e) * k; out.push(i >= n - 1 ? e : null); }); return out; }
export function rsi(c, n = 14) {
  const out = new Array(c.length).fill(null); let g = 0, l = 0;
  for (let i = 1; i < c.length; i++) {
    const d = c[i] - c[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) { g += up; l += dn; if (i === n) { g /= n; l /= n; out[i] = l ? 100 - 100 / (1 + g / l) : 100; } }
    else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; out[i] = l ? 100 - 100 / (1 + g / l) : 100; }
  }
  return out;
}
export function macd(c, f = 12, s = 26, sig = 9) {
  const ef = ema(c, f), es = ema(c, s);
  const line = c.map((_, i) => (ef[i] != null && es[i] != null ? ef[i] - es[i] : null));
  const start = line.findIndex((x) => x != null);
  const sl = new Array(c.length).fill(null);
  if (start >= 0) { const e = ema(line.slice(start), sig); e.forEach((v, i) => { sl[start + i] = v; }); }
  return { line, signal: sl, hist: line.map((v, i) => (v != null && sl[i] != null ? v - sl[i] : null)) };
}
export function trueRange(b) { return b.map((x, i) => (i ? Math.max(x[2] - x[3], Math.abs(x[2] - b[i - 1][4]), Math.abs(x[3] - b[i - 1][4])) : x[2] - x[3])); }
export function atr(b, n = 14) {
  const tr = trueRange(b), out = new Array(b.length).fill(null); let a = null;
  tr.forEach((t, i) => { if (i < n - 1) return; a = a == null ? mean(tr.slice(0, n)) : (a * (n - 1) + t) / n; out[i] = a; });
  return out;
}
export function adx(b, n = 14) {
  if (b.length < 2 * n + 2) return { adx: null, pdi: null, mdi: null };
  let tr = 0, p = 0, m = 0, a = null; const dx = [];
  let pdi = 0, mdi = 0;
  for (let i = 1; i < b.length; i++) {
    const up = b[i][2] - b[i - 1][2], dn = b[i - 1][3] - b[i][3];
    const t = Math.max(b[i][2] - b[i][3], Math.abs(b[i][2] - b[i - 1][4]), Math.abs(b[i][3] - b[i - 1][4]));
    const pp = up > dn && up > 0 ? up : 0, mm = dn > up && dn > 0 ? dn : 0;
    if (i <= n) { tr += t; p += pp; m += mm; if (i < n) continue; } else { tr = tr - tr / n + t; p = p - p / n + pp; m = m - m / n + mm; }
    pdi = tr ? (100 * p) / tr : 0; mdi = tr ? (100 * m) / tr : 0;
    const d = pdi + mdi ? (100 * Math.abs(pdi - mdi)) / (pdi + mdi) : 0;
    dx.push(d);
    if (dx.length === n) a = mean(dx); else if (dx.length > n) a = (a * (n - 1) + d) / n;
  }
  return { adx: a, pdi, mdi };
}
export function stochastic(b, n = 14, d = 3) {
  const k = b.map((x, i) => { if (i < n - 1) return null; const w = b.slice(i - n + 1, i + 1), hi = Math.max(...w.map((y) => y[2])), lo = Math.min(...w.map((y) => y[3])); return hi > lo ? ((x[4] - lo) / (hi - lo)) * 100 : 50; });
  const kk = k.filter((v) => v != null), dd = sma(kk, d);
  return { k: last(kk), d: last(dd) };
}
export function bollinger(c, n = 20, k = 2) {
  const m = sma(c, n);
  const i = c.length - 1; if (m[i] == null) return null;
  const s = sd(c.slice(-n)) * Math.sqrt((n - 1) / n);
  const up = m[i] + k * s, lo = m[i] - k * s;
  const widths = []; for (let j = n - 1; j < c.length; j++) { const w = c.slice(j - n + 1, j + 1), mm = mean(w), ss = sd(w) * Math.sqrt((n - 1) / n); widths.push((4 * ss) / mm); }
  const wNow = last(widths), rank = widths.slice(-252).filter((w) => w < wNow).length / Math.min(252, widths.length);
  return { mid: m[i], up, lo, width: wNow * 100, widthRank: rank * 100, pctB: up > lo ? (c[i] - lo) / (up - lo) : null };
}
export function mfi(b, n = 14) {
  if (b.length < n + 1) return null;
  let pos = 0, neg = 0;
  for (let i = b.length - n; i < b.length; i++) {
    const tp = (b[i][2] + b[i][3] + b[i][4]) / 3, pp = (b[i - 1][2] + b[i - 1][3] + b[i - 1][4]) / 3, f = tp * b[i][5];
    if (tp > pp) pos += f; else if (tp < pp) neg += f;
  }
  return neg ? 100 - 100 / (1 + pos / neg) : 100;
}
export function obv(b) { let o = 0; return b.map((x, i) => (i ? (o += x[4] > b[i - 1][4] ? x[5] : x[4] < b[i - 1][4] ? -x[5] : 0) : o)); }
export function cmf(b, n = 20) {
  let mv = 0, v = 0;
  for (const x of b.slice(-n)) { const r = x[2] - x[3]; mv += r ? (((x[4] - x[3]) - (x[2] - x[4])) / r) * x[5] : 0; v += x[5]; }
  return v ? mv / v : null;
}
/** Volume-weighted average price from bar `from` to now (typical price) */
export function anchoredVwap(b, from) { let pv = 0, v = 0; for (let i = Math.max(0, from); i < b.length; i++) { const tp = (b[i][2] + b[i][3] + b[i][4]) / 3; pv += tp * b[i][5]; v += b[i][5]; } return v ? pv / v : null; }

// ───────────── market structure ─────────────
/** Swing highs/lows: a bar higher (lower) than the k bars on each side */
export function swings(b, k = 5) {
  const out = [];
  for (let i = k; i < b.length - k; i++) {
    const h = b[i][2], l = b[i][3];
    let isH = true, isL = true;
    for (let j = i - k; j <= i + k; j++) { if (j === i) continue; if (b[j][2] >= h) isH = false; if (b[j][3] <= l) isL = false; }
    if (isH) out.push({ i, d: b[i][0], type: 'H', price: h });
    if (isL) out.push({ i, d: b[i][0], type: 'L', price: l });
  }
  // label each swing against the previous one of the same type
  let lh = null, ll = null;
  for (const s of out) {
    if (s.type === 'H') { s.label = lh == null ? 'H' : s.price > lh ? 'HH' : 'LH'; lh = s.price; }
    else { s.label = ll == null ? 'L' : s.price > ll ? 'HL' : 'LL'; ll = s.price; }
  }
  return out;
}
/** Trend from the last two swing highs and lows, plus the latest break of structure */
export function structure(b, k = 5) {
  const sw = swings(b, k);
  const hs = sw.filter((s) => s.type === 'H'), ls = sw.filter((s) => s.type === 'L');
  const h1 = hs.at(-1), h0 = hs.at(-2), l1 = ls.at(-1), l0 = ls.at(-2);
  let trend = 'range';
  if (h1 && h0 && l1 && l0) {
    if (h1.price > h0.price && l1.price > l0.price) trend = 'up';
    else if (h1.price < h0.price && l1.price < l0.price) trend = 'down';
  }
  const c = last(b)[4];
  let event = null;
  // break of structure: close beyond the last confirmed swing in the trend direction; change of character: against it
  if (h1 && c > h1.price) event = { kind: trend === 'down' ? 'CHOCH' : 'BOS', dir: 'up', level: h1.price, text: trend === 'down' ? 'Change of character: price closed above the last swing high in a downtrend' : 'Break of structure up: price closed above the last swing high' };
  else if (l1 && c < l1.price) event = { kind: trend === 'up' ? 'CHOCH' : 'BOS', dir: 'down', level: l1.price, text: trend === 'up' ? 'Change of character: price closed below the last swing low in an uptrend' : 'Break of structure down: price closed below the last swing low' };
  return { trend, swings: sw.slice(-12), lastHigh: h1 || null, lastLow: l1 || null, event };
}
/** Previous day / week / month high and low */
export function refLevels(b) {
  const wk = (d) => { const t = Date.parse(d + 'T00:00:00Z'); const dow = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - dow * 864e5).toISOString().slice(0, 10); };
  const grp = (key) => { const m = new Map(); for (const x of b) { const k = key(x[0]); const g = m.get(k) || { h: -Infinity, l: Infinity }; g.h = Math.max(g.h, x[2]); g.l = Math.min(g.l, x[3]); m.set(k, g); } return [...m.values()]; };
  const pd = b.at(-2), w = grp(wk), m = grp((d) => d.slice(0, 7));
  const hi52 = Math.max(...b.slice(-252).map((x) => x[2])), lo52 = Math.min(...b.slice(-252).map((x) => x[3]));
  return { pdh: pd?.[2], pdl: pd?.[3], pwh: w.at(-2)?.h, pwl: w.at(-2)?.l, pmh: m.at(-2)?.h, pml: m.at(-2)?.l, hi52, lo52 };
}
export function fib(lo, hi, up = true) {
  const r = [0.236, 0.382, 0.5, 0.618, 0.786], e = [1.272, 1.618, 2.618];
  const span = hi - lo;
  return { retrace: r.map((x) => ({ r: x, price: up ? hi - span * x : lo + span * x })), extend: e.map((x) => ({ r: x, price: up ? lo + span * x : hi - span * x })) };
}
/** Volume profile from daily bars: each bar's volume spread evenly across its high-low range */
export function volumeProfile(b, bins = 40) {
  if (!b.length) return null;
  const hi = Math.max(...b.map((x) => x[2])), lo = Math.min(...b.map((x) => x[3])), step = (hi - lo) / bins || 1;
  const vol = new Array(bins).fill(0);
  for (const x of b) {
    const a = clamp(Math.floor((x[3] - lo) / step), 0, bins - 1), z = clamp(Math.floor((x[2] - lo) / step), 0, bins - 1);
    for (let k = a; k <= z; k++) vol[k] += x[5] / (z - a + 1);
  }
  const total = vol.reduce((s, v) => s + v, 0);
  const poc = vol.indexOf(Math.max(...vol));
  let lo2 = poc, hi2 = poc, acc = vol[poc];
  while (acc < total * 0.7 && (lo2 > 0 || hi2 < bins - 1)) {
    const down = lo2 > 0 ? vol[lo2 - 1] : -1, up = hi2 < bins - 1 ? vol[hi2 + 1] : -1;
    if (up >= down) acc += vol[++hi2]; else acc += vol[--lo2];
  }
  const mid = (k) => lo + (k + 0.5) * step, avg = total / bins;
  return { bins: vol.map((v, k) => ({ price: mid(k), v, inValue: k >= lo2 && k <= hi2 })), poc: mid(poc), vah: lo + (hi2 + 1) * step, val: lo + lo2 * step, hvn: vol.map((v, k) => (v > avg * 1.5 ? mid(k) : null)).filter(Boolean), lvn: vol.map((v, k) => (v < avg * 0.5 ? mid(k) : null)).filter(Boolean) };
}
/** Candlestick patterns on the last bars */
export function candles(b) {
  const out = [], n = b.length; if (n < 3) return out;
  const [o, h, l, c] = [b[n - 1][1], b[n - 1][2], b[n - 1][3], b[n - 1][4]], [po, ph, pl, pc] = [b[n - 2][1], b[n - 2][2], b[n - 2][3], b[n - 2][4]];
  const body = Math.abs(c - o), range = h - l || 1e-9, upW = h - Math.max(o, c), loW = Math.min(o, c) - l;
  const a = atr(b)[n - 1] || range;
  if (c > o && pc < po && c >= po && o <= pc) out.push(['Bullish engulfing', 1]);
  if (c < o && pc > po && c <= po && o >= pc) out.push(['Bearish engulfing', -1]);
  if (loW >= 2 * body && upW <= body * 0.5 && body / range < 0.35) out.push(['Hammer / bullish pin bar', 1]);
  if (upW >= 2 * body && loW <= body * 0.5 && body / range < 0.35) out.push(['Shooting star / bearish pin bar', -1]);
  if (body / range < 0.1) out.push(['Doji', 0]);
  if (h < ph && l > pl) out.push(['Inside bar', 0]);
  if (h > ph && l < pl) out.push(['Outside bar', 0]);
  if (body / range > 0.9 && range > a) out.push([c > o ? 'Bullish marubozu' : 'Bearish marubozu', c > o ? 1 : -1]);
  const [o3, c3] = [b[n - 3][1], b[n - 3][4]];
  if (c3 < o3 && Math.abs(pc - po) < Math.abs(c3 - o3) * 0.4 && c > o && c > (o3 + c3) / 2) out.push(['Morning star', 1]);
  if (c3 > o3 && Math.abs(pc - po) < Math.abs(c3 - o3) * 0.4 && c < o && c < (o3 + c3) / 2) out.push(['Evening star', -1]);
  if (Math.abs(h - ph) / range < 0.05 && pc > po && c < o) out.push(['Tweezer top', -1]);
  if (Math.abs(l - pl) / range < 0.05 && pc < po && c > o) out.push(['Tweezer bottom', 1]);
  const last3 = b.slice(-3);
  if (last3.every((x, i) => x[4] > x[1] && (i === 0 || x[4] > last3[i - 1][4]))) out.push(['Three white soldiers', 1]);
  if (last3.every((x, i) => x[4] < x[1] && (i === 0 || x[4] < last3[i - 1][4]))) out.push(['Three black crows', -1]);
  return out;
}

// ───────────── quant ─────────────
export const logRets = (c) => c.slice(1).map((x, i) => Math.log(x / c[i]));
export function skew(xs) { const m = mean(xs), s = sd(xs); return s ? mean(xs.map((x) => ((x - m) / s) ** 3)) : null; }
export function kurt(xs) { const m = mean(xs), s = sd(xs); return s ? mean(xs.map((x) => ((x - m) / s) ** 4)) - 3 : null; }
export function maxDrawdown(c) { let peak = c[0], dd = 0, from = 0, to = 0, pk = 0; c.forEach((x, i) => { if (x > peak) { peak = x; pk = i; } const d = x / peak - 1; if (d < dd) { dd = d; from = pk; to = i; } }); return { dd: dd * 100, from, to }; }
/** Hurst exponent by rescaled range: ~0.5 random walk, >0.5 trending, <0.5 mean-reverting */
export function hurst(r) {
  if (r.length < 128) return null;
  const sizes = [8, 16, 32, 64, 128].filter((s) => s <= r.length / 2), pts = [];
  for (const n of sizes) {
    const rs = [];
    for (let i = 0; i + n <= r.length; i += n) {
      const w = r.slice(i, i + n), m = mean(w); let cum = 0, mx = -Infinity, mn = Infinity;
      for (const x of w) { cum += x - m; mx = Math.max(mx, cum); mn = Math.min(mn, cum); }
      const s = sd(w); if (s) rs.push((mx - mn) / s);
    }
    if (rs.length) pts.push([Math.log(n), Math.log(mean(rs))]);
  }
  return pts.length >= 3 ? ols(pts.map((p) => p[0]), pts.map((p) => p[1])).b : null;
}
export function riskStats(c, { rf = 0 } = {}) {
  const r = logRets(c); if (r.length < 30) return null;
  const vol = sd(r) * Math.sqrt(252), annRet = mean(r) * 252;
  const down = r.filter((x) => x < 0), dsd = down.length > 1 ? Math.sqrt(mean(down.map((x) => x * x))) * Math.sqrt(252) : null;
  const sorted = [...r].sort((a, b) => a - b), k = Math.floor(sorted.length * 0.05);
  const var95 = -sorted[k] * 100, cvar95 = -mean(sorted.slice(0, k + 1)) * 100;
  return { annRet: annRet * 100, vol: vol * 100, sharpe: vol ? (annRet - rf / 100) / vol : null, sortino: dsd ? (annRet - rf / 100) / dsd : null, maxDD: maxDrawdown(c).dd, var95, cvar95, paramVar95: 1.645 * sd(r) * 100, skew: skew(r), kurt: kurt(r), hurst: hurst(r), days: r.length };
}
/** Align two [ymd, close] series on common dates */
export function align(a, b) { const m = new Map(b.map((r) => [r[0], r[1]])); const out = []; for (const [d, v] of a) if (m.has(d)) out.push([d, v, m.get(d)]); return out; }
export function betaCorr(a, b, n = 252) {
  const al = align(a, b).slice(-(n + 1)); if (al.length < 30) return null;
  const ra = logRets(al.map((x) => x[1])), rb = logRets(al.map((x) => x[2]));
  return { beta: ols(rb, ra).b, corr: corr(ra, rb), n: ra.length };
}
/** Engle-Granger cointegration with an ADF(1) test on the residuals */
export function cointegration(a, b) {
  const al = align(a, b); if (al.length < 120) return null;
  const y = al.map((x) => Math.log(x[1])), x = al.map((v) => Math.log(v[2]));
  const { a: alpha, b: beta } = ols(x, y);
  const e = y.map((v, i) => v - alpha - beta * x[i]);
  const de = e.slice(1).map((v, i) => v - e[i]);
  // Δe_t = g·e_{t-1} + p·Δe_{t-1} + u  (no constant: residuals are mean zero)
  const Y = de.slice(1), X1 = e.slice(1, -1), X2 = de.slice(0, -1);
  const s11 = X1.reduce((s, v) => s + v * v, 0), s22 = X2.reduce((s, v) => s + v * v, 0), s12 = X1.reduce((s, v, i) => s + v * X2[i], 0);
  const s1y = X1.reduce((s, v, i) => s + v * Y[i], 0), s2y = X2.reduce((s, v, i) => s + v * Y[i], 0);
  const det = s11 * s22 - s12 * s12;
  const g = (s22 * s1y - s12 * s2y) / det, p = (s11 * s2y - s12 * s1y) / det;
  const resid = Y.map((v, i) => v - g * X1[i] - p * X2[i]);
  const s2 = resid.reduce((s, v) => s + v * v, 0) / (Y.length - 2);
  const t = g / Math.sqrt((s2 * s22) / det);
  const rho = ols(e.slice(0, -1), e.slice(1)).b; // AR(1) on the spread
  const halfLife = rho <= 0 ? 0 : rho < 1 ? -Math.log(2) / Math.log(rho) : null; // 0 = under a day
  const z = (last(e) - mean(e)) / sd(e);
  return { beta, alpha, t, cointegrated: t < -3.34, strength: t < -3.9 ? '1%' : t < -3.34 ? '5%' : t < -3.04 ? '10%' : null, halfLife, z, spread: al.map((v, i) => [v[0], e[i]]) };
}
export function corrMatrix(seriesMap, n = 252) {
  const keys = Object.keys(seriesMap);
  const rets = {};
  for (const k of keys) rets[k] = new Map(seriesMap[k].slice(-(n + 1)).map((r, i, arr) => (i ? [r[0], Math.log(r[1] / arr[i - 1][1])] : null)).filter(Boolean));
  return keys.map((a) => keys.map((b) => {
    if (a === b) return 1;
    const xa = [], xb = []; for (const [d, v] of rets[a]) if (rets[b].has(d)) { xa.push(v); xb.push(rets[b].get(d)); }
    return corr(xa, xb);
  }));
}
/** Return over n trading days, and year to date */
export function perf(closes, n) { if (closes.length <= n) return null; return (last(closes)[1] / closes[closes.length - 1 - n][1] - 1) * 100; }
export function ytd(closes) { const y = last(closes)[0].slice(0, 4); const i = closes.findIndex((r) => r[0].startsWith(y)); return i > 0 ? (last(closes)[1] / closes[i - 1][1] - 1) * 100 : null; }
/** Relative-rotation style quadrant: RS-ratio and RS-momentum around 100 (an approximation of RRG) */
export function rotation(asset, bench) {
  const al = align(asset, bench); if (al.length < 120) return null;
  // weekly samples
  const wk = al.filter((_, i) => (al.length - 1 - i) % 5 === 0);
  const rs = wk.map((x) => x[1] / x[2]);
  const ratio = rs.map((v, i) => { if (i < 26) return null; const w = rs.slice(i - 26, i + 1), m = mean(w), s = sd(w); return s ? 100 + ((v - m) / s) * 2 : 100; });
  const mom = ratio.map((v, i) => { if (v == null || i < 4 || ratio[i - 4] == null) return null; return 100 + (v - ratio[i - 4]); });
  const trail = wk.map((x, i) => ({ d: x[0], ratio: ratio[i], mom: mom[i] })).filter((p) => p.ratio != null && p.mom != null).slice(-6);
  const p = last(trail); if (!p) return null;
  const quadrant = p.ratio >= 100 ? (p.mom >= 100 ? 'Leading' : 'Weakening') : (p.mom >= 100 ? 'Improving' : 'Lagging');
  return { ratio: p.ratio, mom: p.mom, quadrant, trail, rsChange1m: (last(rs) / rs[Math.max(0, rs.length - 5)] - 1) * 100 };
}

// ───────────── technical summary for one instrument ─────────────
export function technicals(b, bench) {
  const c = b.map((x) => x[4]), n = b.length, price = c[n - 1];
  const s20 = sma(c, 20), s50 = sma(c, 50), s100 = sma(c, 100), s200 = sma(c, 200), e9 = ema(c, 9), e20 = ema(c, 20), e50 = ema(c, 50), e200 = ema(c, 200);
  const rising = (arr, k = 10) => arr[n - 1] != null && arr[n - 1 - k] != null ? arr[n - 1] > arr[n - 1 - k] : null;
  const a = atr(b), r = rsi(c), m = macd(c), ad = adx(b), st = structure(b), vp = volumeProfile(b.slice(-120)), bb = bollinger(c);
  const v20 = mean(b.slice(-21, -1).map((x) => x[5])), rvol = v20 ? b[n - 1][5] / v20 : null;
  const ob = obv(b), obvTrend = ob[n - 1] - ob[Math.max(0, n - 21)];
  const lastSwingLow = st.lastLow?.i ?? n - 60;
  const rs = bench ? (() => { const al = align(b.map((x) => [x[0], x[4]]), bench); if (al.length < 70) return null; const rsl = al.map((x) => x[1] / x[2]); return { now: last(rsl), chg3m: (last(rsl) / rsl[Math.max(0, rsl.length - 64)] - 1) * 100, chg1m: (last(rsl) / rsl[Math.max(0, rsl.length - 22)] - 1) * 100 }; })() : null;
  const ma = { sma20: s20[n - 1], sma50: s50[n - 1], sma100: s100[n - 1], sma200: s200[n - 1], ema9: e9[n - 1], ema20: e20[n - 1], ema50: e50[n - 1], ema200: e200[n - 1] };
  const trendChecks = [price > ma.ema20 && rising(e20), price > ma.ema50 && rising(e50), ma.sma200 != null && price > ma.sma200 && rising(s200, 20)];
  const levels = typeof b[0]?.[0] === 'string' ? refLevels(b) : null; // day/week/month levels need daily bars
  const swingHi = st.lastHigh?.price, swingLo = st.lastLow?.price;
  const fibs = swingHi && swingLo ? fib(Math.min(swingHi, swingLo), Math.max(swingHi, swingLo), st.trend !== 'down') : null;
  return {
    price, date: b[n - 1][0], ma, trendChecks, rsi: r[n - 1], macd: { line: m.line[n - 1], signal: m.signal[n - 1], hist: m.hist[n - 1], histPrev: m.hist[n - 2] },
    adx: ad, atr: a[n - 1], atrPct: a[n - 1] / price * 100, stoch: stochastic(b), roc20: (price / c[Math.max(0, n - 21)] - 1) * 100, roc63: (price / c[Math.max(0, n - 64)] - 1) * 100,
    mfi: mfi(b), cmf: cmf(b), obvTrend, rvol, vwapSwing: anchoredVwap(b, lastSwingLow), vwap20: anchoredVwap(b, n - 20), bb, structure: st, levels, fib: fibs, vp, candles: candles(b), rs,
    zscore50: (() => { const w = c.slice(-50); return (price - mean(w)) / (sd(w) || 1); })(),
  };
}

// ───────────── fundamentals from SEC filings ─────────────
const sum4 = (qs, k) => { const v = qs.slice(-4).map((q) => q[k]); return v.length === 4 && v.every((x) => x != null) ? v.reduce((s, x) => s + x, 0) : null; };
const prev4 = (qs, k) => { const v = qs.slice(-8, -4).map((q) => q[k]); return v.length === 4 && v.every((x) => x != null) ? v.reduce((s, x) => s + x, 0) : null; };
const g = (a, b) => (a != null && b ? ((a - b) / Math.abs(b)) * 100 : null);
export function fundamentalsView(F, price) {
  if (!F?.quarters?.length) return null;
  const q = F.quarters.filter((x) => x.revenue != null || x.netIncome != null);
  const bal = F.balance || [], B = last(bal) || {}, B4 = bal.length >= 5 ? bal[bal.length - 5] : bal[0] || {};
  const ttm = (k) => sum4(q, k);
  const rev = ttm('revenue'), ni = ttm('netIncome'), op = ttm('opIncome'), gp = ttm('grossProfit'), da = ttm('da'), ocf = ttm('ocf'), capex = ttm('capex'), interest = ttm('interest');
  const tax = ttm('tax'), pre = ttm('preTax'), divs = ttm('dividends'), buy = ttm('buybacks'), sbc = ttm('sbc');
  const taxRate = tax != null && pre ? clamp(tax / pre, 0, 0.35) : 0.21;
  const debt = (B.ltDebt || 0) + (B.stDebt || 0), cash = (B.cash || 0) + (B.shortInvest || 0);
  const ebitda = op != null ? op + (da || 0) : null, fcf = ocf != null ? ocf - (capex || 0) : null;
  const avgEq = B.equity != null && B4.equity != null ? (B.equity + B4.equity) / 2 : B.equity;
  const mcap = price && F.shares ? price * F.shares : null, ev = mcap != null ? mcap + debt - cash : null;
  const lq = last(q), yq = q.length >= 5 ? q[q.length - 5] : null;
  const rec = B.receivables, rec4 = B4.receivables, inv = B.inventory, inv4 = B4.inventory;
  const revG = g(rev, prev4(q, 'revenue'));
  const v = {
    asOf: lq?.end, rev, ni, op, gp, ebitda, ocf, capex, fcf, mcap, ev, debt, cash, netDebt: debt - cash, shares: F.shares,
    revGrowth: revG, revGrowthQ: g(lq?.revenue, yq?.revenue), niGrowth: g(ni, prev4(q, 'netIncome')), qoq: g(lq?.revenue, q.at(-2)?.revenue),
    gross: gp != null && rev ? (gp / rev) * 100 : null, opMargin: op != null && rev ? (op / rev) * 100 : null, ebitdaMargin: ebitda != null && rev ? (ebitda / rev) * 100 : null, netMargin: ni != null && rev ? (ni / rev) * 100 : null, fcfMargin: fcf != null && rev ? (fcf / rev) * 100 : null,
    roe: ni != null && avgEq > 0 ? (ni / avgEq) * 100 : null, roa: ni != null && B.assets ? (ni / B.assets) * 100 : null,
    roic: op != null && (debt + (B.equity || 0) - cash) > 0 ? ((op * (1 - taxRate)) / (debt + (B.equity || 0) - cash)) * 100 : null,
    de: B.equity > 0 ? debt / B.equity : null, ndEbitda: ebitda > 0 ? (debt - cash) / ebitda : null, coverage: interest > 0 && op != null ? op / interest : null,
    current: B.currentLiabilities ? B.currentAssets / B.currentLiabilities : null, cashConv: ni > 0 && ocf != null ? ocf / ni : null,
    recGrowth: g(rec, rec4), invGrowth: g(inv, inv4), goodwillPct: B.goodwill && B.assets ? (B.goodwill / B.assets) * 100 : null, sbcPct: sbc != null && rev ? (sbc / rev) * 100 : null,
    pe: mcap && ni > 0 ? mcap / ni : null, ps: mcap && rev ? mcap / rev : null, pb: mcap && B.equity > 0 ? mcap / B.equity : null, evEbitda: ev && ebitda > 0 ? ev / ebitda : null, evEbit: ev && op > 0 ? ev / op : null, evSales: ev && rev ? ev / rev : null,
    fcfYield: mcap && fcf != null ? (fcf / mcap) * 100 : null, earningsYield: mcap && ni != null ? (ni / mcap) * 100 : null, divYield: mcap && divs ? (divs / mcap) * 100 : null, buybackYield: mcap && buy ? (buy / mcap) * 100 : null, taxRate: taxRate * 100,
    trend: q.slice(-12).map((x) => ({ end: x.end, revenue: x.revenue, gross: x.grossProfit != null && x.revenue ? (x.grossProfit / x.revenue) * 100 : null, op: x.opIncome != null && x.revenue ? (x.opIncome / x.revenue) * 100 : null, net: x.netIncome != null && x.revenue ? (x.netIncome / x.revenue) * 100 : null, ocf: x.ocf, ni: x.netIncome })),
  };
  // red flags worth checking in the filings
  const flags = [];
  const niUp = v.niGrowth > 0, ocfQ = q.slice(-4).map((x) => x.ocf), ocfPrev = q.slice(-8, -4).map((x) => x.ocf);
  if (niUp && ocfQ.every((x) => x != null) && ocfPrev.every((x) => x != null) && mean(ocfQ) < mean(ocfPrev)) flags.push('Profit is rising but operating cash flow is falling: check earnings quality.');
  if (v.recGrowth != null && revG != null && v.recGrowth > revG + 10) flags.push(`Receivables grew ${v.recGrowth.toFixed(0)}% vs revenue ${revG.toFixed(0)}%: customers may be paying slower.`);
  if (v.invGrowth != null && revG != null && v.invGrowth > revG + 10) flags.push(`Inventory grew ${v.invGrowth.toFixed(0)}% vs revenue ${revG.toFixed(0)}%: possible demand problem.`);
  if (fcf != null && fcf < 0) flags.push('Free cash flow is negative over the last 12 months.');
  if (v.coverage != null && v.coverage < 3) flags.push(`Interest coverage is only ${v.coverage.toFixed(1)}×.`);
  if (v.ndEbitda != null && v.ndEbitda > 3) flags.push(`Net debt is ${v.ndEbitda.toFixed(1)}× EBITDA.`);
  if (v.goodwillPct > 40) flags.push(`Goodwill is ${v.goodwillPct.toFixed(0)}% of assets: acquisition-heavy balance sheet.`);
  if (v.sbcPct > 10) flags.push(`Stock-based pay is ${v.sbcPct.toFixed(0)}% of revenue: dilution eats into returns.`);
  if (v.cashConv != null && v.cashConv < 0.8) flags.push(`Only ${(v.cashConv * 100).toFixed(0)}% of profit turned into operating cash.`);
  v.flags = flags;
  return v;
}

// ───────────── scorecard ─────────────
export const SCORE_WEIGHTS = { macro: 15, sector: 15, fundamentals: 25, revisions: 10, positioning: 10, technicals: 20, valuation: 5 };
export function autoScores({ regime, rotation: rot, fund, tech, tenYear }) {
  const s = {}, why = {};
  // macro: the environment for stocks
  if (regime) {
    const base = { goldilocks: 8, reflation: 6, overheat: 5, slowdown: 4, stagflation: 2 }[regime.key] ?? 5;
    s.macro = clamp(base + (regime.fed === 1 ? 1 : regime.fed === -1 ? -1 : 0) + (regime.credit === 'easing' ? 1 : regime.credit === 'tightening' ? -1 : 0), 0, 10);
    why.macro = `${{ goldilocks: 'Goldilocks', reflation: 'Reflation', overheat: 'Overheating', slowdown: 'Disinflationary slowdown', stagflation: 'Stagflation' }[regime.key] || regime.key}, Fed ${regime.fed === 1 ? 'cutting' : regime.fed === -1 ? 'hiking' : 'on hold'}${regime.credit ? `, credit ${regime.credit}` : ''}`;
  }
  if (rot) { s.sector = { Leading: 9, Improving: 7, Weakening: 5, Lagging: 3 }[rot.quadrant]; why.sector = `Sector is ${rot.quadrant.toLowerCase()} against the benchmark`; }
  if (fund) {
    let p = 5;
    if (fund.revGrowth != null) p += fund.revGrowth > 15 ? 1.5 : fund.revGrowth > 5 ? 0.5 : fund.revGrowth < 0 ? -1.5 : 0;
    if (fund.opMargin != null) p += fund.opMargin > 20 ? 1 : fund.opMargin < 5 ? -1 : 0;
    if (fund.fcfMargin != null) p += fund.fcfMargin > 10 ? 1 : fund.fcfMargin < 0 ? -1.5 : 0;
    if (fund.roic != null) p += fund.roic > 15 ? 1 : fund.roic < 5 ? -1 : 0;
    if (fund.ndEbitda != null) p += fund.ndEbitda < 1 ? 0.5 : fund.ndEbitda > 3 ? -1 : 0;
    p -= Math.min(2, fund.flags.length * 0.5);
    s.fundamentals = clamp(Math.round(p * 2) / 2, 0, 10);
    why.fundamentals = `Growth ${fund.revGrowth?.toFixed(0) ?? '—'}%, op. margin ${fund.opMargin?.toFixed(0) ?? '—'}%, ROIC ${fund.roic?.toFixed(0) ?? '—'}%, ${fund.flags.length} red flag(s)`;
    // valuation vs bonds: earnings yield above the 10-year is cheaper
    if (fund.earningsYield != null) {
      const erp = tenYear != null ? fund.earningsYield - tenYear : null;
      let v = 5 + (erp != null ? clamp(erp, -3, 3) : 0) + (fund.fcfYield > 5 ? 1 : fund.fcfYield < 1 ? -1 : 0);
      if (tech) v += tech.atrPct > 4 ? -1 : 0;
      s.valuation = clamp(Math.round(v * 2) / 2, 0, 10);
      why.valuation = `Earnings yield ${fund.earningsYield.toFixed(1)}%${erp != null ? ` vs 10-year ${tenYear.toFixed(2)}%` : ''}, FCF yield ${fund.fcfYield?.toFixed(1) ?? '—'}%`;
    }
  }
  if (tech) {
    let t = 5;
    t += tech.structure.trend === 'up' ? 1.5 : tech.structure.trend === 'down' ? -1.5 : 0;
    t += tech.trendChecks.filter(Boolean).length - 1.5;
    t += tech.rs ? (tech.rs.chg3m > 2 ? 1 : tech.rs.chg3m < -2 ? -1 : 0) : 0;
    t += tech.rsi > 50 && tech.rsi < 72 ? 0.5 : tech.rsi < 40 ? -0.5 : 0;
    s.technicals = clamp(Math.round(t * 2) / 2, 0, 10);
    why.technicals = `${tech.structure.trend === 'up' ? 'Higher highs and lows' : tech.structure.trend === 'down' ? 'Lower highs and lows' : 'No clear structure'}, ${tech.trendChecks.filter(Boolean).length}/3 moving-average checks, RSI ${tech.rsi?.toFixed(0)}`;
    let p = 5 + (tech.obvTrend > 0 ? 1 : -1) + (tech.cmf > 0.05 ? 1 : tech.cmf < -0.05 ? -1 : 0) + (tech.mfi > 60 ? 0.5 : tech.mfi < 40 ? -0.5 : 0);
    s.positioning = clamp(p, 0, 10);
    why.positioning = `Volume flow: OBV ${tech.obvTrend > 0 ? 'rising' : 'falling'} over a month, Chaikin money flow ${tech.cmf?.toFixed(2)}`;
    if (s.valuation == null) { s.valuation = clamp(6 - (tech.atrPct > 4 ? 2 : tech.atrPct > 2.5 ? 1 : 0), 0, 10); why.valuation = `No filings data: risk only (ATR ${tech.atrPct.toFixed(1)}% a day)`; }
  }
  return { scores: s, why };
}
export function weighted(scores, weights = SCORE_WEIGHTS) {
  let tot = 0, w = 0;
  for (const [k, wt] of Object.entries(weights)) if (scores[k] != null) { tot += scores[k] * wt; w += wt; }
  return w ? tot / w : null;
}
/** A rules-based plan from the score and the chart: direction, entry, invalidation, target, size */
export function tradePlan({ score, tech, capital = 100000, riskPct = 0.5, pointValue = 1 }) {
  if (!tech || score == null) return null;
  const t = tech.structure, a = tech.atr || 0, price = tech.price;
  let dir = 'wait';
  if (score >= 6.5 && t.trend !== 'down') dir = 'long';
  else if (score <= 3.5 && t.trend !== 'up') dir = 'short';
  if (dir === 'wait') return { dir, reason: score > 3.5 && score < 6.5 ? 'Score is in the middle (3.5–6.5): no edge either way.' : 'Score and chart structure disagree.' };
  const long = dir === 'long';
  const entry = price;
  const stop = long ? Math.min(t.lastLow?.price ?? price - 2 * a, price - a) - 0.25 * a : Math.max(t.lastHigh?.price ?? price + 2 * a, price + a) + 0.25 * a;
  const risk = Math.abs(entry - stop);
  const candidates = (long ? [t.lastHigh?.price, tech.levels.hi52, tech.vp?.vah, tech.levels.pmh] : [t.lastLow?.price, tech.levels.lo52, tech.vp?.val, tech.levels.pml]).filter((x) => x != null && (long ? x > entry + risk : x < entry - risk));
  const target = candidates.length ? (long ? Math.min(...candidates) : Math.max(...candidates)) : long ? entry + 3 * risk : entry - 3 * risk;
  const rr = risk ? Math.abs(target - entry) / risk : null;
  const size = risk ? (capital * riskPct / 100) / (risk * pointValue) : null;
  return { dir, entry, stop, target, rr, size, riskMoney: capital * riskPct / 100, reason: rr != null && rr < 2 ? 'Reward is less than 2× the risk to the nearest level: consider waiting for a better entry.' : null };
}
