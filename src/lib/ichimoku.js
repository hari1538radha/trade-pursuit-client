// Ichimoku Kinko Hyo ("one-glance equilibrium chart"), standard settings 9 / 26 / 52, displacement 26.
// Works on any bars as [time, open, high, low, close, ...].

const mid = (b, end, len) => {
  if (end + 1 < len) return null;
  let hi = -Infinity, lo = Infinity;
  for (let k = end - len + 1; k <= end; k++) { if (b[k][2] > hi) hi = b[k][2]; if (b[k][3] < lo) lo = b[k][3]; }
  return (hi + lo) / 2;
};

/**
 * Returns arrays indexed like the bars, plus `ahead` extra slots for the cloud drawn into the future:
 *  tenkan[i], kijun[i]           conversion and base lines at bar i
 *  spanA[i], spanB[i]            the cloud as plotted at slot i (computed `shift` bars earlier); length n + shift
 *  chikou[i]                     close of bar i + shift, plotted at bar i (lagging line)
 */
export function ichimoku(b, { conv = 9, base = 26, spanB = 52, shift = 26 } = {}) {
  const n = b.length;
  const tenkan = b.map((_, i) => mid(b, i, conv));
  const kijun = b.map((_, i) => mid(b, i, base));
  const a = new Array(n + shift).fill(null), bb = new Array(n + shift).fill(null);
  for (let i = 0; i < n; i++) {
    if (tenkan[i] != null && kijun[i] != null) a[i + shift] = (tenkan[i] + kijun[i]) / 2;
    const m = mid(b, i, spanB); if (m != null) bb[i + shift] = m;
  }
  const chikou = b.map((_, i) => (i + shift < n ? b[i + shift][4] : null));
  return { tenkan, kijun, spanA: a, spanB: bb, chikou, shift };
}

/** Plain-English reading of the latest bar */
export function ichimokuReading(b, ich = ichimoku(b)) {
  const n = b.length, i = n - 1;
  if (n < 80) return null;
  const price = b[i][4], A = ich.spanA[i], B = ich.spanB[i], T = ich.tenkan[i], K = ich.kijun[i];
  if ([A, B, T, K].some((v) => v == null)) return null;
  const top = Math.max(A, B), bot = Math.min(A, B);
  const cloud = price > top ? 'above' : price < bot ? 'below' : 'inside';
  const fA = ich.spanA[i + ich.shift], fB = ich.spanB[i + ich.shift];
  const future = fA != null && fB != null ? (fA >= fB ? 'green' : 'red') : null;
  const past = b[i - ich.shift]; // chikou (today's close) vs price 26 bars ago
  const chikou = past ? (price > past[2] ? 'above' : price < past[3] ? 'below' : 'inside') : null;
  // last Tenkan/Kijun cross
  let cross = null;
  for (let k = i; k > Math.max(0, i - 60); k--) {
    const d1 = ich.tenkan[k] - ich.kijun[k], d0 = ich.tenkan[k - 1] - ich.kijun[k - 1];
    if (d1 != null && d0 != null && Math.sign(d1) !== Math.sign(d0) && d1 !== 0) { cross = { dir: d1 > 0 ? 'bullish' : 'bearish', barsAgo: i - k, where: (ich.spanA[k] != null && ich.tenkan[k] > Math.max(ich.spanA[k], ich.spanB[k])) ? 'above the cloud' : (ich.spanA[k] != null && ich.tenkan[k] < Math.min(ich.spanA[k], ich.spanB[k])) ? 'below the cloud' : 'inside the cloud' }; break; }
  }
  const checks = [
    ['Price vs cloud', cloud === 'above' ? 1 : cloud === 'below' ? -1 : 0, cloud === 'inside' ? 'Inside the cloud: no clear trend' : `Price is ${cloud} the cloud`],
    ['Conversion vs base line', T > K ? 1 : T < K ? -1 : 0, T > K ? 'Tenkan above Kijun: short-term momentum up' : T < K ? 'Tenkan below Kijun: short-term momentum down' : 'Tenkan equals Kijun: flat'],
    ['Cloud ahead', future === 'green' ? 1 : future === 'red' ? -1 : 0, future ? `The cloud ${ich.shift} bars ahead is ${future}` : '—'],
    ['Lagging line', chikou === 'above' ? 1 : chikou === 'below' ? -1 : 0, chikou ? `Chikou is ${chikou} the price of ${ich.shift} bars ago` : '—'],
  ];
  const score = checks.reduce((s, c) => s + c[1], 0);
  const bias = score >= 3 ? 'Strong bullish' : score >= 1 ? 'Bullish lean' : score <= -3 ? 'Strong bearish' : score <= -1 ? 'Bearish lean' : 'Neutral';
  return { price, tenkan: T, kijun: K, spanA: A, spanB: B, top, bot, thickness: (top - bot) / price * 100, cloud, future, chikou, cross, checks, score, bias };
}

/** The short guide shown next to the indicator */
export const ICHIMOKU_GUIDE = {
  what: 'Ichimoku shows trend, momentum and support/resistance in one picture. It was built in Japan in the 1930s by Goichi Hosoda; the name means "one-glance equilibrium chart". Every line is a midpoint of the highest high and lowest low over a period, not an average of closes.',
  lines: [
    ['Tenkan-sen (conversion line)', '(9-bar high + 9-bar low) ÷ 2', 'Fast line: short-term balance and momentum.', 'var(--ichi-t, #2563eb)'],
    ['Kijun-sen (base line)', '(26-bar high + 26-bar low) ÷ 2', 'Slow line: the medium-term balance point. Price often comes back to it; a flat Kijun is a magnet.', 'var(--ichi-k, #dc2626)'],
    ['Senkou Span A (leading span A)', '(Tenkan + Kijun) ÷ 2, drawn 26 bars ahead', 'One edge of the cloud.', '#16a34a'],
    ['Senkou Span B (leading span B)', '(52-bar high + 52-bar low) ÷ 2, drawn 26 bars ahead', 'The other edge; slower, so flat stretches mark strong levels.', '#ef4444'],
    ['Kumo (the cloud)', 'The area between Span A and Span B', 'Support and resistance zone. Green when A is above B, red when B is above A. Thick cloud = strong zone, thin cloud = easy to break.', '#94a3b8'],
    ['Chikou Span (lagging line)', 'Today’s close drawn 26 bars back', 'Confirms the trend when it is clear of the price it is compared with.', '#7c3aed'],
  ],
  how: [
    'Trend: price above the cloud = uptrend, below = downtrend, inside = no trend (range or transition).',
    'Momentum: Tenkan crossing above Kijun is bullish, below is bearish. A cross above the cloud is strong, inside it is neutral, against the cloud is weak.',
    'Confirmation: the strongest long setups have all four agreeing: price above the cloud, Tenkan above Kijun, the cloud ahead green, Chikou above past price. Mirror it for shorts.',
    'Levels: the Kijun and the cloud edges act as pullback areas in a trend; a break and close through the whole cloud often marks a trend change.',
    'Limits: it lags in fast reversals and whipsaws in tight ranges. Use it on liquid markets, pick the timeframe you trade, and confirm with structure and your own trigger.',
  ],
};
