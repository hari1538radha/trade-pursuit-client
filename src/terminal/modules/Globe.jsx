import { useEffect, useMemo, useRef, useState } from 'react';
import Globe from 'globe.gl';
import { feature } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import { Play, Pause, RotateCcw, LineChart as LineIcon, LayoutGrid, Maximize2 } from 'lucide-react';
import { useTerminal, useNow } from '../live.jsx';
import { Panel, Info, Chg, Spark, Age, AnimNum, Pill, cx, cssVar, fmt } from '../ui.jsx';
import { MARKETS, BY_ISO, EURO, COUNTRY_EXTRA, HUBS, USA } from '../geo.js';

const COUNTRIES = feature(world, world.objects.countries).features;
const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c?.trim() || ''); if (!m) return [128, 128, 128]; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * t)).join(',')})`; };
// markets with a label on the globe (others show on hover), spaced so labels don't pile up
const PINNED = new Set(['^GSPC', '^GSPTSE', '^BVSP', '^FTSE', '^GDAXI', '^NSEI', '^N225', '000001.SS', '^HSI', '^KS11', '^AXJO', '^TASI.SR', '^J203.JO']);
// zoom out on narrow screens so the whole globe fits
const fit = (v, el) => ({ ...v, altitude: v.altitude * ((el?.clientWidth || 900) < 600 ? 1.55 : 1) });
const VIEWS = { World: { lat: 22, lng: 20, altitude: 2.3 }, Americas: { lat: 15, lng: -80, altitude: 1.7 }, Europe: { lat: 50, lng: 12, altitude: 1.25 }, Asia: { lat: 22, lng: 105, altitude: 1.6 }, India: { lat: 21, lng: 78, altitude: 1.1 } };

export default function GlobeMod() {
  const { quotes, version, openChart, go } = useTerminal();
  const now = useNow();
  const box = useRef(null), host = useRef(null), G = useRef(null), pins = useRef(new Map()), lastPaint = useRef(0), lastRing = useRef(0);
  const [mode, setMode] = useState('equity');
  const [spin, setSpin] = useState(true);
  const [sel, setSel] = useState(null);
  const [hover, setHover] = useState(null);
  const [err, setErr] = useState(null);
  const [size, setSize] = useState({ w: 900, h: 600 });
  const modeRef = useRef(mode); modeRef.current = mode;

  // colours for WebGL come from the theme variables
  const palette = () => {
    const el = box.current || document.body, dark = !!el.closest('.term.dark');
    return { up: cssVar(el, '--t-up', '#059669'), dn: cssVar(el, '--t-dn', '#dc2626'), panel: dark ? '#1f2937' : '#e9eef5', land: dark ? '#273244' : '#f4f7fb', ocean: dark ? '#0b2540' : '#a9cdf0', stroke: dark ? '#0f172a' : '#ffffff', atmo: dark ? '#38bdf8' : '#7cb8f0', amber: cssVar(el, '--t-amber', '#ea580c'), dark };
  };
  const chOf = (m) => {
    if (modeRef.current === 'fx') { if (!m?.ccy) return null; const q = quotes.get(m.ccy[0]); return q?.chp == null ? null : q.chp * m.ccy[1]; }
    const q = m && quotes.get(m.s); return q?.chp ?? null;
  };
  const marketFor = (f) => { const iso = Number(f.id); const m = BY_ISO.get(iso); if (m) return m; if (modeRef.current === 'fx' && EURO.has(iso)) return { s: null, c: f.properties.name, ccy: ['EURUSD=X', 1, 'EUR'], iso }; return null; };

  // create the globe once
  useEffect(() => {
    let g;
    try {
      const p = palette();
      g = new Globe(host.current, { rendererConfig: { antialias: true, alpha: true }, animateIn: true })
        .backgroundColor('rgba(0,0,0,0)').showAtmosphere(true).atmosphereColor(p.atmo).atmosphereAltitude(0.16).showGraticules(true)
        .polygonsData(COUNTRIES).polygonsTransitionDuration(700)
        .polygonStrokeColor(() => p.stroke).polygonSideColor(() => 'rgba(100,116,139,0.25)')
        .polygonLabel(() => '')
        .onPolygonHover((f) => { setHover(f ? { f, m: marketFor(f) } : null); host.current.style.cursor = f && marketFor(f) ? 'pointer' : 'grab'; })
        .onPolygonClick((f) => { const m = marketFor(f); if (!m?.s) return; setSel(m); g.pointOfView({ lat: m.lat, lng: m.lng, altitude: 1.35 }, 1200); })
        .ringColor((d) => (t) => `${d.col.replace('rgb', 'rgba').replace(')', `,${Math.max(0, 1 - t)})`)}`).ringMaxRadius((d) => d.r).ringPropagationSpeed(2.2).ringRepeatPeriod(900)
        .arcStroke(0.55).arcDashLength(0.45).arcDashGap(0.25).arcDashAnimateTime(1800).arcAltitudeAutoScale(0.4)
        .htmlAltitude(0.015).htmlElement((d) => d.el).htmlElementVisibilityModifier((el, visible) => { el.style.opacity = visible ? 1 : 0; el.style.pointerEvents = visible ? 'auto' : 'none'; })
        .pointOfView(fit(VIEWS.World, box.current), 0);
      const mat = g.globeMaterial(); mat.color?.set?.(p.ocean); mat.emissive?.set?.(p.ocean); mat.emissiveIntensity = 0.35; mat.shininess = 12;
      g.controls().autoRotate = true; g.controls().autoRotateSpeed = 0.45; g.controls().enableDamping = true;
      G.current = g;
    } catch (e) { setErr(e.message || 'WebGL is not available in this browser'); }
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.max(300, e.contentRect.width), h: Math.max(420, Math.min(780, window.innerHeight - 230)) }));
    if (box.current) ro.observe(box.current);
    const vis = () => { if (!g) return; if (document.hidden) g.pauseAnimation(); else g.resumeAnimation(); };
    document.addEventListener('visibilitychange', vis);
    return () => {
      ro.disconnect(); document.removeEventListener('visibilitychange', vis);
      // stop the render loop and free the GPU context, or it keeps running after leaving the screen
      try { g?.pauseAnimation(); g?._destructor?.(); const r = g?.renderer(); r?.dispose(); r?.forceContextLoss(); } catch { /* ignore */ }
      if (host.current) host.current.innerHTML = '';
      G.current = null;
    };
  }, []); // eslint-disable-line
  useEffect(() => { G.current?.width(size.w > 900 ? size.w - 316 : size.w).height(size.h); }, [size]); // leave room for the side panel
  useEffect(() => { if (G.current) G.current.controls().autoRotate = spin; }, [spin]);

  // pins (HTML labels) per mode, created once per mode and updated in place
  const pinData = useMemo(() => {
    const mk = (key, lat, lng, onClick) => { let el = pins.current.get(key); if (!el) { el = document.createElement('div'); el.className = 't-gpin'; pins.current.set(key, el); } el.onclick = onClick; return { key, lat, lng, el }; };
    if (mode === 'equity') return MARKETS.filter((m) => PINNED.has(m.s)).map((m) => mk(`e:${m.s}`, m.lat, m.lng, () => { setSel(m); G.current?.pointOfView({ lat: m.lat, lng: m.lng, altitude: 1.35 }, 1200); }));
    if (mode === 'fx') return MARKETS.filter((m) => m.ccy && !(m.ccy[2] === 'EUR' && m.iso !== 276)).map((m) => mk(`f:${m.ccy[0]}`, m.lat, m.lng, () => openChart(m.ccy[0])));
    return HUBS.map((h) => mk(`c:${h.s}`, h.lat, h.lng, () => openChart(h.s, h.n)));
  }, [mode]); // eslint-disable-line

  // repaint: colours, heights, pins, arcs (every ~2.5s) and pulses (every second)
  useEffect(() => {
    const g = G.current; if (!g) return;
    const t = Date.now(), p = palette();
    if (t - lastPaint.current > 2500 || pinData !== g.__pins) {
      lastPaint.current = t; g.__pins = pinData;
      const colour = (v, max) => (v == null ? p.land : mix(p.panel, v >= 0 ? p.up : p.dn, Math.min(1, 0.22 + (Math.abs(v) / max) * 0.78)));
      const max = mode === 'fx' ? 1 : 2;
      g.polygonCapColor((f) => { const m = marketFor(f); if (mode === 'commod') return p.land; return colour(chOf(m), max); })
        .polygonAltitude((f) => { const v = mode === 'commod' ? null : chOf(marketFor(f)); return v == null ? 0.004 : 0.006 + Math.min(0.09, Math.abs(v) * (mode === 'fx' ? 0.06 : 0.025)); })
        .polygonStrokeColor(() => p.stroke).atmosphereColor(p.atmo);
      g.globeMaterial().color?.set?.(p.ocean); g.globeMaterial().emissive?.set?.(p.ocean);
      // pins
      for (const d of pinData) {
        const [kind, sym] = [d.key[0], d.key.slice(2)];
        const q = quotes.get(sym);
        const m = kind === 'e' ? MARKETS.find((x) => x.s === sym) : kind === 'f' ? MARKETS.find((x) => x.ccy?.[0] === sym) : HUBS.find((h) => h.s === sym);
        const v = kind === 'f' ? (q?.chp == null ? null : q.chp * m.ccy[1]) : q?.chp;
        const label = kind === 'e' ? m.c : kind === 'f' ? m.ccy[2] : m.n;
        if (kind === 'e') d.el.style.transform = { '^FTSE': 'translate(-108%,-115%)', '^GDAXI': 'translate(4%,-150%)', '^HSI': 'translate(6%,-40%)', '000001.SS': 'translate(-50%,-170%)', '^KS11': 'translate(8%,-120%)' }[sym] || '';
        d.el.innerHTML = `<b style="color:var(--text)">${label}</b> <span style="color:${v == null ? 'var(--muted)' : v >= 0 ? 'var(--t-up)' : 'var(--t-dn)'}">${v == null ? '…' : `${v > 0 ? '+' : ''}${v.toFixed(2)}%`}</span>`;
      }
      g.htmlElementsData(pinData);
      // currency arcs from New York
      g.arcsData(mode === 'fx' ? MARKETS.filter((m) => m.ccy && !(m.ccy[2] === 'EUR' && m.iso !== 276)).map((m) => { const q = quotes.get(m.ccy[0]); const v = q?.chp == null ? 0 : q.chp * m.ccy[1]; const c = v >= 0 ? p.up : p.dn; return { startLat: USA.lat, startLng: USA.lng, endLat: m.lat, endLng: m.lng, color: [`${c}33`, c] }; }) : mode === 'commod' ? HUBS.map((h) => ({ startLat: h.lat, startLng: h.lng, endLat: USA.lat, endLng: USA.lng, color: [`${p.amber}cc`, `${p.amber}11`] })) : [])
        .arcColor('color');
    }
    if (t - lastRing.current > 900) {
      // a pulse wherever a displayed price changed in the last couple of seconds
      lastRing.current = t;
      const pts = [];
      const add = (sym, lat, lng, v) => { const q = quotes.get(sym); if (q && t - (q.changedAt || 0) < 2200) pts.push({ lat, lng, col: (q.dir || Math.sign(v || 0)) >= 0 ? `rgb(${hex(p.up).join(',')})` : `rgb(${hex(p.dn).join(',')})`, r: 2.5 + Math.min(4, Math.abs(q.chp || 0) * 1.5) }); };
      if (mode === 'equity') MARKETS.forEach((m) => add(m.s, m.lat, m.lng, quotes.get(m.s)?.chp));
      else if (mode === 'fx') MARKETS.filter((m) => m.ccy).forEach((m) => add(m.ccy[0], m.lat, m.lng, 0));
      else HUBS.forEach((h) => add(h.s, h.lat, h.lng, 0));
      g.ringsData(pts);
    }
  }, [version, now, mode, pinData]); // eslint-disable-line

  // world summary for the side panel
  const summary = useMemo(() => {
    const rows = MARKETS.map((m) => ({ ...m, q: quotes.get(m.s) })).filter((r) => r.q?.chp != null);
    const regs = {};
    for (const r of rows) (regs[r.reg] ||= []).push(r.q.chp);
    return { rows: rows.sort((a, b) => b.q.chp - a.q.chp), up: rows.filter((r) => r.q.chp > 0).length, dn: rows.filter((r) => r.q.chp < 0).length, regs: Object.entries(regs).map(([k, xs]) => [k, xs.reduce((s, x) => s + x, 0) / xs.length]) };
  }, [version]); // eslint-disable-line
  const fly = (k) => { G.current?.pointOfView(fit(VIEWS[k], box.current), 1200); setSel(null); };
  const sq = sel && quotes.get(sel.s);
  const hq = hover?.m && (mode === 'fx' ? quotes.get(hover.m.ccy?.[0]) : quotes.get(hover.m.s));
  return (
    <>
      <div className="t-title"><h1>GLOBE · 3D world</h1><p>Every market on the map, live. Countries are coloured and raised by today’s move; pulses mark each new tick. Drag to spin, scroll to zoom, click a country.</p><Info k="heat" /></div>
      <div className="t-globe-wrap" ref={box} style={{ height: size.h }} onMouseMove={(e) => { const r = box.current.getBoundingClientRect(); box.current.style.setProperty('--mx', `${e.clientX - r.left + 14}px`); box.current.style.setProperty('--my', `${e.clientY - r.top + 14}px`); }}>
        <div ref={host} />
        {err && <div className="t-err" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>⚠ 3D globe unavailable: {err}. The heat maps (HEAT) show the same data in 2D.</div>}
        <div className="t-gctl">
          <div className="t-seg">{[['equity', 'EQUITIES'], ['fx', 'CURRENCIES'], ['commod', 'COMMODITIES']].map(([k, l]) => <button key={k} className={cx(mode === k && 'on')} onClick={() => setMode(k)}>{l}</button>)}</div>
          <div className="t-seg">{Object.keys(VIEWS).map((k) => <button key={k} onClick={() => fly(k)}>{k.toUpperCase()}</button>)}</div>
          <button className="t-btn sm" onClick={() => setSpin((v) => !v)}>{spin ? <Pause size={12} /> : <Play size={12} />} {spin ? 'Pause' : 'Spin'}</button>
          <button className="t-btn sm" onClick={() => fly('World')}><RotateCcw size={12} /> Reset</button>
        </div>
        <div className="t-legend" style={{ position: 'absolute', left: 12, bottom: 12, zIndex: 4 }}>{mode === 'fx' ? 'currency vs US$' : mode === 'commod' ? 'commodity hubs' : 'index today'} <span>−{mode === 'fx' ? 1 : 2}%</span><i /><span>+{mode === 'fx' ? 1 : 2}%</span></div>
        {hover?.m && !sel && <div className="t-gtip" style={{ left: 'var(--mx)', top: 'var(--my)' }}>
          <b>{hover.f.properties.name}</b>
          {mode === 'fx' ? <div className="mono">{hover.m.ccy?.[2]} vs US$ <Chg v={hq?.chp == null ? null : hq.chp * hover.m.ccy[1]} /></div> : <><div className="t-mut">{hq?.n || hover.m.s}</div><div className="mono">{fmt(hq?.p)} <Chg v={hq?.chp} /></div></>}
        </div>}
        <div className="t-gside">
          {sel ? (
            <>
              <div className="t-row" style={{ justifyContent: 'space-between' }}><b style={{ fontSize: 15 }}>{sel.c}</b><button className="t-btn sm" onClick={() => { setSel(null); fly('World'); }}>✕</button></div>
              <div className="t-mut" style={{ fontSize: 11.5 }}>{sel.city} · {sel.reg}</div>
              <div style={{ marginTop: 8 }}><div className="t-mut" style={{ fontSize: 11 }}>{sq?.n || sel.s}</div><div className="t-row" style={{ gap: 8, alignItems: 'baseline' }}><span className="t-big" style={{ fontSize: 22 }}><AnimNum v={sq?.p} /></span><Chg v={sq?.chp} /></div><Spark data={sq?.spark} w={270} h={46} /><div className="t-mut" style={{ fontSize: 10.5 }}>today · <Age t={sq?.t} /></div></div>
              <div className="t-row" style={{ marginTop: 8 }}>
                <button className="t-btn sm" onClick={() => openChart(sel.s, sq?.n)}><LineIcon size={12} /> Chart</button>
                <button className="t-btn sm" onClick={() => go('EQ', sel.s)}><Maximize2 size={12} /> Analysis</button>
                {sel.stocks && <button className="t-btn sm" onClick={() => go('HEAT', sel.stocks)}><LayoutGrid size={12} /> Stocks heat map</button>}
              </div>
              {sel.ccy && <div className="t-kv" style={{ marginTop: 10 }}><span>{sel.ccy[2]} vs US$ today</span><b><Chg v={quotes.get(sel.ccy[0])?.chp == null ? null : quotes.get(sel.ccy[0]).chp * sel.ccy[1]} /></b></div>}
              {(COUNTRY_EXTRA[sel.iso] || []).length > 0 && <table className="t-tbl" style={{ marginTop: 8 }}><tbody>{COUNTRY_EXTRA[sel.iso].map((s) => { const q = quotes.get(s); return q ? <tr key={s} className="click" onClick={() => openChart(s, q.n)}><td className="txt">{q.n}</td><td>{fmt(q.p)}</td><td><Chg v={q.chp} /></td></tr> : null; })}</tbody></table>}
            </>
          ) : (
            <>
              <div className="t-pt">World now</div>
              <div className="t-row" style={{ gap: 14, margin: '6px 0' }}><span><b className="up t-big" style={{ fontSize: 20 }}>{summary.up}</b> <span className="t-mut">up</span></span><span><b className="dn t-big" style={{ fontSize: 20 }}>{summary.dn}</b> <span className="t-mut">down</span></span><Pill tone={summary.up > summary.dn ? 'up' : 'dn'}>{summary.up > summary.dn ? 'risk-on tilt' : 'risk-off tilt'}</Pill></div>
              {summary.regs.map(([k, v]) => <div key={k} style={{ marginBottom: 5 }}><div className="t-row" style={{ justifyContent: 'space-between', fontSize: 11.5 }}><span>{k}</span><Chg v={v} /></div><div style={{ height: 6, background: 'var(--panel3)', borderRadius: 3, position: 'relative' }}><i style={{ position: 'absolute', left: v >= 0 ? '50%' : `${50 - Math.min(50, Math.abs(v) * 25)}%`, width: `${Math.min(50, Math.abs(v) * 25)}%`, top: 0, bottom: 0, borderRadius: 3, background: v >= 0 ? 'var(--t-up)' : 'var(--t-dn)', transition: 'all .6s' }} /></div></div>)}
              <div className="t-pt" style={{ marginTop: 10 }}>Leaders and laggards</div>
              <table className="t-tbl"><tbody>{[...summary.rows.slice(0, 5), ...summary.rows.slice(-5)].map((r, i) => <tr key={r.s + i} className={cx('click', i === 4 && 'sep')} onClick={() => { setSel(r); G.current?.pointOfView({ lat: r.lat, lng: r.lng, altitude: 1.35 }, 1200); }}><td className="txt">{r.c}</td><td><Chg v={r.q.chp} /></td></tr>)}</tbody></table>
              <div className="t-note">{summary.rows.length} markets tracked. Pins: major markets; hover any country for its index.</div>
            </>
          )}
        </div>
      </div>
      <div className="t-grid" style={{ marginTop: 8 }}>
        {['Americas', 'Europe', 'Asia-Pacific', 'Middle East & Africa'].map((reg) => (
          <Panel key={reg} className="c3" title={reg}>
            <table className="t-tbl"><tbody>{MARKETS.filter((m) => m.reg === reg).map((m) => { const q = quotes.get(m.s); return <tr key={m.s} className={cx('click', q && Date.now() - (q.changedAt || 0) < 1300 && (q.dir > 0 ? 'flash-up' : 'flash-dn'))} onClick={() => openChart(m.s, q?.n)}><td className="txt">{m.c}</td><td className="px" key={q?.changedAt}>{fmt(q?.p)}</td><td><Chg v={q?.chp} /></td></tr>; })}</tbody></table>
          </Panel>
        ))}
      </div>
    </>
  );
}
