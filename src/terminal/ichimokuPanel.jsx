import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Pill, fmt, cx } from './ui.jsx';
import { ICHIMOKU_GUIDE } from '../lib/ichimoku.js';

const tone = (v) => (v > 0 ? 'up' : v < 0 ? 'dn' : 'amb');

/** Today's Ichimoku reading: the four checks, the lines and the last Tenkan/Kijun cross */
export function IchimokuReading({ r, tfLabel }) {
  if (!r) return <div className="t-dim">Needs at least 80 bars on this timeframe.</div>;
  return (
    <>
      <div className="t-row" style={{ gap: 8, marginBottom: 8 }}>
        <Pill tone={tone(r.score)}>{r.bias}</Pill>
        <span className="t-mut" style={{ fontSize: 11.5 }}>{r.score > 0 ? '+' : ''}{r.score} of 4 checks · {tfLabel}</span>
      </div>
      <div className="t-ichi-checks">
        {r.checks.map(([k, v, text]) => <div key={k} className={cx('chk', tone(v))}><i>{v > 0 ? '▲' : v < 0 ? '▼' : '●'}</i><div><b>{k}</b><span>{text}</span></div></div>)}
      </div>
      <div className="t-kv" style={{ marginTop: 8 }}>
        <span>Tenkan / Kijun</span><b><span style={{ color: 'var(--ichi-t)' }}>{fmt(r.tenkan)}</span> / <span style={{ color: 'var(--ichi-k)' }}>{fmt(r.kijun)}</span></b>
        <span>Cloud now (top / bottom)</span><b>{fmt(r.top)} / {fmt(r.bot)}</b>
        <span>Cloud thickness</span><b>{r.thickness.toFixed(2)}% <span className="t-dim">{r.thickness > 3 ? 'thick: strong zone' : r.thickness < 0.8 ? 'thin: easy to break' : ''}</span></b>
        <span>Last Tenkan/Kijun cross</span><b className={r.cross?.dir === 'bullish' ? 'up' : r.cross?.dir === 'bearish' ? 'dn' : ''}>{r.cross ? `${r.cross.dir}, ${r.cross.barsAgo} bars ago, ${r.cross.where}` : 'none in 60 bars'}</b>
      </div>
    </>
  );
}

/** What Ichimoku is and how to read it (collapsible) */
export function IchimokuGuide({ open: start = false }) {
  const [open, setOpen] = useState(start);
  const G = ICHIMOKU_GUIDE;
  return (
    <div className="t-guide">
      <button className="t-guide-h" onClick={() => setOpen((v) => !v)}>{open ? <ChevronDown size={14} /> : <ChevronRight size={14} />} How Ichimoku works</button>
      {open && <div className="t-guide-b">
        <p>{G.what}</p>
        <div className="t-ichi-lines">{G.lines.map(([n, f, use, col]) => <div key={n}><b><i style={{ background: col }} />{n}</b><em>{f}</em><span>{use}</span></div>)}</div>
        <ul>{G.how.map((x) => <li key={x}>{x}</li>)}</ul>
      </div>}
    </div>
  );
}
