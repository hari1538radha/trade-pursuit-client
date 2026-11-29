// Where each market lives on the globe.
// iso = ISO 3166 numeric country code (as used by world-atlas), [lat, lng] = the exchange city.
// size = rough share of world stock-market value (%) for heat-map tiles; approximate.
export const MARKETS = [
  { s: '^GSPC', iso: 840, c: 'United States', city: 'New York', lat: 40.71, lng: -74.01, reg: 'Americas', size: 60, ccy: null, stocks: 'us' },
  { s: '^GSPTSE', iso: 124, c: 'Canada', city: 'Toronto', lat: 43.65, lng: -79.38, reg: 'Americas', size: 2.8, ccy: ['USDCAD=X', -1, 'CAD'] },
  { s: '^BVSP', iso: 76, c: 'Brazil', city: 'São Paulo', lat: -23.55, lng: -46.63, reg: 'Americas', size: 0.6, ccy: ['USDBRL=X', -1, 'BRL'] },
  { s: '^MXX', iso: 484, c: 'Mexico', city: 'Mexico City', lat: 19.43, lng: -99.13, reg: 'Americas', size: 0.4, ccy: ['USDMXN=X', -1, 'MXN'] },
  { s: '^MERV', iso: 32, c: 'Argentina', city: 'Buenos Aires', lat: -34.6, lng: -58.38, reg: 'Americas', size: 0.1, ccy: null },
  { s: '^FTSE', iso: 826, c: 'United Kingdom', city: 'London', lat: 51.51, lng: -0.13, reg: 'Europe', size: 3.3, ccy: ['GBPUSD=X', 1, 'GBP'] },
  { s: '^GDAXI', iso: 276, c: 'Germany', city: 'Frankfurt', lat: 50.11, lng: 8.68, reg: 'Europe', size: 2.1, ccy: ['EURUSD=X', 1, 'EUR'] },
  { s: '^FCHI', iso: 250, c: 'France', city: 'Paris', lat: 48.86, lng: 2.35, reg: 'Europe', size: 2.6, ccy: ['EURUSD=X', 1, 'EUR'] },
  { s: 'FTSEMIB.MI', iso: 380, c: 'Italy', city: 'Milan', lat: 45.46, lng: 9.19, reg: 'Europe', size: 0.8, ccy: ['EURUSD=X', 1, 'EUR'] },
  { s: '^IBEX', iso: 724, c: 'Spain', city: 'Madrid', lat: 40.42, lng: -3.7, reg: 'Europe', size: 0.7, ccy: ['EURUSD=X', 1, 'EUR'] },
  { s: '^AEX', iso: 528, c: 'Netherlands', city: 'Amsterdam', lat: 52.37, lng: 4.9, reg: 'Europe', size: 1.1, ccy: ['EURUSD=X', 1, 'EUR'] },
  { s: '^SSMI', iso: 756, c: 'Switzerland', city: 'Zurich', lat: 47.38, lng: 8.54, reg: 'Europe', size: 1.9, ccy: ['USDCHF=X', -1, 'CHF'] },
  { s: '^OMX', iso: 752, c: 'Sweden', city: 'Stockholm', lat: 59.33, lng: 18.07, reg: 'Europe', size: 0.9, ccy: null },
  { s: '^BFX', iso: 56, c: 'Belgium', city: 'Brussels', lat: 50.85, lng: 4.35, reg: 'Europe', size: 0.25, ccy: ['EURUSD=X', 1, 'EUR'] },
  { s: '^ATX', iso: 40, c: 'Austria', city: 'Vienna', lat: 48.21, lng: 16.37, reg: 'Europe', size: 0.1, ccy: ['EURUSD=X', 1, 'EUR'] },
  { s: '^NSEI', iso: 356, c: 'India', city: 'Mumbai', lat: 19.08, lng: 72.88, reg: 'Asia-Pacific', size: 3.8, ccy: ['USDINR=X', -1, 'INR'], stocks: 'in' },
  { s: '^N225', iso: 392, c: 'Japan', city: 'Tokyo', lat: 35.68, lng: 139.69, reg: 'Asia-Pacific', size: 5.5, ccy: ['USDJPY=X', -1, 'JPY'] },
  { s: '000001.SS', iso: 156, c: 'China', city: 'Shanghai', lat: 31.23, lng: 121.47, reg: 'Asia-Pacific', size: 5.5, ccy: ['USDCNY=X', -1, 'CNY'] },
  { s: '^HSI', iso: 344, c: 'Hong Kong', city: 'Hong Kong', lat: 22.32, lng: 114.17, reg: 'Asia-Pacific', size: 2.5, ccy: null },
  { s: '^KS11', iso: 410, c: 'South Korea', city: 'Seoul', lat: 37.57, lng: 126.98, reg: 'Asia-Pacific', size: 1.3, ccy: ['USDKRW=X', -1, 'KRW'] },
  { s: '^TWII', iso: 158, c: 'Taiwan', city: 'Taipei', lat: 25.03, lng: 121.57, reg: 'Asia-Pacific', size: 2.2, ccy: null },
  { s: '^AXJO', iso: 36, c: 'Australia', city: 'Sydney', lat: -33.87, lng: 151.21, reg: 'Asia-Pacific', size: 1.7, ccy: ['AUDUSD=X', 1, 'AUD'] },
  { s: '^NZ50', iso: 554, c: 'New Zealand', city: 'Wellington', lat: -41.29, lng: 174.78, reg: 'Asia-Pacific', size: 0.1, ccy: null },
  { s: '^STI', iso: 702, c: 'Singapore', city: 'Singapore', lat: 1.35, lng: 103.82, reg: 'Asia-Pacific', size: 0.35, ccy: ['USDSGD=X', -1, 'SGD'] },
  { s: '^JKSE', iso: 360, c: 'Indonesia', city: 'Jakarta', lat: -6.21, lng: 106.85, reg: 'Asia-Pacific', size: 0.35, ccy: null },
  { s: '^KLSE', iso: 458, c: 'Malaysia', city: 'Kuala Lumpur', lat: 3.14, lng: 101.69, reg: 'Asia-Pacific', size: 0.25, ccy: null },
  { s: '^SET.BK', iso: 764, c: 'Thailand', city: 'Bangkok', lat: 13.76, lng: 100.5, reg: 'Asia-Pacific', size: 0.3, ccy: null },
  { s: 'PSEI.PS', iso: 608, c: 'Philippines', city: 'Manila', lat: 14.6, lng: 120.98, reg: 'Asia-Pacific', size: 0.12, ccy: null },
  { s: '^TA125.TA', iso: 376, c: 'Israel', city: 'Tel Aviv', lat: 32.09, lng: 34.78, reg: 'Middle East & Africa', size: 0.25, ccy: null },
  { s: '^TASI.SR', iso: 682, c: 'Saudi Arabia', city: 'Riyadh', lat: 24.71, lng: 46.68, reg: 'Middle East & Africa', size: 1.0, ccy: null },
  { s: 'XU100.IS', iso: 792, c: 'Turkey', city: 'Istanbul', lat: 41.01, lng: 28.98, reg: 'Middle East & Africa', size: 0.15, ccy: null },
  { s: '^CASE30', iso: 818, c: 'Egypt', city: 'Cairo', lat: 30.04, lng: 31.24, reg: 'Middle East & Africa', size: 0.05, ccy: null },
  { s: '^J203.JO', iso: 710, c: 'South Africa', city: 'Johannesburg', lat: -26.2, lng: 28.05, reg: 'Middle East & Africa', size: 0.35, ccy: ['USDZAR=X', -1, 'ZAR'] },
];
export const BY_ISO = new Map(MARKETS.map((m) => [m.iso, m]));
// countries that share the euro: coloured by the euro on the currency layer
export const EURO = new Set([40, 56, 196, 233, 246, 250, 276, 300, 372, 380, 428, 440, 442, 470, 528, 620, 703, 705, 724, 191]);

/** Other markets per country (shown in the side panel) */
export const COUNTRY_EXTRA = {
  840: ['^NDX', '^DJI', '^RUT', 'ES=F', 'NQ=F', '^VIX', '^TNX', 'DX-Y.NYB'], 356: ['^BSESN', '^NSEBANK', '^CNXIT', '^NSEMDCP50', '^INDIAVIX', 'USDINR=X'],
  156: ['399001.SS', 'USDCNY=X'], 392: ['USDJPY=X'], 826: ['GBPUSD=X'], 276: ['^STOXX50E', 'EURUSD=X'], 344: [], 76: ['USDBRL=X'],
};

/** Commodity hubs: where each benchmark is priced or produced */
export const HUBS = [
  { s: 'GC=F', n: 'Gold', lat: 46.5, lng: -40, note: 'COMEX / London' },
  { s: 'SI=F', n: 'Silver', lat: -12.05, lng: -77.04, note: 'Peru / Mexico' },
  { s: 'CL=F', n: 'WTI crude', lat: 35.98, lng: -96.77, note: 'Cushing, Oklahoma' },
  { s: 'BZ=F', n: 'Brent crude', lat: 58.5, lng: 1.5, note: 'North Sea' },
  { s: 'NG=F', n: 'Natural gas', lat: 29.9, lng: -92.0, note: 'Henry Hub, Louisiana' },
  { s: 'HG=F', n: 'Copper', lat: -24.0, lng: -69.0, note: 'Chile' },
  { s: 'ZW=F', n: 'Wheat', lat: 38.5, lng: -98.0, note: 'Kansas' },
  { s: 'ZC=F', n: 'Corn', lat: 42.0, lng: -93.5, note: 'Iowa' },
  { s: 'ZS=F', n: 'Soybeans', lat: 40.0, lng: -89.0, note: 'Illinois' },
  { s: 'PL=F', n: 'Platinum', lat: -25.7, lng: 27.5, note: 'South Africa' },
];
export const USA = { lat: 40.71, lng: -74.01 };
