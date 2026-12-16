import firmsCatalog from '@shared/firms.json';
import { fetchNewsDirect, lastNews } from './news.js';

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') + '/api';
const TOKEN_KEY = 'edgelog.token';
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

async function req(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(getToken() && { Authorization: `Bearer ${getToken()}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.error ? `${data.error}${data.details?.reason ? ` (${data.details.reason})` : ''}` : `Request failed (${res.status})`);
    e.status = res.status;
    throw e;
  }
  return data;
}

/**
 * Read a server-sent event stream with fetch (so the auth header goes along), reconnecting
 * with back-off. Returns a function that closes it.
 */
function openStream(path, onEvent, onState = () => {}) {
  let ctl = null, closed = false, delay = 2000, timer = null;
  const run = async () => {
    if (closed) return;
    ctl = new AbortController();
    onState('connecting');
    try {
      const res = await fetch(BASE + path, { headers: { Accept: 'text/event-stream', ...(getToken() && { Authorization: `Bearer ${getToken()}` }) }, signal: ctl.signal });
      if (!res.ok || !res.body) throw Object.assign(new Error(`stream ${res.status}`), { status: res.status });
      onState('live'); delay = 2000;
      const reader = res.body.getReader(), dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let k;
        while ((k = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, k); buf = buf.slice(k + 2);
          let ev = 'message', data = '';
          for (const line of chunk.split('\n')) { if (line.startsWith('event:')) ev = line.slice(6).trim(); else if (line.startsWith('data:')) data += line.slice(5).trim(); }
          if (data) { try { onEvent(ev, JSON.parse(data)); } catch { /* bad frame */ } }
        }
      }
    } catch (e) {
      if (closed) return;
      if (e.status === 401 || e.status === 403) { onState('denied'); return; }
    }
    if (closed) return;
    onState('reconnecting');
    timer = setTimeout(run, delay); delay = Math.min(30000, delay * 2);
  };
  run();
  return () => { closed = true; clearTimeout(timer); ctl?.abort(); onState('closed'); };
}

/** Ping the API on load so a sleeping free Render instance starts waking right away. */
export const warmUp = () => fetch(BASE + '/health').catch(() => {});

const qs = (o = {}) => { const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v != null && v !== '')); return p.toString() ? `?${p}` : ''; };

export const httpApi = {
  demo: false,
  auth: {
    register: (b) => req('POST', '/auth/register', b),
    login: (b) => req('POST', '/auth/login', b),
    me: () => req('GET', '/auth/me'),
    update: (b) => req('PATCH', '/auth/me', b),
    password: (b) => req('POST', '/auth/password', b),
    deleteHistory: () => req('DELETE', '/auth/history'),
    deleteAccount: (b) => req('DELETE', '/auth/me', b),
  },
  trades: {
    list: (p) => req('GET', `/trades${qs(p)}`),
    saveContract: (data, id) => id ? req('PUT', '/trades/contracts/' + id, data) : req('POST', '/trades/contracts', data),
    create: (b) => req('POST', '/trades', b),
    bulk: (trades) => req('POST', '/trades/bulk', { trades }),
    update: (id, b) => req('PUT', `/trades/${id}`, b),
    remove: (id) => req('DELETE', `/trades/${id}`),
  },
  accounts: {
    list: () => req('GET', '/accounts'),
    create: (b) => req('POST', '/accounts', b),
    update: (id, b) => req('PUT', `/accounts/${id}`, b),
    remove: (id) => req('DELETE', `/accounts/${id}`),
  },
  plans: {
    get: (d) => req('GET', `/plans/${d}`),
    put: (d, b) => req('PUT', `/plans/${d}`, b),
    list: (p) => req('GET', `/plans${qs(p)}`),
    share: (d, userIds) => req('POST', `/plans/${d}/share`, { userIds }),
    shared: (date) => req('GET', `/plans/shared${qs({ date })}`),
  },
  friends: {
    list: () => req('GET', '/friends'),
    request: (username) => req('POST', '/friends', { username }),
    accept: (id) => req('POST', `/friends/${id}/accept`),
    remove: (id) => req('DELETE', `/friends/${id}`),
  },
  // Server first (shared cache); if it can't reach the feed, try from the browser, then the last copy we saw.
  async news(week = 'thisweek') {
    try {
      const out = await req('GET', `/news${qs({ week })}`);
      try { localStorage.setItem(`tp.news.${week}`, JSON.stringify(out)); } catch { /* storage full */ }
      return out;
    } catch (serverErr) {
      try { return await fetchNewsDirect(week); } catch { /* fall through */ }
      const last = lastNews(week);
      if (last) return last;
      throw serverErr;
    }
  },
  posts: {
    list: (p) => req('GET', `/posts${qs(p)}`),
    create: (b) => req('POST', '/posts', b),
    like: (id) => req('POST', `/posts/${id}/like`),
    remove: (id) => req('DELETE', `/posts/${id}`),
  },
  admin: {
    users: () => req('GET', '/admin/users'),
    user: (id) => req('GET', `/admin/users/${id}`),
    setRole: (id, role) => req('PATCH', `/admin/users/${id}/access`, { role }),
    setAccess: (id, b) => req('PATCH', `/admin/users/${id}/access`, b),
    catalog: () => req('GET', '/admin/access/catalog'),
    reviewCopies: () => req('GET', '/admin/review-copies'),
    removeReviewCopies: () => req('DELETE', '/admin/review-copies'),
  },
  markets: {
    range: (symbols) => req('GET', `/markets/range${qs({ symbols: symbols.join(',') })}`),
    goldbach: (symbol, interval) => req('GET', `/markets/goldbach${qs({ symbol, interval })}`),
    bars: (symbol) => req('GET', `/markets/bars${qs({ symbol })}`),
    macro: () => req('GET', '/markets/macro'),
  },
  terminal: {
    snapshot: () => req('GET', '/terminal/snapshot'),
    history: (symbols, years) => req('GET', `/terminal/history${qs({ symbols: symbols.join(','), years })}`),
    macro: () => req('GET', '/terminal/macro'),
    cot: () => req('GET', '/terminal/cot'),
    breadth: (basket) => req('GET', `/terminal/breadth${qs({ basket })}`),
    equity: (symbol) => req('GET', `/terminal/equity${qs({ symbol })}`),
    calendar: () => req('GET', '/terminal/calendar'),
    bars: (symbol, interval = '1d', years) => req('GET', `/terminal/bars${qs({ symbol, interval, years })}`),
    universe: () => req('GET', '/terminal/universe'),
    fxstrength: (day) => req('GET', `/terminal/fxstrength${qs({ day })}`),
    fxdays: () => req('GET', '/terminal/fxstrength/days'),
    search: (q) => req('GET', `/terminal/search${qs({ q })}`),
    quotes: (symbols) => req('GET', `/terminal/quotes${qs({ symbols: symbols.join(',') })}`),
    stream: (onEvent, onState) => openStream('/terminal/stream', onEvent, onState),
  },
  activity: {
    log: (b) => req('POST', '/activity', b),
    summary: (days) => req('GET', `/activity/summary${qs({ days })}`),
  },
  leaderboard: { get: (q = {}) => req('GET', `/leaderboard${qs(q)}`) },
  // Admin's own tracking: money, prop-firm payouts, lifestyle
  personal: {
    list: (kind, q = {}) => req('GET', `/me/${kind}${qs(q)}`),
    create: (kind, b) => req('POST', `/me/${kind}`, b),
    update: (kind, id, b) => req('PUT', `/me/${kind}/${id}`, b),
    remove: (kind, id) => req('DELETE', `/me/${kind}/${id}`),
    importProps: (b) => req('POST', '/me/props/import', b),
    importReview: () => req('POST', '/me/props/import-review'),
    days: (from) => req('GET', `/me/life/days${qs({ from })}`),
    saveDay: (date, b) => req('PUT', `/me/life/days/${date}`, b),
    challengeDay: (id, date, b) => req('PUT', `/me/life/challenges/${id}/days/${date}`, b),
    foodAi: (b) => req('POST', '/me/life/food-ai', b),
    aiReview: (b) => req('POST', '/me/life/ai-review', b),
    aiStatus: () => req('GET', '/me/life/ai-status'),
  },
  push: {
    key: () => req('GET', '/push/key'),
    subscribe: (b) => req('POST', '/push/subscribe', b),
    unsubscribe: (b) => req('POST', '/push/unsubscribe', b),
    test: () => req('POST', '/push/test'),
    snooze: (id, minutes) => req('POST', '/push/snooze', { id, minutes }),
    later: (b) => req('POST', '/push/later', b),
    cancelLater: (key) => req('POST', '/push/later/cancel', { key }),
  },
  notes: {
    list: () => req('GET', '/notes'),
    create: (b) => req('POST', '/notes', b),
    update: (id, b) => req('PUT', `/notes/${id}`, b),
    remove: (id) => req('DELETE', `/notes/${id}`),
  },
  quiz: { list: () => req('GET', '/quiz'), save: (b) => req('POST', '/quiz', b) },
  options: {
    // body: { cookie, underlying, expiry, atm, debug }  (cookie = your own Sensibull session)
    chain: (body) => req('POST', '/options/chain', body),
    history: (key, expiry) => req('GET', `/options/history${qs({ key, expiry })}`),
    ticks: (key, expiry, since, bucket) => req('GET', `/options/ticks${qs({ key, expiry, since, bucket })}`),
    live: (key, expiry) => req('GET', `/options/live${qs({ key, expiry })}`),
    strikeSeries: (key, expiry, strikes, since) => req('GET', `/options/strike-series${qs({ key, expiry, strikes: strikes.join(','), since })}`),
    recorders: () => req('GET', '/options/recorders'),
    saveRecorder: (body) => req('PUT', '/options/recorders', body),
    removeRecorder: (underlying) => req('DELETE', `/options/recorders/${encodeURIComponent(underlying)}`),
    removeAllRecorders: () => req('DELETE', '/options/recorders'),
  },
  stocks: {
    status: () => req('GET', '/stocks/status'),
    refresh: () => req('POST', '/stocks/refresh'),
    setups: () => req('GET', '/stocks/setups'),
    scan: (p) => req('GET', `/stocks/scan${qs(p)}`),
    search: (q) => req('GET', `/stocks/search${qs({ q })}`),
    detail: (sym) => req('GET', `/stocks/${encodeURIComponent(sym)}`),
  },
  watchlist: {
    list: () => req('GET', '/watchlist'),
    add: (b) => req('POST', '/watchlist', b),
    update: (id, b) => req('PUT', `/watchlist/${id}`, b),
    remove: (id) => req('DELETE', `/watchlist/${id}`),
  },
  firms: async () => firmsCatalog,
};
