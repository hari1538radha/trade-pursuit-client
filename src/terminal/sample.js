// Preview-only sample data for the Terminal, shaped like the /api/terminal endpoints.
// Prices are made up (around late-2026 levels) and the "live" ticks are simulated.
import { sampleMacro } from '../lib/macroSample.js';
import { US_STOCKS, IN_STOCKS } from './constituents.js';

const DAY = 864e5;
const ymd = (t) => new Date(t).toISOString().slice(0, 10);
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return Math.abs(h) || 1; };
const rng = (seed) => { let s = seed % 2147483647 || 1; const u = () => ((s = (s * 16807) % 2147483647) / 2147483647); return { u, n: () => Math.sqrt(-2 * Math.log(u() || 1e-9)) * Math.cos(2 * Math.PI * u()) }; };

export const WORLD = [
  ['^GSPC', 'S&P 500', 'US', 6850, 0.011], ['^NDX', 'Nasdaq 100', 'US', 25200, 0.014], ['^IXIC', 'Nasdaq Composite', 'US', 23400, 0.014], ['^DJI', 'Dow Jones', 'US', 47800, 0.01], ['^RUT', 'Russell 2000', 'US', 2450, 0.016],
  ['ES=F', 'S&P 500 futures', 'US', 6870, 0.011], ['NQ=F', 'Nasdaq 100 futures', 'US', 25300, 0.014], ['YM=F', 'Dow futures', 'US', 47900, 0.01],
  ['^NSEI', 'NIFTY 50', 'India', 26150, 0.009], ['^BSESN', 'SENSEX', 'India', 85600, 0.009], ['^NSEBANK', 'Bank NIFTY', 'India', 59200, 0.011], ['^CNXIT', 'NIFTY IT', 'India', 37200, 0.014], ['^NSEMDCP50', 'NIFTY Midcap 50', 'India', 16800, 0.013], ['^INDIAVIX', 'India VIX', 'India', 12.1, 0.05],
  ['^STOXX50E', 'Euro Stoxx 50', 'Europe', 5650, 0.01], ['^GDAXI', 'DAX', 'Europe', 23800, 0.011], ['^FTSE', 'FTSE 100', 'Europe', 9650, 0.008], ['^FCHI', 'CAC 40', 'Europe', 8050, 0.01],
  ['^N225', 'Nikkei 225', 'Asia', 49500, 0.014], ['^HSI', 'Hang Seng', 'Asia', 25800, 0.015], ['000001.SS', 'Shanghai Composite', 'Asia', 3880, 0.01], ['^KS11', 'KOSPI', 'Asia', 3950, 0.014], ['^TWII', 'Taiwan', 'Asia', 27200, 0.013], ['^AXJO', 'ASX 200', 'Asia', 8600, 0.008],
  ['^GSPTSE', 'S&P/TSX (Canada)', 'Americas', 30900, 0.008], ['^BVSP', 'Bovespa (Brazil)', 'Americas', 157000, 0.012], ['^MXX', 'IPC (Mexico)', 'Americas', 62800, 0.01], ['^MERV', 'Merval (Argentina)', 'Americas', 2950000, 0.025],
  ['FTSEMIB.MI', 'FTSE MIB (Italy)', 'Europe', 43200, 0.011], ['^IBEX', 'IBEX 35 (Spain)', 'Europe', 16300, 0.01], ['^AEX', 'AEX (Netherlands)', 'Europe', 945, 0.01], ['^SSMI', 'SMI (Switzerland)', 'Europe', 12800, 0.008], ['^OMX', 'OMX 30 (Sweden)', 'Europe', 2700, 0.01], ['^BFX', 'BEL 20 (Belgium)', 'Europe', 4950, 0.009], ['^ATX', 'ATX (Austria)', 'Europe', 4900, 0.01],
  ['399001.SS', 'Shenzhen Component', 'Asia', 13200, 0.014], ['^STI', 'Straits Times (Singapore)', 'Asia', 4520, 0.007], ['^JKSE', 'Jakarta Composite', 'Asia', 8500, 0.011], ['^KLSE', 'KLCI (Malaysia)', 'Asia', 1610, 0.007], ['^SET.BK', 'SET (Thailand)', 'Asia', 1270, 0.01], ['PSEI.PS', 'PSEi (Philippines)', 'Asia', 5900, 0.01], ['^NZ50', 'NZX 50 (New Zealand)', 'Asia', 13400, 0.007],
  ['^TA125.TA', 'TA-125 (Israel)', 'MEA', 3450, 0.011], ['^TASI.SR', 'Tadawul (Saudi Arabia)', 'MEA', 10900, 0.009], ['XU100.IS', 'BIST 100 (Turkey)', 'MEA', 11000, 0.016], ['^CASE30', 'EGX 30 (Egypt)', 'MEA', 40500, 0.012], ['^J203.JO', 'JSE All Share (South Africa)', 'MEA', 112000, 0.01],
  ['^IRX', 'US 13-week T-bill yield', 'Rates', 3.62, 0.004], ['^FVX', 'US 5-year yield', 'Rates', 3.85, 0.012], ['^TNX', 'US 10-year yield', 'Rates', 4.21, 0.011], ['^TYX', 'US 30-year yield', 'Rates', 4.78, 0.009], ['ZN=F', '10-year T-note futures', 'Rates', 112.5, 0.003],
  ['DX-Y.NYB', 'US dollar index (DXY)', 'FX', 99.6, 0.004], ['EURUSD=X', 'EUR/USD', 'FX', 1.158, 0.004], ['USDJPY=X', 'USD/JPY', 'FX', 155.2, 0.006], ['GBPUSD=X', 'GBP/USD', 'FX', 1.312, 0.005], ['USDINR=X', 'USD/INR', 'FX', 89.2, 0.002], ['USDCNY=X', 'USD/CNY', 'FX', 7.08, 0.002], ['AUDUSD=X', 'AUD/USD', 'FX', 0.652, 0.006], ['USDCHF=X', 'USD/CHF', 'FX', 0.8, 0.005], ['USDCAD=X', 'USD/CAD', 'FX', 1.40, 0.003], ['USDMXN=X', 'USD/MXN', 'FX', 18.4, 0.006], ['USDBRL=X', 'USD/BRL', 'FX', 5.35, 0.008], ['USDKRW=X', 'USD/KRW', 'FX', 1465, 0.005], ['USDSGD=X', 'USD/SGD', 'FX', 1.30, 0.003], ['USDZAR=X', 'USD/ZAR', 'FX', 17.2, 0.008], ['AUDJPY=X', 'AUD/JPY', 'FX', 101.2, 0.007], ['NZDUSD=X', 'NZD/USD', 'FX', 0.574, 0.006], ['EURGBP=X', 'EUR/GBP', 'FX', 0.882, 0.003], ['EURJPY=X', 'EUR/JPY', 'FX', 179.7, 0.006], ['GBPJPY=X', 'GBP/JPY', 'FX', 203.6, 0.007], ['EURCHF=X', 'EUR/CHF', 'FX', 0.928, 0.003], ['USDHKD=X', 'USD/HKD', 'FX', 7.78, 0.0004], ['USDTRY=X', 'USD/TRY', 'FX', 42.5, 0.004], ['USDIDR=X', 'USD/IDR', 'FX', 16650, 0.003],
  ['GC=F', 'Gold', 'Commodities', 4396, 0.011], ['SI=F', 'Silver', 'Commodities', 53.2, 0.02], ['CL=F', 'WTI crude', 'Commodities', 60.5, 0.02], ['BZ=F', 'Brent crude', 'Commodities', 64.1, 0.019], ['NG=F', 'Natural gas', 'Commodities', 4.2, 0.035], ['HG=F', 'Copper', 'Commodities', 5.1, 0.015], ['PL=F', 'Platinum', 'Commodities', 1580, 0.018], ['ZW=F', 'Wheat', 'Commodities', 540, 0.016], ['ZC=F', 'Corn', 'Commodities', 435, 0.013], ['ZS=F', 'Soybeans', 'Commodities', 1120, 0.011], ['PA=F', 'Palladium', 'Commodities', 1420, 0.024], ['HO=F', 'Heating oil', 'Commodities', 2.31, 0.02], ['RB=F', 'Gasoline', 'Commodities', 1.92, 0.021], ['KC=F', 'Coffee', 'Commodities', 395, 0.025], ['SB=F', 'Sugar', 'Commodities', 15.1, 0.02], ['CC=F', 'Cocoa', 'Commodities', 5300, 0.03], ['CT=F', 'Cotton', 'Commodities', 64.5, 0.014], ['LE=F', 'Live cattle', 'Commodities', 222, 0.01],
  ['BTC-USD', 'Bitcoin', 'Crypto', 92000, 0.03], ['ETH-USD', 'Ether', 'Crypto', 3050, 0.04], ['SOL-USD', 'Solana', 'Crypto', 138, 0.05], ['XRP-USD', 'XRP', 'Crypto', 2.18, 0.05], ['BNB-USD', 'BNB', 'Crypto', 880, 0.035], ['DOGE-USD', 'Dogecoin', 'Crypto', 0.152, 0.06], ['ADA-USD', 'Cardano', 'Crypto', 0.43, 0.055],
  ['^VIX', 'VIX (S&P 500 30-day)', 'Volatility', 16.8, 0.06], ['^VIX9D', 'VIX 9-day', 'Volatility', 15.2, 0.08], ['^VIX3M', 'VIX 3-month', 'Volatility', 18.9, 0.04], ['^VVIX', 'VVIX (vol of VIX)', 'Volatility', 92, 0.04], ['^VXN', 'Nasdaq 100 volatility', 'Volatility', 21.5, 0.05], ['^MOVE', 'MOVE (bond volatility)', 'Volatility', 78, 0.03],
];
export const OTHER = [
  ['XLK', 285, 0.016], ['SMH', 330, 0.022], ['XLC', 115, 0.013], ['XLY', 235, 0.014], ['XLF', 53, 0.012], ['XLI', 152, 0.011], ['XLB', 90, 0.012], ['XLE', 88, 0.015], ['XLV', 150, 0.009], ['XLP', 79, 0.007], ['XLU', 85, 0.009], ['XLRE', 41, 0.011],
  ['SPY', 683, 0.011], ['QQQ', 615, 0.014], ['IWM', 245, 0.016], ['RSP', 190, 0.01], ['MTUM', 240, 0.013], ['QUAL', 190, 0.01], ['VLUE', 125, 0.011], ['USMV', 95, 0.007], ['SPHB', 110, 0.019], ['SPLV', 72, 0.006], ['EEM', 54, 0.012], ['HYG', 80.5, 0.003], ['LQD', 110, 0.004], ['IEF', 96, 0.004], ['TLT', 89, 0.009], ['GLD', 404, 0.011], ['SHY', 82.8, 0.001], ['TIP', 110, 0.003], ['EMB', 95, 0.005], ['SLV', 48, 0.02], ['USO', 72, 0.02], ['DBC', 22.5, 0.011], ['KRE', 60, 0.018], ['XHB', 105, 0.017], ['ITA', 200, 0.012], ['IBB', 160, 0.014], ['VNQ', 89, 0.011], ['ARKK', 78, 0.025], ['EWJ', 80, 0.01], ['FXI', 39, 0.017], ['INDA', 53, 0.009], ['EWZ', 31, 0.015], ['EWG', 42, 0.011], ['EWU', 42, 0.009], ['EWY', 85, 0.017], ['EWT', 62, 0.015], ['EWW', 64, 0.012], ['EWA', 26, 0.01],
  ['^CNXIT', 37200, 0.014], ['NIFTY_FIN_SERVICE.NS', 27800, 0.011], ['^CNXPSUBANK', 8100, 0.016], ['^CNXAUTO', 27400, 0.012], ['^CNXPHARMA', 22900, 0.01], ['^CNXFMCG', 56100, 0.008], ['^CNXMETAL', 10300, 0.016],
  ['^CNXENERGY', 35800, 0.012], ['^CNXREALTY', 920, 0.02], ['^CNXINFRA', 9400, 0.01], ['^CNXMEDIA', 1530, 0.016],
];
const ONAME = { XLK: 'Technology (XLK)', SMH: 'Semiconductors (SMH)', XLC: 'Communication (XLC)', XLY: 'Consumer discretionary (XLY)', XLF: 'Financials (XLF)', XLI: 'Industrials (XLI)', XLB: 'Materials (XLB)', XLE: 'Energy (XLE)', XLV: 'Healthcare (XLV)', XLP: 'Consumer staples (XLP)', XLU: 'Utilities (XLU)', XLRE: 'Real estate (XLRE)', SPY: 'S&P 500 ETF (SPY)', QQQ: 'Nasdaq 100 ETF (QQQ)', IWM: 'Small caps (IWM)', RSP: 'Equal weight S&P', MTUM: 'Momentum', QUAL: 'Quality', VLUE: 'Value', USMV: 'Low volatility', SPHB: 'High beta', SPLV: 'Low vol (SPLV)', EEM: 'Emerging markets', HYG: 'High-yield bonds', LQD: 'Investment-grade bonds', IEF: '7–10y Treasuries', TLT: 'Long Treasuries (TLT)', GLD: 'Gold ETF (GLD)', SHY: '1-3y Treasuries', TIP: 'Inflation-linked Treasuries', EMB: 'EM dollar bonds', SLV: 'Silver ETF', USO: 'Oil ETF', DBC: 'Commodities ETF', KRE: 'Regional banks', XHB: 'Homebuilders', ITA: 'Aerospace & defence', IBB: 'Biotech', VNQ: 'Real estate (REITs)', ARKK: 'Innovation (ARK)', EWJ: 'Japan ETF', FXI: 'China large caps ETF', INDA: 'India ETF', EWZ: 'Brazil ETF', EWG: 'Germany ETF', EWU: 'UK ETF', EWY: 'South Korea ETF', EWT: 'Taiwan ETF', EWW: 'Mexico ETF', EWA: 'Australia ETF', 'NIFTY_FIN_SERVICE.NS': 'NIFTY Financial Services', '^CNXPSUBANK': 'NIFTY PSU Bank', '^CNXAUTO': 'NIFTY Auto', '^CNXPHARMA': 'NIFTY Pharma', '^CNXFMCG': 'NIFTY FMCG', '^CNXMETAL': 'NIFTY Metal', '^CNXENERGY': 'NIFTY Energy', '^CNXREALTY': 'NIFTY Realty', '^CNXINFRA': 'NIFTY Infrastructure', '^CNXMEDIA': 'NIFTY Media' };
// constituents: made-up prices (US$ 20–900, ₹ 150–9,000) with a volatility by sector
const VOL = { Technology: 0.022, Communication: 0.019, 'Consumer discretionary': 0.02, Energy: 0.017, Financials: 0.015, Healthcare: 0.014, Industrials: 0.015, Materials: 0.016, 'Real estate': 0.015, Utilities: 0.011, 'Consumer staples': 0.01, IT: 0.017, Auto: 0.018, 'Metals & mining': 0.022, FMCG: 0.011, Pharma: 0.014, Power: 0.016, Telecom: 0.014, 'Capital goods': 0.018, Consumer: 0.018 };
const STOCKS = [...US_STOCKS.map(([s, n, sec]) => [s, { n, g: 'US stocks', sec, p: 20 + (hash(s) % 880), v: VOL[sec] || 0.018 }]), ...IN_STOCKS.map(([s, n, sec]) => [s, { n, g: 'India stocks', sec, p: 150 + (hash(s) % 8850), v: VOL[sec] || 0.018 }])];
const BASE = new Map([...OTHER.map((o) => [o[0], { n: ONAME[o[0]] || o[0], g: /^XL|^SMH$/.test(o[0]) ? 'US sectors' : /^\^CNX|^NIFTY_/.test(o[0]) ? 'India sectors' : 'Style', p: o[1], v: o[2] }]), ...STOCKS, ...WORLD.map((w) => [w[0], { n: w[1], g: w[2], p: w[3], v: w[4] }])]); // the monitor's names win
// currency crosses (e.g. GBPJPY=X) priced from their two US-dollar legs, so the preview shows sensible rates
const usdPer = (c) => (c === 'USD' ? 1 : BASE.get(`${c}USD=X`)?.p ?? (BASE.get(`USD${c}=X`) ? 1 / BASE.get(`USD${c}=X`).p : null));
const crossLevel = (s) => { const m = /^([A-Z]{3})([A-Z]{3})=X$/.exec(s), a = m && usdPer(m[1]), b = m && usdPer(m[2]); return a && b ? { n: `${m[1]}/${m[2]}`, p: +(a / b).toPrecision(5), v: 0.006 } : null; };
const levelFor = (s) => BASE.get(s) || crossLevel(s) || { n: s, p: 50 + (hash(s) % 400), v: 0.018 };

// ── quotes ──
export function sampleQuotes(now = Date.now()) {
  return [...BASE.entries()].map(([s, b]) => {
    const R = rng(hash(s) + Math.floor(now / DAY)), M = rng(7 + Math.floor(now / DAY));
    const mkt = M.n(), region = ({ US: 0.2, 'US stocks': 0.2, India: -0.3, 'India stocks': -0.3, Europe: 0.1, Asia: 0, Americas: 0.15, MEA: -0.1 }[b.g] ?? 0) + (b.sec ? rng(hash(b.sec) + Math.floor(now / DAY)).n() * 0.5 : 0);
    const beta = /VIX|VXN|MOVE|VVIX|TLT|IEF|GC=F|GLD|JPY|CHF|DX-Y/.test(s) ? -0.6 : /USD|INR|CNY|EUR|GBP|AUD|ZW|ZC|ZS|NG|BTC|ETH/.test(s) ? 0.2 : 1;
    const chp = (beta * (mkt * 0.45 + region) * 0.7 + R.n() * 0.75) * b.v * 60; // a mixed board: market factor plus a lot of noise
    const pc = b.p / (1 + chp / 100), spark = [];
    let x = pc;
    for (let i = 0; i < 78; i++) { x += (b.p - x) / (78 - i) + R.n() * b.p * b.v * 0.08; spark.push([now - (78 - i) * 5 * 60e3, +x.toFixed(5)]); }
    spark.push([now, b.p]);
    if (b.sec) spark.length = 0;
    return { s, n: b.n, g: b.g, sec: b.sec, p: b.p, vol: b.sec ? Math.round(3e6 * (0.4 + R.u())) : undefined, pc: +pc.toFixed(5), ch: +(b.p - pc).toFixed(5), chp: +chp.toFixed(3), t: now - 30e3, at: now, spark, cur: /\.NS|\^NSE|\^BSE|\^CNX|INDIAVIX|NIFTY/.test(s) ? 'INR' : 'USD' };
  });
}
const HEADS = [
  ['Federal Reserve', 'Central banks', 'Federal Reserve Board announces approval of application by a bank holding company'],
  ['RBI', 'Central banks', 'RBI releases weekly statistical supplement'],
  ['Sample', 'US', 'Treasury yields slip as traders weigh softer jobless claims'],
  ['Sample', 'India', 'Nifty ends higher as banks and IT stocks rally; FPIs turn buyers'],
  ['Sample', 'Global', 'Gold climbs as the dollar weakens ahead of US inflation data'],
  ['Sample', 'US', 'Nasdaq hits record high as chip stocks rally on AI demand'],
  ['Sample', 'Global', 'Oil jumps after drone attack near Strait of Hormuz'],
  ['Sample', 'India', 'Rupee slips to record low as crude rises and importers buy dollars'],
  ['Sample', 'Global', 'ECB officials signal rates on hold through the winter'],
  ['Sample', 'US', 'Retail sales beat expectations; consumer spending holds up'],
  ['Sample', 'India', 'India CPI inflation eases to 3.1%, giving the RBI room to cut'],
  ['Sample', 'Global', 'China factory activity contracts for a third month'],
  ['Sample', 'US', 'Tech stocks slide as Treasury yields surge on hot PPI'],
  ['Sample', 'India', 'Sensex falls 600 points as metal and auto stocks drag'],
  ['Sample', 'Global', 'Central banks bought gold for a ninth straight month'],
  ['Sample', 'US', 'Jobless claims rise to highest since August'],
];
export function sampleHeadlines(now = Date.now()) {
  return HEADS.map(([source, region, title], i) => ({ id: `s${i}`, title, source, region, at: now - (i * 47 + 3) * 60e3, link: source === 'Federal Reserve' ? 'https://www.federalreserve.gov/newsevents.htm' : source === 'RBI' ? 'https://www.rbi.org.in' : null }));
}
export function sampleSnapshot(now = Date.now()) {
  return { quotes: sampleQuotes(now), headlines: sampleHeadlines(now), status: { mode: 'sample', quotes: BASE.size, symbols: BASE.size, lastFull: now, clients: 1, news: { at: now, ok: 3, failed: 0 }, budget: { usedLastMinute: 0, limit: 60 }, stepSeconds: 1 }, serverTime: now };
}
/** Simulated stream: a few quotes move every ~1.2 s, a headline now and then */
export function sampleStream(onEvent, onState) {
  onState('connecting');
  const qs = new Map(sampleQuotes().map((q) => [q.s, q]));
  let n = 0;
  const t0 = setTimeout(() => { onState('live'); onEvent('hello', { ...sampleSnapshot(), quotes: [...qs.values()] }); }, 300);
  const R = rng(99);
  const tick = setInterval(() => {
    const keys = [...qs.keys()], out = [];
    for (let i = 0; i < 3 + Math.floor(R.u() * 6); i++) {
      const q = qs.get(keys[Math.floor(R.u() * keys.length)]), b = levelFor(q.s);
      const p = +(q.p * (1 + R.n() * b.v * 0.02)).toFixed(5);
      const nq = { ...q, p, ch: +(p - q.pc).toFixed(5), chp: +(((p - q.pc) / q.pc) * 100).toFixed(3), t: Date.now(), at: Date.now(), spark: q.spark.length ? [...q.spark.slice(-79), [Date.now(), p]] : q.spark };
      qs.set(q.s, nq); out.push(nq);
    }
    onEvent('quotes', out);
    if (++n % 25 === 0) { const [source, region, title] = HEADS[Math.floor(R.u() * HEADS.length)]; onEvent('news', [{ id: `live${n}`, title: `${title} (sample)`, source, region, at: Date.now(), link: null }]); }
  }, 1200);
  return () => { clearTimeout(t0); clearInterval(tick); onState('closed'); };
}

// ── history: correlated random walks ending at the sample price ──
const FACTOR = (() => { const R = rng(4242), out = []; for (let i = 0; i < 26 * 260; i++) out.push(R.n()); return out; })();
export function sampleCloses(sym, years = 2, now = Date.now()) {
  const b = levelFor(sym), R = rng(hash(sym));
  const beta = /^\^(VIX|VIX9D|VIX3M|VVIX|VXN|MOVE|INDIAVIX)|TLT|IEF|GLD|GC=F|SI=F|DX-Y|JPY|CHF/.test(sym) ? -0.3 : /XLU|XLP|USMV|SPLV|XLV/.test(sym) ? 0.5 : /SMH|SPHB|XLK|NQ|NDX|IXIC|QQQ/.test(sym) ? 1.3 : 1;
  const drift = (/GC=F|GLD|SMH|XLK|NDX|QQQ|NIFTY|NSEI/.test(sym) ? 0.0006 : 0.0003) + (hash(sym) % 7 - 3) * 0.00005;
  const days = []; let t = Math.floor(now / DAY) * DAY; while (days.length < Math.round(years * 252)) { if (![0, 6].includes(new Date(t).getUTCDay())) days.unshift(t); t -= DAY; }
  const r = days.map((_, i) => drift + b.v * (beta * 0.6 * FACTOR[i % FACTOR.length] + Math.sqrt(Math.max(0.1, 1 - (beta * 0.6) ** 2)) * R.n()));
  let cum = 0; const lv = r.map((x) => (cum += x));
  return days.map((d, i) => [ymd(d), +(b.p * Math.exp(lv[i] - cum)).toFixed(4)]);
}
export function sampleHistory(symbols, years = 2) {
  return { series: Object.fromEntries(symbols.map((s) => [s, { closes: sampleCloses(s, years), name: levelFor(s).n, currency: 'USD' }])), failed: [], years };
}

// ── macro: every dashboard series with a plausible path ──
const T = (d) => Date.parse(d + 'T00:00:00Z');
const path = (anchors) => (t) => { const y = 1970 + t / (365.25 * DAY); if (y <= anchors[0][0]) return anchors[0][1]; for (let i = 1; i < anchors.length; i++) if (y <= anchors[i][0]) { const [a, va] = anchors[i - 1], [b, vb] = anchors[i]; return va + ((vb - va) * (y - a)) / (b - a); } return anchors.at(-1)[1]; };
// [name, section, unit, show, lag, hot, freq, level-or-growth path, noise]
const P = (pts) => path(pts);
const LV = {
  growth3: P([[2005, 3], [2008.5, 3.5], [2009.5, -1], [2011, 2.5], [2020.2, 2.5], [2020.4, -8], [2021.5, 9], [2022.5, 6], [2024, 3], [2026.9, 2.6]]),
  infl: P([[2005, 2.5], [2008.6, 4.5], [2009.5, -0.5], [2011.5, 3.5], [2015, 0.5], [2019, 2], [2020.4, 0.5], [2022.5, 8.5], [2023.6, 3.5], [2024.7, 2.7], [2026.9, 2.8]]),
  core: P([[2005, 2.2], [2010.3, 0.8], [2012, 2.3], [2019.5, 2.2], [2020.4, 1.2], [2022.7, 6.5], [2023.7, 4.1], [2024.7, 3.2], [2026.9, 2.8]]),
  un: P([[2005, 5.3], [2007.2, 4.4], [2009.8, 10], [2015, 5.5], [2019.9, 3.5], [2020.3, 14.7], [2021, 6.4], [2022.5, 3.6], [2024.6, 4.2], [2026.9, 4.5]]),
  ff: P([[2005, 2.25], [2006.5, 5.25], [2007.7, 5.25], [2008.96, 0.25], [2015.95, 0.25], [2018.96, 2.5], [2019.55, 2.5], [2019.83, 1.75], [2020.15, 1.75], [2020.21, 0.25], [2022.2, 0.25], [2023.6, 5.5], [2024.7, 5.5], [2024.96, 4.5], [2025.7, 4.5], [2025.96, 3.75], [2026.5, 3.5], [2026.95, 3.5]]),
  real: P([[2005, 1.8], [2008.5, 2.3], [2009, 1.3], [2012.6, -0.8], [2013.6, 0.6], [2016.5, 0], [2018.8, 1.1], [2020.6, -1], [2021.9, -1], [2022.8, 1.6], [2023.8, 2.4], [2024.7, 1.6], [2026.9, 1.8]]),
  be: P([[2005, 2.4], [2008.7, 1.2], [2009.6, 2.2], [2015.9, 1.5], [2018.5, 2.1], [2020.2, 1.0], [2022.3, 3.0], [2023.5, 2.3], [2026.9, 2.3]]),
  hy: P([[2005, 3.5], [2007, 2.6], [2008.9, 19], [2009.9, 6.5], [2014.5, 3.5], [2016.1, 8], [2018, 3.3], [2020.25, 10.5], [2021.5, 3.1], [2022.5, 5.8], [2024.9, 2.8], [2026.9, 3.0]]),
  nfci: P([[2005, -0.5], [2008.9, 2.5], [2010, -0.1], [2015, -0.6], [2020.25, 0.4], [2021.5, -0.65], [2022.8, -0.1], [2026.9, -0.5]]),
  fsi: P([[2005, -0.5], [2008.9, 5.5], [2010, 0.5], [2015, -0.5], [2020.25, 3.3], [2021.5, -1], [2023.2, 0.5], [2026.9, -0.7]]),
  wal: P([[2005, 850], [2008.7, 900], [2008.95, 2200], [2014.8, 4500], [2019.6, 3800], [2020.45, 7000], [2022.3, 8950], [2025.4, 6700], [2026.9, 6550]]),
};
const G = (name, section, unit, show, lag, hot, freq, f, noise) => ({ name, section, unit, show, lag, hot, freq, f, noise });
const idx = (g) => g; // marker: f is a growth rate (%/yr) to compound into an index
const SPEC = {
  CPIAUCSL: G('CPI', 'inflation', '%', 'yoy', 45, 1, 'm', idx(LV.infl), 0.15), CPILFESL: G('Core CPI', 'inflation', '%', 'yoy', 45, 1, 'm', idx(LV.core), 0.08), PCEPI: G('PCE prices', 'inflation', '%', 'yoy', 60, 1, 'm', idx((t) => LV.infl(t) - 0.4), 0.1),
  PCEPILFE: G('Core PCE prices', 'inflation', '%', 'yoy', 60, 1, 'm', idx((t) => LV.core(t) - 0.35), 0.06), PPIFIS: G('PPI final demand', 'inflation', '%', 'yoy', 45, 1, 'm', idx((t) => LV.infl(t) * 1.1), 0.3), CUSR0000SAH1: G('Shelter CPI', 'inflation', '%', 'yoy', 45, 1, 'm', idx((t) => LV.core(t) + 1), 0.05),
  IR: G('Import prices', 'inflation', '%', 'yoy', 45, 1, 'm', idx((t) => LV.infl(t) - 1), 0.4), IQ: G('Export prices', 'inflation', '%', 'yoy', 45, 1, 'm', idx((t) => LV.infl(t) - 0.6), 0.4), CES0500000003: G('Average hourly earnings', 'inflation', '%', 'yoy', 38, 1, 'm', idx((t) => 2.5 + LV.core(t) * 0.5), 0.15),
  ECIALLCIV: G('Employment cost index', 'inflation', '%', 'yoy', 120, 1, 'q', idx((t) => 2.3 + LV.core(t) * 0.4), 0.1), MICH: G('Consumer 1-year inflation expectations (UMich)', 'inflation', '%', 'level', 30, 1, 'm', (t) => 2.4 + LV.infl(t) * 0.35, 0.2),
  T5YIE: G('5-year breakeven inflation', 'inflation', '%', 'level', 0, 1, 'd', (t) => LV.be(t) - 0.1, 0.05), T10YIE: G('10-year breakeven inflation', 'inflation', '%', 'level', 0, 1, 'd', LV.be, 0.04), T5YIFR: G('5y5y forward inflation', 'inflation', '%', 'level', 0, 1, 'd', (t) => LV.be(t) + 0.1, 0.04),
  GDPC1: G('Real GDP', 'growth', '%', 'yoy', 121, 1, 'q', idx(LV.growth3), 0.3), GDP: G('Nominal GDP', 'growth', '%', 'yoy', 121, 1, 'q', idx((t) => LV.growth3(t) + LV.infl(t)), 0.3), INDPRO: G('Industrial production', 'growth', '%', 'yoy', 47, 1, 'm', idx((t) => LV.growth3(t) - 1.5), 0.4),
  RSAFS: G('Retail sales', 'growth', '%', 'yoy', 45, 1, 'm', idx((t) => LV.growth3(t) + LV.infl(t) + 0.5), 0.5), DGORDER: G('Durable goods orders', 'growth', '%', 'yoy', 56, 1, 'm', idx((t) => LV.growth3(t) + 1), 2), AMTMNO: G('Factory orders (manufacturers’ new orders)', 'growth', '%', 'yoy', 65, 1, 'm', idx((t) => LV.growth3(t) + 0.5), 1),
  CFNAI: G('Chicago Fed National Activity Index', 'growth', 'index', 'level', 55, 1, 'm', (t) => (LV.growth3(t) - 2.5) * 0.25, 0.25), GACDFSA066MSFRBPHI: G('Philly Fed manufacturing (current activity)', 'growth', 'index', 'level', 20, 1, 'm', (t) => (LV.growth3(t) - 2) * 4, 9),
  GACDINA066MSFRBNY: G('Empire State manufacturing', 'growth', 'index', 'level', 15, 1, 'm', (t) => (LV.growth3(t) - 2.2) * 4, 9), UMCSENT: G('Consumer sentiment (UMich)', 'growth', 'index', 'level', 30, 1, 'm', (t) => 92 - LV.infl(t) * 3.5 - (LV.un(t) - 4) * 3, 3),
  TCU: G('Capacity utilisation', 'growth', '%', 'level', 47, 1, 'm', (t) => 79 + (LV.growth3(t) - 2.5) * 0.8, 0.4), BUSINV: G('Business inventories', 'growth', '%', 'yoy', 75, 1, 'm', idx((t) => LV.growth3(t) + 1), 0.3),
  HOUST: G('Housing starts', 'growth', 'k', 'level', 48, 1, 'm', (t) => 1350 - (LV.ff(t) - 2) * 40, 70), PERMIT: G('Building permits', 'growth', 'k', 'level', 48, 1, 'm', (t) => 1380 - (LV.ff(t) - 2) * 42, 50),
  PAYEMS: G('Non-farm payrolls (monthly change)', 'labour', 'k', 'diff', 38, 1, 'm', idx((t) => (5.4 - LV.un(t)) * 0.8 + 0.6), 0.08), UNRATE: G('Unemployment rate', 'labour', '%', 'level', 38, -1, 'm', LV.un, 0.08), U6RATE: G('Underemployment (U-6)', 'labour', '%', 'level', 38, -1, 'm', (t) => LV.un(t) * 1.8 + 0.5, 0.1),
  ICSA: G('Initial jobless claims', 'labour', 'k', 'level', 5, -1, 'w', (t) => 160 + LV.un(t) * 15, 10), CCSA: G('Continuing claims', 'labour', 'k', 'level', 12, -1, 'w', (t) => 900 + LV.un(t) * 210, 25),
  JTSJOL: G('JOLTS job openings', 'labour', 'k', 'level', 68, 1, 'm', (t) => 11000 - LV.un(t) * 900, 250), JTSQUR: G('Quits rate', 'labour', '%', 'level', 68, 1, 'm', (t) => 3.2 - LV.un(t) * 0.18, 0.05), CIVPART: G('Labour force participation', 'labour', '%', 'level', 38, 1, 'm', (t) => 62.6, 0.1),
  OPHNFB: G('Productivity', 'labour', '%', 'yoy', 130, 1, 'q', idx(() => 1.6), 0.6), ULCNFB: G('Unit labour costs', 'labour', '%', 'yoy', 130, 1, 'q', idx((t) => LV.core(t) - 0.5), 0.6), SAHMREALTIME: G('Sahm recession indicator', 'labour', 'pts', 'level', 38, -1, 'm', (t) => 0.15 + Math.max(0, LV.un(t) - 4.2) * 0.3, 0.04),
  DFEDTARU: G('Fed funds target (upper)', 'rates', '%', 'level', 0, 1, 'd', (t) => Math.round(LV.ff(t) * 4) / 4, 0), DFF: G('Effective fed funds rate', 'rates', '%', 'level', 1, 1, 'd', (t) => Math.round(LV.ff(t) * 4) / 4 - 0.17, 0.005), SOFR: G('SOFR', 'rates', '%', 'level', 1, 1, 'd', (t) => Math.round(LV.ff(t) * 4) / 4 - 0.15, 0.01),
  DGS1MO: G('1-month Treasury', 'rates', '%', 'level', 0, 1, 'd', (t) => LV.ff(t) - 0.12, 0.02), DGS3MO: G('3-month Treasury', 'rates', '%', 'level', 0, 1, 'd', (t) => LV.ff(t) - 0.15, 0.02), DGS6MO: G('6-month Treasury', 'rates', '%', 'level', 0, 1, 'd', (t) => LV.ff(t) - 0.2, 0.02),
  DGS1: G('1-year Treasury', 'rates', '%', 'level', 0, 1, 'd', (t) => LV.ff(t) - 0.28, 0.03), DGS2: G('2-year Treasury', 'rates', '%', 'level', 0, 1, 'd', (t) => LV.ff(t) - 0.2 + 0.05, 0.04), DGS3: G('3-year Treasury', 'rates', '%', 'level', 0, 1, 'd', (t) => (LV.ff(t) + LV.real(t) + LV.be(t)) / 2, 0.04),
  DGS5: G('5-year Treasury', 'rates', '%', 'level', 0, 1, 'd', (t) => LV.real(t) + LV.be(t) - 0.3, 0.04), DGS7: G('7-year Treasury', 'rates', '%', 'level', 0, 1, 'd', (t) => LV.real(t) + LV.be(t) - 0.12, 0.04), DGS10: G('10-year Treasury', 'rates', '%', 'level', 0, 1, 'd', (t) => LV.real(t) + LV.be(t), 0.04),
  DGS20: G('20-year Treasury', 'rates', '%', 'level', 0, 1, 'd', (t) => LV.real(t) + LV.be(t) + 0.45, 0.04), DGS30: G('30-year Treasury', 'rates', '%', 'level', 0, 1, 'd', (t) => LV.real(t) + LV.be(t) + 0.55, 0.04), DFII5: G('5-year real yield (TIPS)', 'rates', '%', 'level', 0, 1, 'd', (t) => LV.real(t) - 0.25, 0.04),
  DFII10: G('10-year real yield (TIPS)', 'rates', '%', 'level', 0, 1, 'd', LV.real, 0.04), T10Y2Y: G('10y minus 2y', 'rates', '%', 'level', 0, 1, 'd', (t) => LV.real(t) + LV.be(t) - LV.ff(t) + 0.15, 0.03), T10Y3M: G('10y minus 3-month', 'rates', '%', 'level', 0, 1, 'd', (t) => LV.real(t) + LV.be(t) - LV.ff(t) + 0.15, 0.03),
  ECBDFR: G('ECB deposit rate', 'rates', '%', 'level', 0, 1, 'd', (t) => Math.max(-0.5, Math.round((LV.ff(t) - 1.4) * 4) / 4), 0), IRSTCB01INM156N: G('RBI policy rate (OECD series)', 'rates', '%', 'level', 30, 1, 'm', (t) => Math.round((LV.ff(t) * 0.5 + 4) * 4) / 4, 0),
  IRSTCB01GBM156N: G('Bank of England rate (OECD series)', 'rates', '%', 'level', 30, 1, 'm', (t) => Math.max(0.1, Math.round(LV.ff(t) * 4) / 4), 0), IRSTCB01JPM156N: G('Bank of Japan rate (OECD series)', 'rates', '%', 'level', 30, 1, 'm', (t) => (t > T('2024-03-01') ? (t > T('2025-01-25') ? 0.5 : 0.25) : -0.1), 0),
  WALCL: G('Fed balance sheet', 'liquidity', '$bn', 'level', 1, 1, 'w', LV.wal, 8), WRESBAL: G('Bank reserves at the Fed', 'liquidity', '$bn', 'level', 1, 1, 'w', (t) => LV.wal(t) * 0.45, 40), RRPONTSYD: G('Fed reverse repo', 'liquidity', '$bn', 'level', 0, -1, 'd', P([[2005, 0], [2021.2, 0], [2022.9, 2300], [2023.5, 2000], [2024.9, 150], [2025.6, 20], [2026.9, 5]]), 3),
  WTREGEN: G('Treasury cash account (TGA)', 'liquidity', '$bn', 'level', 1, -1, 'w', P([[2005, 5], [2008.8, 300], [2010, 100], [2016, 350], [2020.5, 1700], [2021.6, 200], [2022.5, 750], [2023.4, 50], [2023.9, 750], [2026.9, 850]]), 30),
  M1SL: G('M1 money supply', 'liquidity', '%', 'yoy', 25, 1, 'm', idx(P([[2005, 2], [2020.2, 5], [2020.5, 60], [2021.5, 15], [2023, -5], [2024.5, 1], [2026.9, 3]])), 0.3), M2SL: G('M2 money supply', 'liquidity', '%', 'yoy', 25, 1, 'm', idx(P([[2005, 5], [2020.2, 7], [2021, 25], [2022.5, 2], [2023.4, -4], [2024.5, 2], [2026.9, 4.5]])), 0.2),
  TOTLL: G('Bank loans and leases', 'liquidity', '%', 'yoy', 10, 1, 'w', idx((t) => 3 + LV.growth3(t) * 0.8), 0.1), DPSACBW027SBOG: G('Bank deposits', 'liquidity', '%', 'yoy', 10, 1, 'w', idx((t) => 4 + LV.ff(t) * -0.3), 0.1),
  NFCI: G('Financial conditions (Chicago Fed)', 'liquidity', 'index', 'level', 5, -1, 'w', LV.nfci, 0.03), STLFSI4: G('Financial stress (St. Louis Fed)', 'liquidity', 'index', 'level', 6, -1, 'w', LV.fsi, 0.1), DCPF3M: G('3-month commercial paper rate', 'liquidity', '%', 'level', 1, 1, 'd', (t) => LV.ff(t) - 0.05, 0.03),
  BAMLC0A0CM: G('Investment-grade credit spread', 'credit', '%', 'level', 0, -1, 'd', (t) => 0.6 + LV.hy(t) * 0.25, 0.02), BAMLH0A0HYM2: G('High-yield credit spread', 'credit', '%', 'level', 0, -1, 'd', LV.hy, 0.06), BAMLH0A3HYC: G('CCC credit spread', 'credit', '%', 'level', 0, -1, 'd', (t) => LV.hy(t) * 2.6, 0.2),
  DRTSCILM: G('Banks tightening business-loan standards', 'credit', '%', 'level', 35, -1, 'q', (t) => (LV.hy(t) - 4) * 8, 4), DRCCLACBS: G('Credit-card delinquency rate', 'credit', '%', 'level', 60, -1, 'q', (t) => 2.2 + LV.un(t) * 0.25, 0.1), TOTALSL: G('Consumer credit', 'credit', '%', 'yoy', 38, 1, 'm', idx((t) => 3 + LV.growth3(t) * 0.6), 0.2),
  DTWEXBGS: G('Broad dollar index', 'fx', 'index', 'level', 0, 1, 'd', P([[2005, 105], [2008.3, 88], [2009.2, 103], [2011.5, 94], [2015.2, 115], [2018.1, 110], [2020.3, 126], [2021.1, 112], [2022.8, 128], [2023.5, 118], [2025.0, 129], [2025.6, 120], [2026.9, 121]]), 0.4),
  DTWEXAFEGS: G('Dollar vs advanced economies', 'fx', 'index', 'level', 0, 1, 'd', P([[2005, 100], [2008.3, 84], [2015.2, 108], [2020.3, 113], [2022.8, 122], [2025.0, 117], [2026.9, 110]]), 0.4), DTWEXEMEGS: G('Dollar vs emerging markets', 'fx', 'index', 'level', 0, 1, 'd', P([[2006, 100], [2011.5, 98], [2016, 120], [2020.3, 132], [2022.8, 130], [2026.9, 128]]), 0.3),
  RTWEXBGS: G('Real broad dollar (inflation-adjusted)', 'fx', 'index', 'level', 20, 1, 'm', P([[2005, 95], [2011.5, 85], [2015.2, 100], [2022.8, 112], [2025.0, 113], [2026.9, 106]]), 0.4), DEXINUS: G('Rupees per US dollar', 'fx', '₹', 'level', 1, 1, 'd', P([[2005, 44], [2008, 39], [2009.2, 50], [2013.7, 66], [2018.8, 73], [2020.3, 76], [2022.8, 82], [2024.9, 85.5], [2025.6, 87.5], [2026.9, 89.2]]), 0.15),
  DCOILWTICO: G('WTI crude', 'commodities', '$', 'level', 1, 1, 'd', P([[2005, 50], [2008.5, 140], [2009, 40], [2011.3, 110], [2014.5, 105], [2016.1, 30], [2018.8, 75], [2020.3, 20], [2022.4, 115], [2023.5, 70], [2024.3, 85], [2026.9, 60]]), 1.2),
  DCOILBRENTEU: G('Brent crude', 'commodities', '$', 'level', 1, 1, 'd', P([[2005, 52], [2008.5, 143], [2009, 42], [2011.3, 120], [2014.5, 110], [2016.1, 30], [2018.8, 85], [2020.3, 22], [2022.4, 120], [2023.5, 75], [2024.3, 90], [2026.9, 64]]), 1.2),
  DHHNGSP: G('Henry Hub natural gas', 'commodities', '$', 'level', 1, 1, 'd', P([[2005, 8], [2008.5, 12], [2012.3, 2], [2014, 5], [2016.2, 1.8], [2020.5, 1.7], [2022.6, 9], [2024.2, 1.6], [2026.9, 4.2]]), 0.15), PCOPPUSDM: G('Copper (global price)', 'commodities', '$/t', 'level', 20, 1, 'm', P([[2005, 3500], [2008.4, 8500], [2009, 3200], [2011.1, 9800], [2016, 4600], [2020.3, 5000], [2021.4, 10000], [2024.4, 10000], [2026.9, 11000]]), 150),
  MTSDS133FMS: G('Federal surplus or deficit (monthly)', 'fiscal', '$bn', 'level', 15, 1, 'm', (t) => -80 - (LV.un(t) - 4) * 30, 90), FYFSGDA188S: G('Federal deficit as % of GDP', 'fiscal', '%', 'level', 100, 1, 'a', P([[2005, -2.5], [2009, -9.8], [2015, -2.4], [2020, -14.7], [2022, -5.4], [2024, -6.3], [2026, -6]]), 0),
  GFDEGDQ188S: G('Federal debt as % of GDP', 'fiscal', '%', 'level', 90, -1, 'q', P([[2005, 61], [2009, 85], [2015, 100], [2020.3, 128], [2022, 120], [2026.9, 122]]), 0.5), A091RC1Q027SBEA: G('Federal interest payments', 'fiscal', '$bn', 'level', 60, -1, 'q', P([[2005, 300], [2015, 430], [2021, 550], [2023.5, 1000], [2026.9, 1250]]), 10),
  CP0000EZ19M086NEST: G('Euro area inflation (HICP)', 'global', '%', 'yoy', 20, 1, 'm', idx((t) => LV.infl(t) * 0.9), 0.15), GBRCPIALLMINMEI: G('UK inflation', 'global', '%', 'yoy', 45, 1, 'm', idx((t) => LV.infl(t) * 1.1 + 0.4), 0.2), JPNCPIALLMINMEI: G('Japan inflation', 'global', '%', 'yoy', 45, 1, 'm', idx((t) => (t > T('2022-01-01') ? 2.8 : 0.3)), 0.2),
  CHNCPIALLMINMEI: G('China inflation', 'global', '%', 'yoy', 45, 1, 'm', idx((t) => (t > T('2023-01-01') ? 0.2 : 2)), 0.3), INDCPIALLMINMEI: G('India inflation', 'global', '%', 'yoy', 45, 1, 'm', idx((t) => (t > T('2025-01-01') ? 2.5 : 5.5)), 0.4), CLVMNACSCAB1GQEA19: G('Euro area real GDP', 'global', '%', 'yoy', 75, 1, 'q', idx((t) => LV.growth3(t) * 0.5), 0.3),
};
export function sampleTerminalMacro(now = Date.now()) {
  const series = {};
  for (const [id, s] of Object.entries(SPEC)) {
    const R = rng(hash(id)), step = { d: 7, w: 7, m: 'm', q: 'q', a: 'a' }[s.freq];
    const dates = [];
    if (step === 7) { for (let t = T('2005-01-07'); t < now - DAY; t += 7 * DAY) dates.push(t); }
    else { const mstep = step === 'm' ? 1 : step === 'q' ? 3 : 12; for (let y = 2005, m = 0; ; m += mstep) { const t = Date.UTC(y + Math.floor(m / 12), m % 12, 1); if (t > now - s.lag * DAY) break; dates.push(t); } }
    let lvl = 100, pts;
    if (s.show === 'yoy' || s.show === 'diff') {
      const per = step === 7 ? 52 : step === 'm' ? 12 : step === 'q' ? 4 : 1;
      pts = dates.map((t) => [ymd(t), +((lvl *= 1 + (s.f(t) / 100) / per + (s.noise / 100) * R.n() / Math.sqrt(per))).toFixed(3)]);
      if (id === 'PAYEMS') pts = pts.map(([d, v]) => [d, Math.round(v * 1500)]);
    } else pts = dates.map((t) => [ymd(t), +(s.f(t) + s.noise * R.n()).toFixed(3)]);
    series[id] = { name: s.name, section: s.section, unit: s.unit, show: s.show, lag: s.lag, hot: s.hot, freq: s.freq === 'd' ? 'd' : null, points: pts, last: pts.at(-1) };
  }
  return { series, missing: [], cachedAt: now, demo: true };
}

// ── positioning ──
const COTS = [['gold', 'Gold', 'dis'], ['silver', 'Silver', 'dis'], ['copper', 'Copper', 'dis'], ['crude', 'WTI crude oil', 'dis'], ['natgas', 'Natural gas', 'dis'], ['corn', 'Corn', 'dis'], ['sp500', 'E-mini S&P 500', 'tff'], ['nasdaq', 'E-mini Nasdaq 100', 'tff'], ['russell', 'E-mini Russell 2000', 'tff'], ['ust10', '10-year T-note', 'tff'], ['ust2', '2-year T-note', 'tff'], ['dxy', 'US dollar index', 'tff'], ['eur', 'Euro', 'tff'], ['jpy', 'Japanese yen', 'tff'], ['gbp', 'British pound', 'tff'], ['btc', 'Bitcoin (CME)', 'tff'], ['vix', 'VIX futures', 'tff']];
export function sampleCot(now = Date.now()) {
  const markets = COTS.map(([key, name, type]) => {
    const R = rng(hash(key)), rows = []; let x = R.n() * 0.2;
    for (let t = T('2016-01-05'); t < now - 3 * DAY; t += 7 * DAY) {
      x = x * 0.97 + R.n() * 0.04;
      const oi = Math.round(300000 * (1 + 0.1 * R.n() * 0.3)), net = x * oi;
      rows.push(type === 'dis'
        ? [ymd(t), Math.round(Math.max(5000, 60000 + net / 2)), Math.round(Math.max(5000, 60000 - net / 2)), oi]
        : [ymd(t), Math.round(Math.max(5000, 50000 + net / 2)), Math.round(Math.max(5000, 50000 - net / 2)), Math.round(80000 - net / 3), Math.round(60000 + net / 4), 40000, 45000, oi]);
    }
    return { key, name, type, fields: type === 'dis' ? ['m_money_positions_long_all', 'm_money_positions_short_all', 'open_interest_all'] : ['lev_money_positions_long', 'lev_money_positions_short', 'asset_mgr_positions_long', 'asset_mgr_positions_short', 'dealer_positions_long_all', 'dealer_positions_short_all', 'open_interest_all'], rows };
  });
  return { markets, missing: [], cachedAt: now, demo: true };
}

// ── breadth ──
export function sampleBreadth(basket = 'us', now = Date.now()) {
  const list = (basket === 'in' ? IN_STOCKS : US_STOCKS).map((x) => x[0]);
  const R = rng(hash(basket)), n = list.length, out = [];
  let ad = 0, p50 = 60, p200 = 65, e19 = 0, e39 = 0, sum = 0;
  const pickN = (k) => { const pool = [...list], o = []; for (let j = 0; j < k && pool.length; j++) o.push(pool.splice(Math.floor(R.u() * pool.length), 1)[0]); return o; };
  for (let i = 260; i > 0; i--) {
    const t = now - i * 1.4 * DAY; if ([0, 6].includes(new Date(t).getUTCDay())) continue;
    const mood = Math.sin(i / 25) * 0.25 + R.n() * 0.25, adv = Math.round(n * (0.5 + mood * 0.6)), dec = n - adv;
    ad += adv - dec; p50 = Math.max(5, Math.min(95, p50 + mood * 6 - (p50 - 55) * 0.04)); p200 = Math.max(10, Math.min(92, p200 + mood * 1.5 - (p200 - 60) * 0.01));
    const rana = ((adv - dec) / n) * 1000; e19 = e19 + (rana - e19) * 0.1; e39 = e39 + (rana - e39) * 0.05; sum += e19 - e39;
    const nh = Math.max(0, Math.round((mood * 12 + 4 + R.n() * 2) * n / 100)), nl = Math.max(0, Math.round((-mood * 10 + 2 + R.n() * 2) * n / 100));
    const hiS = pickN(nh), loS = pickN(nl).filter((x) => !hiS.includes(x));
    out.push({ d: ymd(t), n, adv, dec, net: adv - dec, adLine: ad, pct50: p50, pct200: p200, nh: hiS.length, nl: loS.length, hiS, loS, mco: e19 - e39, mcs: sum });
  }
  const lastDay = out.at(-1);
  const qmap = new Map(sampleQuotes(now).map((q) => [q.s, q]));
  const latest = list.map((s) => { const q = qmap.get(s) || { p: null, chp: null }; const offHi = -Math.abs(R.n() * 12), offLo = Math.abs(R.n() * 25) + 2; return { s, d: lastDay.d, c: q.p, chp: q.chp, a50: R.u() < p50 / 100, a200: R.u() < p200 / 100, offHi: lastDay.hiS.includes(s) ? 0 : offHi, offLo: lastDay.loS.includes(s) ? 0 : offLo, nh: lastDay.hiS.includes(s), nl: lastDay.loS.includes(s) }; });
  return { basket, used: n, total: n, history: out, latest, failed: [], cachedAt: now, demo: true };
}

// ── one instrument ──
export function sampleEquity(symbol, now = Date.now()) {
  const sym = String(symbol || '').toUpperCase();
  const R = rng(hash(sym)), b = levelFor(sym), bars = [];
  const closes = sampleCloses(sym, 10, now);
  closes.forEach(([d, c], i) => {
    const o = i ? closes[i - 1][1] * (1 + R.n() * b.v * 0.25) : c, sw = Math.abs(c - o) + c * b.v * 0.5 * Math.abs(R.n());
    bars.push([d, +o.toFixed(4), +(Math.max(o, c) + sw * 0.5).toFixed(4), +(Math.min(o, c) - sw * 0.5).toFixed(4), c, Math.round(2e6 * (0.6 + R.u()) * (1 + Math.abs(c / o - 1) * 30))]);
  });
  const us = !/[.=^]/.test(sym);
  let fundamentals = null;
  if (us) {
    const quarters = [], balance = [];
    let rev = 9000 + (hash(sym) % 9000);
    for (let k = 15; k >= 0; k--) {
      const end = new Date(Date.UTC(2026, 8 - 3 * k + 1, 0)).toISOString().slice(0, 10);
      rev *= 1 + 0.025 + R.n() * 0.015;
      const gross = rev * (0.42 + R.n() * 0.01), op = rev * (0.22 + R.n() * 0.01), ni = op * 0.82, ocf = ni * (1.15 + R.n() * 0.05), capex = rev * 0.06;
      quarters.push({ end, revenue: rev * 1e6, grossProfit: gross * 1e6, opIncome: op * 1e6, netIncome: ni * 1e6, preTax: op * 1e6, tax: op * 0.18 * 1e6, ocf: ocf * 1e6, capex: capex * 1e6, da: rev * 0.04 * 1e6, interest: rev * 0.01 * 1e6, buybacks: ni * 0.5 * 1e6, dividends: ni * 0.2 * 1e6, sbc: rev * 0.03 * 1e6, epsDiluted: ni / 1500 });
      balance.push({ end, assets: rev * 8 * 1e6, liabilities: rev * 4.5 * 1e6, equity: rev * 3.5 * 1e6, currentAssets: rev * 2.2 * 1e6, currentLiabilities: rev * 1.6 * 1e6, cash: rev * 1.1 * 1e6, shortInvest: rev * 0.4 * 1e6, ltDebt: rev * 1.8 * 1e6, stDebt: rev * 0.2 * 1e6, receivables: rev * 0.5 * 1e6, inventory: rev * 0.3 * 1e6, payables: rev * 0.4 * 1e6, goodwill: rev * 0.6 * 1e6 });
    }
    const mcapTarget = quarters.slice(-4).reduce((s, q) => s + q.netIncome, 0) * 26;
    fundamentals = { name: `Sample Company (${sym})`, title: `Sample Company (${sym})`, cik: 1, quarters, balance, shares: Math.round(mcapTarget / closes.at(-1)[1]), sharesDate: ymd(now - 30 * DAY), sic: 'Services-Prepackaged Software', fiscalYearEnd: '1231', insider90: 7, source: 'Sample data',
      filings: [['10-Q', 25, 'Quarterly report'], ['8-K', 32, 'Results of operations'], ['8-K', 60, 'Other events'], ['DEF 14A', 210, 'Proxy statement'], ['10-K', 300, 'Annual report'], ['10-Q', 120, 'Quarterly report']].map(([form, ago, desc]) => ({ form, date: ymd(now - ago * DAY), report: null, url: 'https://www.sec.gov/edgar/search/', desc })) };
  }
  return { symbol: sym, meta: { symbol: sym, name: us ? `Sample Company (${sym})` : b.n === sym ? `Sample ${sym}` : b.n, currency: /\.NS$|\^NSE|\^BSE/.test(sym) ? 'INR' : 'USD', exchange: us ? 'NMS' : 'NSI', type: /^\^/.test(sym) ? 'INDEX' : 'EQUITY', price: closes.at(-1)[1], time: now }, bars, fundamentals, fundError: null, usListed: us, cachedAt: now, demo: true };
}

// ── calendar ──
export function sampleCalendar(now = Date.now()) {
  const m = sampleMacro(now);
  const extra = [['EUR', 'German Flash Manufacturing PMI', 'medium', 1, 9.5], ['GBP', 'CPI y/y', 'high', 2, 7], ['JPY', 'BOJ Policy Rate', 'high', 3, 3], ['CNY', 'Manufacturing PMI', 'medium', 4, 1.5], ['EUR', 'ECB Press Conference', 'high', 9, 13.75], ['AUD', 'Cash Rate', 'high', 8, 3.5]]
    .map(([currency, title, impact, d, h]) => { let t = Math.floor(now / DAY) * DAY; while (new Date(t).getUTCDay() !== 0) t -= DAY; const at = t + d * DAY + h * 3600e3; return { id: `${currency}-${title}`, title, currency, date: new Date(at).toISOString(), impact, forecast: '', previous: '', actual: '' }; });
  const official = m.events.filter((e) => e.at > now - 7 * DAY).slice(0, 30);
  const auctions = [['Bill', '13-Week', 4, 3.62, 2.9], ['Note', '2-Year', 6, 3.48, 2.62], ['Note', '5-Year', 6, 3.71, 2.41], ['Note', '7-Year', 5, 3.92, 2.55], ['Bond', '20-Year', 9, 4.66, 2.38], ['Note', '10-Year', 13, 4.18, 2.49]]
    .map(([type, term, ago, highYield, bidToCover]) => ({ type, term, date: ymd(now - ago * DAY), issue: ymd(now - (ago - 3) * DAY), highYield, bidToCover, amount: 42e9, indirect: 28e9, total: 42e9, tips: false }));
  return { events: [...m.calendar, ...extra].sort((a, b) => a.date.localeCompare(b.date)), official, auctions, upcomingAuctions: auctions.slice(0, 3).map((a, i) => ({ ...a, date: ymd(now + (i + 1) * 2 * DAY), highYield: null, bidToCover: null })), errors: {}, cachedAt: now, demo: true };
}

// ── bars at any interval (15m, 1h, daily, weekly), ending at the sample price ──
export function sampleBars(symbol, interval = '1d', now = Date.now()) {
  const sym = String(symbol || '').toUpperCase(), b = levelFor(sym);
  if (interval === '4h') { // same rule as the server: blocks of four hourly bars per day
    const h = sampleBars(sym, '1h', now).bars, out = []; let day = null, k = 0, cur = null;
    for (const x of h) { const d = Math.floor(x[0] / 864e5); if (d !== day) { day = d; k = 0; } if (k % 4 === 0) { cur = [...x]; out.push(cur); } else { cur[2] = Math.max(cur[2], x[2]); cur[3] = Math.min(cur[3], x[3]); cur[4] = x[4]; cur[5] += x[5]; } k++; }
    return { symbol: sym, interval, bars: out, meta: { symbol: sym }, demo: true };
  }
  if (interval === '1d') return { symbol: sym, interval, bars: sampleEquity(sym, now).bars.slice(-1260), meta: { symbol: sym }, demo: true };
  if (interval === '1wk') {
    const daily = sampleCloses(sym, 20, now), out = [];
    for (let i = 0; i < daily.length; i += 5) { const w = daily.slice(i, i + 5).map((x) => x[1]), o = i ? daily[i - 1][1] : w[0]; out.push([daily[i][0], o, Math.max(o, ...w) * 1.004, Math.min(o, ...w) * 0.996, w.at(-1), Math.round(1e7 * (0.6 + (hash(sym + i) % 100) / 100))]); }
    return { symbol: sym, interval, bars: out, meta: { symbol: sym }, demo: true };
  }
  const roundClock = /=X$|=F$|-USD$/.test(sym), step = { '5m': 5, '15m': 15 }[interval] * 60e3 || 3600e3, n = interval === '5m' ? (roundClock ? 288 * 2 : 78 * 2) : interval === '15m' ? (roundClock ? 96 * 5 : 26 * 5) : (roundClock ? 23 * 130 : 7 * 126), R = rng(hash(sym + interval)), vol = b.v * ({ '5m': 0.1, '15m': 0.18 }[interval] || 0.36);
  const times = []; let t = Math.floor(now / step) * step;
  const allDay = /=X$|=F$/.test(sym), crypto = /-USD$/.test(sym); // currencies and futures: Sunday 22:00 to Friday 22:00 UTC; crypto every day
  const fxOpen = (d) => { const w = d.getUTCDay(), h = d.getUTCHours(); return !(w === 6 || (w === 0 && h < 22) || (w === 5 && h >= 22)); };
  while (times.length < n) { const d = new Date(t), h = d.getUTCHours(); if (crypto || (allDay ? fxOpen(d) : ![0, 6].includes(d.getUTCDay()) && h >= 13 && h < 20)) times.unshift(t); t -= step; }
  const rets = times.map(() => R.n() * vol); let cum = 0; const lv = rets.map((x) => (cum += x));
  const out = times.map((tt, i) => { const c = b.p * Math.exp(lv[i] - cum), o = i ? b.p * Math.exp(lv[i - 1] - cum) : c / (1 + rets[0]), sw = Math.abs(c - o) + c * vol * 0.6 * Math.abs(R.n()); return [tt, +o.toFixed(4), +(Math.max(o, c) + sw * 0.4).toFixed(4), +(Math.min(o, c) - sw * 0.4).toFixed(4), +c.toFixed(4), Math.round(2e5 * (0.5 + R.u()) * (1 + (i % (interval === '15m' ? 26 : 7) === 0 ? 2 : 0)))]; });
  return { symbol: sym, interval, bars: out, meta: { symbol: sym }, demo: true };
}
export function sampleUniverse() {
  return { world: WORLD.map(([s, n, g]) => [s, n, g]), us: US_STOCKS, in: IN_STOCKS };
}

// ── currency strength (same method as the server) and symbol search, for the preview ──
const nyOff = (t) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value])); return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(t / 60e3) * 60e3; };
const fxDayOf = (t) => { const off = nyOff(t); return Math.floor((t + off - 17 * 3600e3) / 864e5) * 864e5 + 17 * 3600e3 - off; };
/** Same shape as currency-strength.com's chart1d.json: today's values every 5 minutes from the 17:00 New York close */
export function sampleStrengthFeed(now = Date.now()) {
  let d = fxDayOf(now);
  const wd = new Date(d + 864e5).getUTCDay(); // weekend: show Friday's day
  if (wd === 6 || wd === 0) d = fxDayOf(d - (wd === 6 ? 1 : 2) * 864e5);
  const end = Math.min(now, d + 864e5), step = 5 * 60e3, R = rng(hash('csm') + Math.floor(d / 864e5));
  const C = ['USD', 'EUR', 'JPY', 'GBP', 'AUD', 'CHF', 'CAD', 'NZD'], drift = C.map(() => R.n() * 0.12), lvl = C.map(() => 0), rows = C.map(() => []);
  for (let t = d; t <= end; t += step) {
    if (t > d) C.forEach((_, k) => { lvl[k] += drift[k] + R.n() * 1.2; });
    const mean = lvl.reduce((a2, v) => a2 + v, 0) / C.length; // relative strength: the eight always sum to 0
    C.forEach((_, k) => rows[k].push([t, t === d ? 0 : +(lvl[k] - mean).toFixed(2)]));
  }
  return C.map((key, k) => ({ key, values: rows[k] }));
}
const tradeDate = (start) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(start + 7 * 3600e3));
/** Last minute of a trade date's FX day (YYYY-MM-DD) */
export const sampleDayEnd = (day) => { const [y, m, d] = day.split('-').map(Number); return fxDayOf(Date.UTC(y, m - 1, d, 12)) + 864e5 - 60e3; };
/** The days the preview pretends are saved: the last 8 weekdays before today */
export function sampleStrengthDays(now = Date.now()) {
  const out = []; let d = fxDayOf(now);
  while (out.length < 8) { d = fxDayOf(d - 3600e3); const day = tradeDate(d), wd = new Date(`${day}T12:00:00Z`).getUTCDay(); if (wd !== 0 && wd !== 6) out.push({ day, start: d, points: 288 }); }
  return { days: out };
}
/** The preview's copy of the server's parseStrengthFeed: values pass through unchanged */
export function sampleFxStrength(now = Date.now()) {
  const rows = sampleStrengthFeed(now), by = Object.fromEntries(rows.map((r) => [r.key, new Map(r.values)]));
  const have = rows.map((r) => r.key), t = [...new Set(rows.flatMap((r) => r.values.map((v) => v[0])))].sort((a2, b2) => a2 - b2);
  const series = Object.fromEntries(have.map((c) => { let v = null; return [c, t.map((x) => (v = by[c].has(x) ? by[c].get(x) + 0 : v))]; }));
  const n = t.length - 1, h = Math.max(0, t.findIndex((x) => x >= t[n] - 3600e3)), at = (c, i) => series[c][i] ?? 0;
  return { window: '1d', interval: '5m', day: tradeDate(t[0]), t, series, breaks: [0], days: [t[0]], unit: '', source: 'currency-strength.com (sample)',
    last: Object.fromEntries(have.map((c) => [c, at(c, n)])), mom1h: Object.fromEntries(have.map((c) => [c, +(at(c, n) - at(c, h)).toFixed(2)])) };
}
export function sampleSearch(q) {
  const t = String(q || '').trim().toLowerCase(); if (!t) return { results: [] };
  const all = [...BASE.entries()].map(([s, b]) => ({ s, n: b.n, ex: b.g || '', type: b.sec ? 'Stock' : /=X$/.test(s) ? 'Currency' : /=F$/.test(s) ? 'Futures' : /-USD$/.test(s) ? 'Crypto' : /^\^/.test(s) ? 'Index' : 'ETF' }));
  return { results: all.filter((x) => x.s.toLowerCase().includes(t) || x.n.toLowerCase().includes(t)).sort((a, b) => (a.s.toLowerCase().startsWith(t) ? -1 : 0) - (b.s.toLowerCase().startsWith(t) ? -1 : 0)).slice(0, 12) };
}
