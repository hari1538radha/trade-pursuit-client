import { useEffect, useState } from 'react';
import { X, Plus, Maximize2 } from 'lucide-react';
import { useTerminal } from '../live.jsx';
import { Info, Chg, AnimNum, cx } from '../ui.jsx';
import { SymbolChart } from '../charts.jsx';

const KEY = 'tp.term.wall';
const DEFAULT = ['^GSPC', '^NDX', '^NSEI', 'GC=F', 'DX-Y.NYB', '^TNX', 'CL=F', 'USDINR=X', 'BTC-USD'];
const PRESETS = {
  'Gold & Nasdaq': ['GC=F', 'NQ=F', 'DX-Y.NYB', '^TNX', 'SI=F', '^VXN'],
  'India': ['^NSEI', '^NSEBANK', '^CNXIT', 'USDINR=X', '^INDIAVIX', 'RELIANCE.NS', 'HDFCBANK.NS', 'INFY.NS', 'TCS.NS'],
  'US mega caps': ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'AVGO', 'TSLA', 'JPM'],
  'World': ['^GSPC', '^GDAXI', '^FTSE', '^N225', '^HSI', '000001.SS', '^NSEI', '^AXJO', '^BVSP'],
  'Macro': ['DX-Y.NYB', '^TNX', 'GC=F', 'CL=F', 'HG=F', '^VIX', 'EURUSD=X', 'USDJPY=X', 'BTC-USD'],
};

function Tile({ s, onRemove, iv }) {
  const { quotes, openChart, go } = useTerminal();
  const q = quotes.get(s);
  return (
    <div className="t-panel" style={{ padding: 8 }}>
      <div className="t-row" style={{ justifyContent: 'space-between', marginBottom: 2 }}>
        <div style={{ minWidth: 0 }}><b style={{ cursor: 'pointer' }} onClick={() => openChart(s, q?.n)}>{q?.n || s}</b> <span className="t-dim mono" style={{ fontSize: 10.5 }}>{s}</span></div>
        <span className="t-row" style={{ gap: 6 }}>{q && <><span className="mono" style={{ fontWeight: 700 }}><AnimNum v={q.p} /></span><Chg v={q.chp} /></>}
          <button className="t-icon" title="Full analysis" onClick={() => go('EQ', s)}><Maximize2 size={13} /></button>
          <button className="t-icon" title="Remove" onClick={onRemove}><X size={14} /></button></span>
      </div>
      <SymbolChart key={iv} symbol={s} height={210} compact defaultInterval={iv} />
    </div>
  );
}

export default function ChartWall() {
  const [list, setList] = useState(() => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return Array.isArray(v) && v.length ? v : DEFAULT; } catch { return DEFAULT; } });
  const [n, setN] = useState(() => (list.length > 6 ? 9 : list.length > 4 ? 6 : 4));
  const [iv, setIv] = useState('1d');
  const [add, setAdd] = useState('');
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* ignore */ } }, [list]);
  const shown = list.slice(0, n);
  const submit = (e) => { e.preventDefault(); const s = add.trim().toUpperCase(); if (/^[A-Z0-9^.\-=&_]{1,25}$/.test(s) && !list.includes(s)) setList([s, ...list].slice(0, 9)); setAdd(''); };
  return (
    <>
      <div className="t-title"><h1>CHART · Chart wall</h1><p>Several live charts side by side. Pick a layout and a timeframe; each tile keeps its own interval and range controls. Your wall is remembered in this browser.</p><Info k="candles" /></div>
      <div className="t-row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <div className="t-row">
          <div className="t-seg">{[4, 6, 9].map((x) => <button key={x} className={cx(n === x && 'on')} onClick={() => setN(x)}>{x} CHARTS</button>)}</div>
          <div className="t-seg">{[['15m', '15 MIN'], ['1h', 'HOURLY'], ['1d', 'DAILY'], ['1wk', 'WEEKLY']].map(([k, l]) => <button key={k} className={cx(iv === k && 'on')} onClick={() => setIv(k)}>{l}</button>)}</div>
        </div>
        <div className="t-row">
          <div className="t-seg">{Object.keys(PRESETS).map((k) => <button key={k} onClick={() => { setList(PRESETS[k]); setN(PRESETS[k].length > 6 ? 9 : 6); }}>{k.toUpperCase()}</button>)}</div>
          <form onSubmit={submit} className="t-row" style={{ gap: 4 }}><input className="t-in" value={add} onChange={(e) => setAdd(e.target.value)} placeholder="Add symbol" style={{ width: 120 }} /><button className="t-btn sm" type="submit"><Plus size={12} /> Add</button></form>
        </div>
      </div>
      <div className={cx('t-wall', `n${n}`)}>{shown.map((s) => <Tile key={s} s={s} iv={iv} onRemove={() => setList(list.filter((x) => x !== s))} />)}</div>
      {shown.length < n && <div className="t-note">Add symbols to fill the wall: any Yahoo symbol, e.g. AAPL, RELIANCE.NS, ^NSEI, GC=F, EURUSD=X.</div>}
    </>
  );
}
