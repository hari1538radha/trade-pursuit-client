import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../store/AppContext.jsx';

const Ctx = createContext(null);
const Clock = createContext(Date.now());

/** One live connection for the whole Terminal: quotes, headlines, status, and a 1-second clock */
export function TerminalProvider({ children }) {
  const { api } = useApp();
  const quotes = useRef(new Map());
  const [version, setVersion] = useState(0);
  const [news, setNews] = useState([]);
  const [conn, setConn] = useState('connecting');
  const [status, setStatus] = useState(null);
  const [lastEvent, setLastEvent] = useState(null);
  const [now, setNow] = useState(Date.now());
  const cache = useRef(new Map());
  const nav = useNavigate();
  const go = useCallback((f, a) => nav(`/terminal/${f.toLowerCase()}${a ? `/${encodeURIComponent(a)}` : ''}`), [nav]);
  const [drawer, setDrawer] = useState(null);
  const openChart = useCallback((symbol, name) => setDrawer({ symbol, name }), []);
  const openSeries = useCallback((id, series) => setDrawer({ id, series, name: series.name, unit: series.unit, show: series.show }), []);
  const closeDrawer = useCallback(() => setDrawer(null), []);

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const merge = (list) => {
      for (const q of list) {
        const prev = quotes.current.get(q.s);
        quotes.current.set(q.s, { ...q, dir: prev && q.p !== prev.p ? Math.sign(q.p - prev.p) : prev?.dir || 0, changedAt: prev && q.p !== prev.p ? Date.now() : prev?.changedAt || 0 });
      }
      setVersion((v) => v + 1);
    };
    const close = api.terminal.stream((ev, data) => {
      setLastEvent(Date.now());
      if (ev === 'hello') { merge(data.quotes || []); setNews(data.headlines || []); setStatus(data.status || null); }
      else if (ev === 'quotes') merge(data);
      else if (ev === 'news') setNews((cur) => { const seen = new Set(cur.map((h) => h.title)); return [...data.filter((h) => !seen.has(h.title)).map((h) => ({ ...h, fresh: Date.now() })), ...cur].slice(0, 400); });
      else if (ev === 'status') setStatus(data);
    }, setConn);
    return close;
  }, [api]);

  /** Load a dataset once and share it between modules (refreshed after `ttl` ms). A failed refresh keeps the last good data. */
  const load = useCallback((key, fn, ttl = 10 * 60e3) => {
    const hit = cache.current.get(key);
    if (hit && (hit.promise || Date.now() - hit.at < ttl)) return hit.promise || Promise.resolve(hit.data);
    const promise = fn().then((data) => { cache.current.set(key, { at: Date.now(), data }); return data; }, (e) => {
      if (hit?.data !== undefined) cache.current.set(key, { at: hit.at, data: hit.data, failedAt: Date.now() }); else cache.current.delete(key);
      throw e;
    });
    cache.current.set(key, { ...hit, promise });
    return promise;
  }, []);
  const peek = useCallback((key) => cache.current.get(key)?.data, []);
  const ageOf = useCallback((key) => { const h = cache.current.get(key); return h?.at ? Date.now() - h.at : Infinity; }, []);
  const atOf = useCallback((key) => cache.current.get(key)?.at || null, []);
  const drop = useCallback((key) => cache.current.delete(key), []);

  const value = useMemo(() => ({ quotes: quotes.current, version, news, conn, status, lastEvent, load, peek, drop, ageOf, atOf, api, demo: !!api.demo, go, drawer, openChart, openSeries, closeDrawer }), [version, news, conn, status, lastEvent, load, peek, drop, ageOf, atOf, api, go, drawer, openChart, openSeries, closeDrawer]);
  return <Ctx.Provider value={value}><Clock.Provider value={now}>{children}</Clock.Provider></Ctx.Provider>;
}

export const useTerminal = () => useContext(Ctx);
export const useNow = () => useContext(Clock);
export const useQuote = (s) => { const t = useTerminal(); return t.quotes.get(s); };

/**
 * Lazy dataset with loading / error state, shared through the provider cache.
 * While the screen is open it refreshes itself whenever the data is older than `ttl`
 * (checked every 30 s and when you come back to the tab), so no manual reload is needed.
 */
export function useDataset(key, fn, { ttl = 10 * 60e3, deps = [], refresh = true } = {}) {
  const t = useTerminal();
  const [state, setState] = useState(() => ({ data: key ? t.peek(key) : null, error: null, loading: key ? !t.peek(key) : false, refreshing: false, at: key ? t.atOf(key) : null }));
  const fnRef = useRef(fn); fnRef.current = fn;
  const reload = useCallback((force = false, quiet = false) => {
    if (!key) return;
    if (force) t.drop(key);
    setState((s) => (quiet && s.data ? { ...s, refreshing: true } : { ...s, loading: true, error: null }));
    t.load(key, () => fnRef.current(), ttl).then(
      (data) => setState({ data, error: null, loading: false, refreshing: false, at: t.atOf(key) }),
      (e) => setState((s) => ({ ...s, error: e.message, loading: false, refreshing: false })),
    );
  }, [key, ...deps]); // eslint-disable-line
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    if (!key || !refresh || !ttl) return undefined;
    const tick = () => { if (!document.hidden && t.ageOf(key) >= ttl) reload(false, true); };
    const id = setInterval(tick, Math.min(30e3, ttl));
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, [key, ttl, refresh, reload]); // eslint-disable-line
  return { ...state, reload };
}
