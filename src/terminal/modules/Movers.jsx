import { useMemo, useState } from 'react';
import { useTerminal } from '../live.jsx';
import { Panel, Info, Chg, Spark, Pill, cx, fmt, fmtBig, heat, heatText } from '../ui.jsx';

const IDX = new Set(['US', 'India', 'Europe', 'Asia', 'Americas', 'MEA']);
const CATS = [
  ['all', 'ALL', () => true],
  ['idx', 'INDICES', (q) => IDX.has(q.g) && !/VIX|=F$/.test(q.s)],
  ['us', 'US STOCKS', (q) => q.g === 'US stocks'],
  ['in', 'INDIA STOCKS', (q) => q.g === 'India stocks'],
  ['sect', 'SECTORS & ETFs', (q) => ['US sectors', 'India sectors', 'Style'].includes(q.g)],
  ['cmd', 'COMMODITIES', (q) => q.g === 'Commodities'],
  ['fx', 'CURRENCIES', (q) => q.g === 'FX'],
  ['vol', 'RATES, VOL & CRYPTO', (q) => ['Rates', 'Volatility', 'Crypto'].includes(q.g)],
];

function MoverList({ rows, max, onPick, showVol }) {
  return rows.map((q, i) => (
    <div key={q.s} className={cx('t-mover', Date.now() - (q.changedAt || 0) < 1300 && (q.dir > 0 ? 'flash-up' : 'flash-dn'))} onClick={() => onPick(q)} style={{ animation: `tin .35s ${i * 0.025}s both` }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><b>{q.n}</b> <span className="t-dim mono" style={{ fontSize: 10.5 }}>{q.s}</span></div>
        <div className="bar" style={{ width: `${Math.min(100, (Math.abs(q.chp) / max) * 100)}%`, background: q.chp >= 0 ? 'var(--t-up)' : 'var(--t-dn)', transition: 'width .6s' }} />
      </div>
      <span className="mono px" key={q.changedAt}>{showVol ? fmtBig(q.vol) : fmt(q.p)}</span>
      <Chg v={q.chp} />
    </div>
  ));
}

export default function Movers() {
  const { quotes, version, openChart } = useTerminal();
  const [cat, setCat] = useState('all');
  const [n, setN] = useState(12);
  const f = CATS.find((c) => c[0] === cat)[2];
  const rows = useMemo(() => [...quotes.values()].filter((q) => q.chp != null && Number.isFinite(q.chp) && f(q)), [version, cat]); // eslint-disable-line
  const sorted = [...rows].sort((a, b) => b.chp - a.chp);
  const gain = sorted.slice(0, n), lose = sorted.slice(-n).reverse();
  const active = rows.filter((q) => q.vol).sort((a, b) => b.vol * b.p - a.vol * a.p).slice(0, n);
  const big = [...rows].sort((a, b) => Math.abs(b.chp) - Math.abs(a.chp)).slice(0, n);
  const max = Math.max(1, ...rows.map((q) => Math.abs(q.chp)));
  const up = rows.filter((q) => q.chp > 0).length, dn = rows.filter((q) => q.chp < 0).length;
  const pick = (q) => openChart(q.s, q.n);
  // distribution of moves: how many in each 0.5% bucket
  const buckets = useMemo(() => { const b = Array.from({ length: 13 }, (_, i) => ({ lo: -3 + i * 0.5, n: 0 })); rows.forEach((q) => { const i = Math.max(0, Math.min(12, Math.floor((q.chp + 3) / 0.5))); b[i].n++; }); return b; }, [rows]);
  const bmax = Math.max(1, ...buckets.map((b) => b.n));
  return (
    <>
      <div className="t-title"><h1>MOVE · Top movers</h1><p>The biggest moves right now across every market the Terminal tracks, re-ranked as prices arrive. Click any row for its chart.</p><Info k="heat" /></div>
      <div className="t-row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <div className="t-seg">{CATS.map(([k, l]) => <button key={k} className={cx(cat === k && 'on')} onClick={() => setCat(k)}>{l}</button>)}</div>
        <div className="t-seg">{[8, 12, 20].map((x) => <button key={x} className={cx(n === x && 'on')} onClick={() => setN(x)}>TOP {x}</button>)}</div>
      </div>
      <div className="t-grid">
        <Panel className="c12" title="Breadth of today’s moves" right={<span className="t-row"><Pill tone="up">{up} up</Pill><Pill tone="dn">{dn} down</Pill><span className="t-mut">{rows.length} instruments</span></span>}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 90 }}>
            {buckets.map((b, i) => <div key={i} title={`${b.lo.toFixed(1)}% to ${(b.lo + 0.5).toFixed(1)}%: ${b.n}`} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
              <span className="mono t-mut" style={{ fontSize: 10 }}>{b.n || ''}</span>
              <div style={{ width: '100%', height: `${(b.n / bmax) * 64}px`, minHeight: 2, borderRadius: 3, background: heat(b.lo + 0.25, 3), transition: 'height .6s' }} />
              <span className="mono t-dim" style={{ fontSize: 9.5 }}>{i === 0 ? '≤−2.5' : i === 12 ? '≥+3' : `${b.lo > 0 ? '+' : ''}${b.lo.toFixed(1)}`}</span>
            </div>)}
          </div>
        </Panel>
        <Panel className="c4" title="Top gainers"><MoverList rows={gain} max={max} onPick={pick} /></Panel>
        <Panel className="c4" title="Top losers"><MoverList rows={lose} max={max} onPick={pick} /></Panel>
        <Panel className="c4" title={active.length ? 'Most traded (value)' : 'Biggest moves either way'} info={active.length ? 'volume' : undefined}>
          {active.length ? <MoverList rows={active} max={max} onPick={pick} showVol /> : <MoverList rows={big} max={max} onPick={pick} />}
          {active.length > 0 && <div className="t-note">Value traded = today’s volume × price, from the exchange feed where available (mainly stocks).</div>}
        </Panel>
        <Panel className="c12" title="All moves, ranked" pad={false}>
          <div className="t-heat" style={{ padding: 8, gridTemplateColumns: 'repeat(auto-fill,minmax(112px,1fr))' }}>{sorted.map((q) => <div key={q.s} onClick={() => pick(q)} style={{ background: heat(q.chp, 3), color: heatText(q.chp, 3) }} title={`${q.n} (${q.s})`}><b>{q.n}</b><span>{q.chp > 0 ? '+' : ''}{q.chp.toFixed(2)}%</span>{q.spark?.length > 3 && <Spark data={q.spark} w={90} h={16} color="currentColor" fill={false} />}</div>)}</div>
        </Panel>
      </div>
    </>
  );
}
