import { useEffect, useMemo, useRef, useState } from 'react';
import { hierarchy, treemap, treemapSquarify } from 'd3-hierarchy';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Chg, Loading, Err, Pill, cx, fmt, heat, heatText } from '../ui.jsx';
import { MARKETS } from '../geo.js';
import { US_SECTORS, IN_SECTORS } from './Sectors.jsx';

// approximate weights for the ETF and index views (tile size only)
const US_W = { XLK: 33, XLF: 13, XLY: 10.5, XLC: 10, XLV: 9, XLI: 8.5, XLP: 5, XLE: 3, XLU: 2.5, XLRE: 2, XLB: 2 };
const IN_W = { '^NSEBANK': 30, 'NIFTY_FIN_SERVICE.NS': 8, '^CNXIT': 13, '^CNXENERGY': 11, '^CNXAUTO': 7, '^CNXFMCG': 8, '^CNXPHARMA': 5, '^CNXMETAL': 4, '^CNXINFRA': 5, '^CNXPSUBANK': 4, '^CNXREALTY': 1.5, '^CNXMEDIA': 0.5 };
const ASSETS = [
  ['Commodities', ['GC=F', 'SI=F', 'PL=F', 'HG=F', 'CL=F', 'BZ=F', 'NG=F', 'ZW=F', 'ZC=F', 'ZS=F']],
  ['Currencies vs US$', ['EURUSD=X', 'GBPUSD=X', 'AUDUSD=X', 'USDJPY=X', 'USDCHF=X', 'USDCAD=X', 'USDINR=X', 'USDCNY=X', 'USDMXN=X', 'USDBRL=X', 'USDKRW=X', 'USDSGD=X', 'USDZAR=X']],
  ['Rates & volatility', ['^TNX', '^FVX', '^TYX', '^IRX', '^VIX', '^VXN', '^MOVE', '^INDIAVIX']],
  ['Crypto & dollar', ['BTC-USD', 'ETH-USD', 'DX-Y.NYB']],
];
const VIEWS = [['world', 'WORLD INDICES'], ['us', 'S&P 500 LEADERS'], ['in', 'NIFTY 50'], ['ussect', 'US SECTORS'], ['insect', 'NSE SECTORS'], ['assets', 'CROSS-ASSET']];
const MAX = { world: 2, us: 3, in: 3, ussect: 2, insect: 2, assets: 1.5 };

/** Squarified treemap of {name, children:[{name, children:[{id, label, size, v}]}]} */
function Treemap({ data, height, max, onCell, onGroup, sub }) {
  const box = useRef(null);
  const [w, setW] = useState(900);
  const [tip, setTip] = useState(null);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setW(Math.max(300, e.contentRect.width))); if (box.current) ro.observe(box.current); return () => ro.disconnect(); }, []);
  const layout = useMemo(() => {
    const root = hierarchy(data).sum((d) => (d.children ? 0 : Math.max(0.01, d.size || 1))).sort((a, b) => b.value - a.value);
    treemap().tile(treemapSquarify.ratio(1.3)).size([w, height]).paddingOuter(2).paddingTop((d) => (d.depth === 1 && data.children.length > 1 ? 18 : 2)).paddingInner(1).round(true)(root);
    return { groups: root.children || [], leaves: root.leaves() };
  }, [data, w, height]);
  return (
    <div className="t-tm" ref={box} style={{ height }} onMouseLeave={() => setTip(null)}>
      {layout.leaves.map((l) => {
        const d = l.data, cw = l.x1 - l.x0, ch = l.y1 - l.y0, big = cw > 70 && ch > 38, fs = Math.max(9, Math.min(22, Math.sqrt(cw * ch) / 6.5));
        return (
          <div key={d.id} className={cx('cell', d.flash && (d.dir > 0 ? 't-pulse-up' : 't-pulse-dn'))} style={{ left: l.x0, top: l.y0, width: cw, height: ch, background: heat(d.v, max), color: heatText(d.v, max) }}
            onClick={() => onCell(d)} onMouseMove={(e) => { const r = box.current.getBoundingClientRect(); setTip({ d, g: l.parent?.data?.name, x: e.clientX - r.left, y: e.clientY - r.top }); }}>
            {cw > 34 && ch > 16 && <b style={{ fontSize: big ? fs : 10 }}>{d.label}</b>}
            {cw > 40 && ch > 30 && <span style={{ fontSize: big ? Math.max(10, fs * 0.72) : 10 }}>{d.v == null ? '—' : `${d.v > 0 ? '+' : ''}${d.v.toFixed(2)}%`}</span>}
            {big && ch > 70 && d.sub && <span style={{ fontSize: 10, opacity: 0.75, fontFamily: 'var(--font)' }}>{d.sub}</span>}
          </div>
        );
      })}
      {data.children.length > 1 && layout.groups.map((g) => (
        <div key={g.data.name} className="grp" style={{ left: g.x0, top: g.y0, width: g.x1 - g.x0, height: g.y1 - g.y0 }}>
          <i onClick={() => onGroup?.(g.data.name)} title={onGroup ? `Zoom into ${g.data.name}` : g.data.name}>{g.data.name} <span style={{ color: g.data.avg >= 0 ? 'var(--t-up)' : 'var(--t-dn)', fontFamily: 'var(--mono)' }}>{g.data.avg == null ? '' : `${g.data.avg > 0 ? '+' : ''}${g.data.avg.toFixed(2)}%`}</span></i>
        </div>
      ))}
      {tip && <div className="t-gtip" style={{ left: Math.min(tip.x + 14, w - 210), top: Math.min(tip.y + 14, height - 90) }}>
        <b>{tip.d.name}</b>
        <div className="t-mut" style={{ fontSize: 11 }}>{tip.d.id}{tip.g ? ` · ${tip.g}` : ''}</div>
        <div className="mono" style={{ marginTop: 3 }}>{fmt(tip.d.p)} <Chg v={tip.d.v} /></div>
        {tip.d.cap && <div className="t-mut" style={{ fontSize: 11 }}>size ≈ ${tip.d.cap >= 1000 ? `${(tip.d.cap / 1000).toFixed(1)}T` : `${tip.d.cap}bn`}</div>}
        <div className="t-dim" style={{ fontSize: 10.5, marginTop: 2 }}>{sub || 'click for chart'}</div>
      </div>}
    </div>
  );
}

export default function Heat({ arg }) {
  const { quotes, version, api, openChart, go } = useTerminal();
  const U = useDataset('universe', () => api.terminal.universe(), { ttl: 24 * 3600e3 });
  const start = (arg || 'world').toLowerCase();
  const [view, setView] = useState(VIEWS.some(([k]) => k === start) ? start : 'world');
  const [sector, setSector] = useState(null);
  const [sizeBy, setSizeBy] = useState('cap');
  useEffect(() => { if (arg) { setView(VIEWS.some(([k]) => k === arg.toLowerCase()) ? arg.toLowerCase() : 'world'); setSector(null); } }, [arg]);
  const [height, setHeight] = useState(560);
  useEffect(() => { const f = () => setHeight(Math.max(420, Math.min(760, window.innerHeight - 260))); f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);

  const leaf = (s, label, size, extra = {}) => { const q = quotes.get(s); return { id: s, label, name: q?.n || label, size, p: q?.p, v: q?.chp ?? null, dir: q?.dir, flash: q && Date.now() - (q.changedAt || 0) < 1500, ...extra }; };
  const group = (name, children) => { const k = children.filter((c) => c.v != null), tot = k.reduce((s, c) => s + c.size, 0); return { name, children, avg: tot ? k.reduce((s, c) => s + c.v * c.size, 0) / tot : null }; };
  const data = useMemo(() => {
    if (view === 'world') {
      const regs = ['Americas', 'Europe', 'Asia-Pacific', 'Middle East & Africa'];
      return { name: 'World', children: regs.map((r) => group(r, MARKETS.filter((m) => m.reg === r).map((m) => leaf(m.s, m.c, sizeBy === 'cap' ? m.size : 1, { sub: quotes.get(m.s)?.n, drill: m.stocks })))) };
    }
    if (view === 'us' || view === 'in') {
      const list = (view === 'us' ? U.data?.us : U.data?.in) || [];
      const bySec = {};
      for (const [s, n, sec, cap] of list) if (!sector || sec === sector) (bySec[sec] ||= []).push(leaf(s, s.replace(/\.NS$/, ''), sizeBy === 'cap' ? cap : 1, { name: n, cap, sub: n }));
      return { name: view, children: Object.entries(bySec).map(([k, xs]) => group(k, xs)) };
    }
    if (view === 'ussect') return { name: 'US sectors', children: [group('S&P 500 sectors', US_SECTORS.filter(([s]) => s !== 'SMH').map(([s, n]) => leaf(s, n, sizeBy === 'cap' ? US_W[s] : 1, { sub: s })))] };
    if (view === 'insect') return { name: 'NSE sectors', children: [group('NSE sector indices', IN_SECTORS.map(([s, n]) => leaf(s, n, sizeBy === 'cap' ? IN_W[s] || 2 : 1, { sub: s })))] };
    return { name: 'Assets', children: ASSETS.map(([g, xs]) => group(g, xs.map((s) => leaf(s, quotes.get(s)?.n || s, 1, { sub: s })))) };
  }, [view, sector, sizeBy, version, U.data]); // eslint-disable-line

  const all = data.children.flatMap((g) => g.children).filter((x) => x.v != null);
  const up = all.filter((x) => x.v > 0).length, dn = all.filter((x) => x.v < 0).length;
  const sorted = [...all].sort((a, b) => b.v - a.v);
  const groupsSorted = [...data.children].filter((g) => g.avg != null).sort((a, b) => b.avg - a.avg);
  const needsU = (view === 'us' || view === 'in') && !U.data;
  const onCell = (d) => { if (view === 'world' && d.drill) { setView(d.drill); setSector(null); return; } openChart(d.id, d.name); };
  const onGroup = (view === 'us' || view === 'in') && !sector ? (g) => setSector(g) : null;
  const max = MAX[view];
  const title = VIEWS.find(([k]) => k === view)[1];
  return (
    <>
      <div className="t-title"><h1>HEAT · Heat maps</h1><p>Tile size = size of the market or company, colour = today’s move. Click the United States or India to open their stocks; click a sector heading to zoom in; click any tile for its chart.</p><Info k="heat" /></div>
      <div className="t-row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <div className="t-seg">{VIEWS.map(([k, l]) => <button key={k} className={cx(view === k && 'on')} onClick={() => { setView(k); setSector(null); go('HEAT', k); }}>{l}</button>)}</div>
        <div className="t-row">
          <div className="t-seg"><button className={cx(sizeBy === 'cap' && 'on')} onClick={() => setSizeBy('cap')}>SIZE: VALUE</button><button className={cx(sizeBy === 'eq' && 'on')} onClick={() => setSizeBy('eq')}>EQUAL</button></div>
          <div className="t-legend">−{max}%<i />+{max}%</div>
        </div>
      </div>
      <div className="t-crumbs" style={{ marginBottom: 6 }}>
        <button onClick={() => { setView('world'); setSector(null); }}>WORLD</button>
        {view !== 'world' && <>›<button onClick={() => setSector(null)} disabled={!sector}>{sector ? title : <b>{title}</b>}</button></>}
        {sector && <>›<b>{sector.toUpperCase()}</b></>}
        <span style={{ marginLeft: 12 }} className="t-mut">{all.length} tiles · <span className="up">{up} up</span> · <span className="dn">{dn} down</span></span>
      </div>
      <div className="t-grid">
        <Panel className="c9" pad={false} title={sector ? `${title} · ${sector}` : title} info="heat" right={<Pill tone={up >= dn ? 'up' : 'dn'}>{all.length ? `${Math.round((up / all.length) * 100)}% rising` : '—'}</Pill>}>
          <div style={{ padding: 8 }}>
            {needsU ? (U.error ? <Err msg={U.error} retry={() => U.reload(true)} /> : <Loading what="index constituents" />) : <Treemap data={data} height={height} max={max} onCell={onCell} onGroup={onGroup} sub={view === 'world' ? 'click: chart · US and India open their stocks' : null} />}
          </div>
        </Panel>
        <div className="c3" style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
          {data.children.length > 1 && <Panel title={view === 'us' || view === 'in' ? 'Sectors (size-weighted)' : 'Regions (size-weighted)'}>
            {groupsSorted.map((g) => <div key={g.name} className="t-mover" onClick={() => onGroup?.(g.name)} style={{ cursor: onGroup ? 'zoom-in' : 'default' }}>
              <div><div>{g.name}</div><div className="bar" style={{ width: `${Math.min(100, (Math.abs(g.avg) / max) * 100)}%`, background: g.avg >= 0 ? 'var(--t-up)' : 'var(--t-dn)', transition: 'width .6s' }} /></div>
              <span className="t-mut mono">{g.children.length}</span><Chg v={g.avg} />
            </div>)}
          </Panel>}
          <Panel title="Best">{sorted.slice(0, 6).map((x) => <div key={x.id} className="t-mover" onClick={() => openChart(x.id, x.name)}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.name}</span><span className="t-mut mono">{fmt(x.p)}</span><Chg v={x.v} /></div>)}</Panel>
          <Panel title="Worst">{sorted.slice(-6).reverse().map((x) => <div key={x.id} className="t-mover" onClick={() => openChart(x.id, x.name)}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.name}</span><span className="t-mut mono">{fmt(x.p)}</span><Chg v={x.v} /></div>)}</Panel>
        </div>
      </div>
      <div className="t-note">Sizes are approximate (rough share of world stock-market value, approximate company values, or approximate index weights) and only set the tile size. Index constituents shown are the largest companies, not the full index. Prices update with the live feed; free data can be delayed.</div>
    </>
  );
}
