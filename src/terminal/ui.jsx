import { useEffect, useRef, useState } from 'react';
import { Info as InfoIcon, X } from 'lucide-react';
import { G } from './glossary.js';
import { useNow } from './live.jsx';

export const cx = (...a) => a.filter(Boolean).join(' ');

/** (i) explainer: hover on desktop, tap on touch */
export function Info({ k, text, title }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const [side, setSide] = useState('right');
  const entry = k ? G[k] : null;
  const t = title || entry?.[0], body = text || entry?.[1];
  useEffect(() => {
    if (!open) return;
    const r = ref.current?.getBoundingClientRect();
    if (r) setSide(r.left > window.innerWidth - 340 ? 'left' : 'right');
    const off = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, [open]);
  if (!body) return null;
  return (
    <span ref={ref} className={cx('t-info', open && 'open')} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }} role="button" tabIndex={0} aria-label={`What is ${t}?`} onKeyDown={(e) => e.key === 'Enter' && setOpen((v) => !v)}>
      <InfoIcon size={12} />
      {open && <span className={cx('t-tip', side)} role="tooltip"><b>{t}</b><span>{body}</span></span>}
    </span>
  );
}

export function Panel({ title, info, right, children, className, pad = true, ...rest }) {
  return (
    <section className={cx('t-panel', className)} {...rest}>
      {title && <header className="t-ph"><span className="t-pt">{title}{info && <Info k={info} />}</span>{right && <span className="t-pr">{right}</span>}</header>}
      <div className={cx('t-pb', !pad && 'flush')}>{children}</div>
    </section>
  );
}

export const fin = (x) => typeof x === 'number' && Number.isFinite(x);
export function dpFor(v) { const a = Math.abs(v); return a >= 1000 ? 1 : a >= 100 ? 2 : a >= 10 ? 2 : a >= 1 ? 3 : 4; }
export const fmt = (v, dp) => (fin(v) ? v.toLocaleString('en-US', { minimumFractionDigits: dp ?? dpFor(v), maximumFractionDigits: dp ?? dpFor(v) }) : '—');
export const fmtBig = (v, cur = '') => { if (!fin(v)) return '—'; const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e12 ? `${s}${cur}${(a / 1e12).toFixed(2)}T` : a >= 1e9 ? `${s}${cur}${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${s}${cur}${(a / 1e6).toFixed(1)}M` : a >= 1e3 ? `${s}${cur}${(a / 1e3).toFixed(1)}K` : `${s}${cur}${a.toFixed(0)}`; };
export function Chg({ v, dp = 2, suffix = '%', good = 1, plain }) {
  if (!fin(v)) return <span className="t-dim">—</span>;
  const c = v * good > 0 ? 'up' : v * good < 0 ? 'dn' : '';
  return <span className={cx(!plain && c)}>{v > 0 ? '+' : v < 0 ? '−' : ''}{Math.abs(v).toFixed(dp)}{suffix}</span>;
}
export function Spark({ data, w = 90, h = 26, color, fill = true }) {
  const pts = (data || []).map((p) => (Array.isArray(p) ? p[1] : p)).filter(fin);
  if (pts.length < 2) return <svg width={w} height={h} />;
  const lo = Math.min(...pts), hi = Math.max(...pts), X = (i) => (i / (pts.length - 1)) * w, Y = (v) => h - 2 - ((v - lo) / (hi - lo || 1)) * (h - 4);
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const col = color || (pts.at(-1) >= pts[0] ? 'var(--t-up)' : 'var(--t-dn)');
  return <svg width={w} height={h} className="t-spark">{fill && <path d={`${d}L${w},${h}L0,${h}Z`} fill={col} opacity={0.12} />}<path d={d} fill="none" stroke={col} strokeWidth={1.3} /></svg>;
}
/** "12s ago" that ticks every second */
export function Age({ t, warnAfter = 20 * 60e3 }) {
  const now = useNow();
  if (!t) return <span className="t-dim">—</span>;
  const s = Math.max(0, Math.round((now - t) / 1000));
  const txt = s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`;
  return <span className={cx('t-age', now - t > warnAfter && 'old')} title={new Date(t).toLocaleString()}>{txt}</span>;
}
export function Loading({ what = 'data', note }) { return <div className="t-loading"><span className="t-blink">▌</span> Loading {what}…{note && <div className="t-dim" style={{ marginTop: 4 }}>{note}</div>}</div>; }
export function Err({ msg, retry }) { return <div className="t-err">⚠ {msg}{retry && <button className="t-btn sm" onClick={retry}>Retry</button>}</div>; }
export function Bar({ v, max = 1, color }) { const w = Math.min(100, (Math.abs(v || 0) / max) * 100); return <span className="t-bar"><i style={{ width: `${w}%`, background: color || (v >= 0 ? 'var(--t-up)' : 'var(--t-dn)') }} /></span>; }
/** Diverging bar centred on zero */
export function DBar({ v, max = 2.5 }) { const w = Math.min(50, (Math.abs(v || 0) / max) * 50); return <span className="t-dbar"><i style={{ left: v >= 0 ? '50%' : `${50 - w}%`, width: `${w}%`, background: v >= 0 ? 'var(--t-up)' : 'var(--t-dn)' }} /></span>; }
export function Pill({ children, tone }) { return <span className={cx('t-pill', tone)}>{children}</span>; }
export function Modal({ title, onClose, children }) {
  return <div className="t-modal" onClick={onClose}><div className="t-modal-box" onClick={(e) => e.stopPropagation()}><header><b>{title}</b><button className="t-icon" onClick={onClose} aria-label="Close"><X size={16} /></button></header>{children}</div></div>;
}

// ── exchange hours (holidays not included) ──
const parts = (tz, now) => { const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }); const o = Object.fromEntries(f.formatToParts(now).map((p) => [p.type, p.value])); return { wd: o.weekday, h: +o.hour % 24, m: +o.minute, s: +o.second, txt: `${o.hour % 24 === 0 ? '00' : o.hour}:${o.minute}:${o.second}` }; };
export const EXCHANGES = [
  { code: 'NYC', name: 'New York (NYSE/Nasdaq)', tz: 'America/New_York', open: [[9.5, 16]] },
  { code: 'LDN', name: 'London (LSE)', tz: 'Europe/London', open: [[8, 16.5]] },
  { code: 'MUM', name: 'Mumbai (NSE/BSE)', tz: 'Asia/Kolkata', open: [[9.25, 15.5]] },
  { code: 'TYO', name: 'Tokyo (TSE)', tz: 'Asia/Tokyo', open: [[9, 11.5], [12.5, 15.5]] },
  { code: 'HKG', name: 'Hong Kong (HKEX)', tz: 'Asia/Hong_Kong', open: [[9.5, 12], [13, 16]] },
];
export function exchangeState(x, now) {
  const p = parts(x.tz, now), hr = p.h + p.m / 60, wk = !['Sat', 'Sun'].includes(p.wd);
  const open = wk && x.open.some(([a, b]) => hr >= a && hr < b);
  return { open, time: p.txt.slice(0, 5), full: p.txt };
}
/** CME Globex futures: Sunday 18:00 to Friday 17:00 New York, with a daily break 17:00–18:00 */
export function globexOpen(now) { const p = parts('America/New_York', now), hr = p.h + p.m / 60; if (p.wd === 'Sat') return false; if (p.wd === 'Sun') return hr >= 18; if (p.wd === 'Fri') return hr < 17; return !(hr >= 17 && hr < 18); }

// ── v2 helpers ──
/** Heat colour for a % move (works in light and dark themes) */
export function heat(v, max = 3) {
  if (v == null || !Number.isFinite(v)) return 'var(--panel3)';
  const p = Math.min(1, Math.abs(v) / max);
  return `color-mix(in srgb, ${v >= 0 ? 'var(--t-up)' : 'var(--t-dn)'} ${Math.round(14 + p * 78)}%, var(--panel))`;
}
export const heatText = (v, max = 3) => (v != null && Math.abs(v) / max > 0.45 ? '#fff' : 'var(--text)');

/** A number that rolls to its new value */
export function AnimNum({ v, dp, prefix = '', suffix = '', className }) {
  const [shown, setShown] = useState(v);
  const from = useRef(v);
  useEffect(() => {
    if (!fin(v)) { setShown(v); return; }
    const a = fin(from.current) ? from.current : v, t0 = performance.now(), dur = 450;
    let raf;
    const stepF = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - (1 - k) ** 3; setShown(a + (v - a) * e); if (k < 1) raf = requestAnimationFrame(stepF); else from.current = v; };
    raf = requestAnimationFrame(stepF);
    return () => cancelAnimationFrame(raf);
  }, [v]);
  return <span className={cx('t-tick', className)}>{prefix}{fmt(shown, dp ?? (fin(v) ? dpFor(v) : undefined))}{suffix}</span>;
}

/** Light / dark preference for the Terminal (light by default) */
export function useTermTheme() {
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('tp.term.theme') || 'light'; } catch { return 'light'; } });
  useEffect(() => { try { localStorage.setItem('tp.term.theme', theme); } catch { /* ignore */ } }, [theme]);
  return [theme, setTheme];
}
/** Read a theme colour (for canvas/WebGL that can't use CSS variables) */
export const cssVar = (el, name, fallback) => { try { return getComputedStyle(el).getPropertyValue(name).trim() || fallback; } catch { return fallback; } };

/** "updated 2 min ago" with a refresh button; data refreshes itself, this shows how fresh it is */
export function Fresh({ at, refreshing, onRefresh }) {
  const now = useNow();
  if (!at) return null;
  const s = Math.max(0, Math.round((now - at) / 1000));
  const ago = s < 60 ? `${s}s` : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.round(s / 3600)} h`;
  return <span className="t-fresh" title="This data refreshes itself while the page is open">{refreshing ? <i className="t-spin" /> : <i className="t-dot on" />}updated {ago} ago{onRefresh && <button onClick={onRefresh} aria-label="Refresh now">↻</button>}</span>;
}
