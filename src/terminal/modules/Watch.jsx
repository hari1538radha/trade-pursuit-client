import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2, Pencil, LineChart as LineIcon, Maximize2, ArrowUp, ArrowDown, X } from 'lucide-react';
import { useTerminal } from '../live.jsx';
import { useApp } from '../../store/AppContext.jsx';
import { Panel, Info, Chg, Spark, AnimNum, cx, fmt, fmtBig, heat, heatText } from '../ui.jsx';
import { SymbolInput } from '../search.jsx';

const DEFAULT = [
  { name: 'My markets', symbols: ['^GSPC', '^NDX', '^NSEI', 'GC=F', 'CL=F', 'DX-Y.NYB', 'EURUSD=X', 'USDINR=X', 'BTC-USD', '^VIX'] },
  { name: 'Gold & Nasdaq', symbols: ['GC=F', 'SI=F', 'NQ=F', '^NDX', 'DX-Y.NYB', '^TNX', '^VXN', 'USDJPY=X'] },
  { name: 'India', symbols: ['^NSEI', '^NSEBANK', 'RELIANCE.NS', 'HDFCBANK.NS', 'ICICIBANK.NS', 'INFY.NS', 'TCS.NS', 'USDINR=X', '^INDIAVIX'] },
];
const COLS = [['n', 'Market'], ['p', 'Last'], ['ch', 'Change'], ['chp', '%'], ['range', 'Day range'], ['vol', 'Volume'], ['spark', 'Today']];

/** Your own lists of any markets, saved to your account */
export default function Watch() {
  const { quotes, version, api, openChart, go } = useTerminal();
  const { user, updateUser, notify, can } = useApp();
  const saved = user?.settings?.terminal?.watchlists;
  const [lists, setLists] = useState(() => (Array.isArray(saved) && saved.length ? saved : DEFAULT));
  const [cur, setCur] = useState(0);
  const [sort, setSort] = useState(null);
  const [extra, setExtra] = useState(new Map()); // quotes for symbols outside the live feed
  const [rename, setRename] = useState(null);
  const L = lists[Math.min(cur, lists.length - 1)] || lists[0];
  // save to the account (debounced)
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    const t = setTimeout(() => updateUser({ settings: { terminal: { ...(user?.settings?.terminal || {}), watchlists: lists } } }).catch((e) => notify(e.message)), 800);
    return () => clearTimeout(t);
  }, [lists]); // eslint-disable-line
  // quotes for anything not in the live feed, every 30 seconds while open
  const outside = useMemo(() => L.symbols.filter((s) => !quotes.has(s)), [L.symbols, version > 0]); // eslint-disable-line
  useEffect(() => {
    if (!outside.length) return undefined;
    let live = true;
    const run = () => api.terminal.quotes(outside).then((r) => { if (!live) return; setExtra((m) => { const n = new Map(m); for (const q of r.quotes) { const prev = n.get(q.s); n.set(q.s, { ...q, dir: prev && prev.p !== q.p ? Math.sign(q.p - prev.p) : prev?.dir || 0, changedAt: prev && prev.p !== q.p ? Date.now() : prev?.changedAt || 0 }); } return n; }); }).catch(() => {});
    run(); const id = setInterval(() => { if (!document.hidden) run(); }, 30e3);
    return () => { live = false; clearInterval(id); };
  }, [outside.join(), api]); // eslint-disable-line
  const q = (s) => quotes.get(s) || extra.get(s);
  const rows = useMemo(() => {
    const r = L.symbols.map((s, i) => ({ s, i, q: q(s) }));
    if (!sort) return r;
    const val = (x) => (sort.k === 'n' ? (x.q?.n || x.s) : sort.k === 'vol' ? x.q?.vol ?? -1 : x.q?.[sort.k] ?? -Infinity);
    return [...r].sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * (sort.dir));
  }, [L.symbols, sort, version, extra]); // eslint-disable-line
  const setList = (fn) => setLists((ls) => ls.map((x, i) => (i === Math.min(cur, ls.length - 1) ? fn(x) : x)));
  const add = (s) => { if (L.symbols.includes(s)) return notify(`${s} is already in ${L.name}`); if (L.symbols.length >= 60) return notify('A list holds up to 60 markets'); setList((x) => ({ ...x, symbols: [...x.symbols, s] })); };
  const remove = (s) => setList((x) => ({ ...x, symbols: x.symbols.filter((y) => y !== s) }));
  const move = (i, d) => setList((x) => { const a = [...x.symbols]; const j = i + d; if (j < 0 || j >= a.length) return x; [a[i], a[j]] = [a[j], a[i]]; return { ...x, symbols: a }; });
  const newList = () => { setLists((ls) => [...ls, { name: `List ${ls.length + 1}`, symbols: [] }]); setCur(lists.length); };
  const delList = () => { if (lists.length === 1) return notify('Keep at least one list'); setLists((ls) => ls.filter((_, i) => i !== cur)); setCur(0); };
  const ups = rows.filter((r) => r.q?.chp > 0).length, downs = rows.filter((r) => r.q?.chp < 0).length;
  const avg = rows.filter((r) => r.q?.chp != null).reduce((a, r, _, arr) => a + r.q.chp / arr.length, 0);
  const th = (k, l) => <th key={k} onClick={() => k !== 'spark' && k !== 'range' && setSort((s) => (s?.k === k ? (s.dir === -1 ? { k, dir: 1 } : null) : { k, dir: -1 }))} style={{ cursor: k === 'spark' || k === 'range' ? 'default' : 'pointer' }} className={k === 'n' ? 'txt' : ''}>{l}{sort?.k === k ? (sort.dir === -1 ? ' ▼' : ' ▲') : ''}</th>;
  return (
    <>
      <div className="t-title"><h1>WATCH · Watchlists</h1><p>Your own lists of any market in the world, saved to your account. Prices update live; anything outside the main feed refreshes every 30 seconds.</p><Info k="live" /></div>
      <div className="t-row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <div className="t-tabs">
          {lists.map((x, i) => rename === i
            ? <input key={i} className="t-in" autoFocus defaultValue={x.name} onBlur={(e) => { const v = e.target.value.trim().slice(0, 30); if (v) setLists((ls) => ls.map((y, k) => (k === i ? { ...y, name: v } : y))); setRename(null); }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} style={{ width: 140 }} />
            : <button key={i} className={cx(i === cur && 'on')} onClick={() => setCur(i)} onDoubleClick={() => setRename(i)}>{x.name} <span className="t-badge">{x.symbols.length}</span></button>)}
          <button onClick={newList} title="New list"><Plus size={13} /></button>
        </div>
        <div className="t-row">
          <SymbolInput onPick={add} />
          <button className="t-btn sm" onClick={() => setRename(cur)}><Pencil size={12} /> Rename</button>
          <button className="t-btn sm" onClick={delList}><Trash2 size={12} /> Delete list</button>
        </div>
      </div>
      <div className="t-grid">
        <Panel className="c9" pad={false} title={L.name} right={<span className="t-row"><span className="up mono">{ups} up</span><span className="dn mono">{downs} down</span><span className="t-mut">average</span><Chg v={avg} /></span>}>
          {rows.length ? <table className="t-tbl t-watch">
            <thead><tr>{COLS.map(([k, l]) => th(k, l))}<th /></tr></thead>
            <tbody>{rows.map(({ s, i, q: x }) => {
              const sp = x?.spark?.length ? x.spark.map((p) => p[1]) : null;
              const hi = x?.hi ?? (sp ? Math.max(...sp) : null), lo = x?.lo ?? (sp ? Math.min(...sp) : null);
              const rng = hi != null && lo != null && hi > lo ? Math.max(0, Math.min(1, (x.p - lo) / (hi - lo))) : null;
              return <tr key={s} className={cx('click', x && Date.now() - (x.changedAt || 0) < 1300 && (x.dir > 0 ? 'flash-up' : 'flash-dn'))} onClick={() => openChart(s, x?.n)}>
                <td className="txt"><b>{x?.n || s}</b> <span className="t-dim mono" style={{ fontSize: 10.5 }}>{s}</span></td>
                <td className="mono" style={{ fontWeight: 700 }}>{x ? <AnimNum v={x.p} /> : '…'}</td>
                <td><Chg v={x?.ch} dp={2} suffix="" /></td>
                <td><span className="t-pct" style={{ background: heat(x?.chp, 2.5), color: heatText(x?.chp, 2.5) }}>{x?.chp == null ? '—' : `${x.chp > 0 ? '+' : ''}${x.chp.toFixed(2)}%`}</span></td>
                <td>{rng != null ? <span className="t-range" title={`${fmt(lo)} – ${fmt(hi)}`}><i style={{ left: `${rng * 100}%` }} /></span> : <span className="t-dim">—</span>}</td>
                <td className="mono t-mut">{x?.vol ? fmtBig(x.vol) : '—'}</td>
                <td>{x?.spark?.length > 3 ? <Spark data={x.spark} w={96} h={22} /> : <span className="t-dim">—</span>}</td>
                <td onClick={(e) => e.stopPropagation()} className="t-acts">
                  {!sort && <><button onClick={() => move(i, -1)} title="Move up"><ArrowUp size={12} /></button><button onClick={() => move(i, 1)} title="Move down"><ArrowDown size={12} /></button></>}
                  <button onClick={() => openChart(s, x?.n)} title="Chart"><LineIcon size={12} /></button>
                  {can('terminal:EQ') && <button onClick={() => go('EQ', s)} title="Full analysis"><Maximize2 size={12} /></button>}
                  <button onClick={() => remove(s)} title="Remove"><X size={12} /></button>
                </td>
              </tr>;
            })}</tbody>
          </table> : <div className="t-empty">This list is empty. Search above to add any stock, index, ETF, future, currency or coin.</div>}
        </Panel>
        <div className="c3" style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
          <Panel title="Heat of this list">
            <div className="t-heat" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(80px,1fr))' }}>{rows.filter((r) => r.q?.chp != null).sort((a, b) => b.q.chp - a.q.chp).map(({ s, q: x }) => <div key={s} onClick={() => openChart(s, x.n)} style={{ background: heat(x.chp, 2.5), color: heatText(x.chp, 2.5) }} title={x.n}><b>{x.n}</b><span>{x.chp > 0 ? '+' : ''}{x.chp.toFixed(2)}%</span></div>)}</div>
          </Panel>
          <Panel title="Tips">
            <ul className="t-tips"><li>Search by name or symbol: “Apple”, “Tata Steel”, “gold”, “EURUSD”.</li><li>Click a column to sort; click again to flip, a third time to go back to your order.</li><li>Double-click a list name to rename it.</li><li>Lists are saved to your account, so they follow you to any device.</li></ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
