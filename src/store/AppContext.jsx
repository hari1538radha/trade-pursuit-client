import { loadHistory } from '../lib/history.js';
import { DEFAULT_HIDDEN } from '../lib/pages.js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from '../api/index.js';
import { can, canAnyTerminal } from '../lib/access.js';
import { ymd } from '../lib/dates.js';
import { tradeMistakes } from '../lib/mistakes.js';
import { guardStatus } from '../lib/discipline.js';
import { notifyLocalAt } from '../lib/native.js';
import { islandCooldown } from '../lib/island.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [records, setAllTrades] = useState([]);
  const allTrades = useMemo(() => records.filter(t => t.contract?.status !== 'planned'), [records]);
  const [accounts, setAccounts] = useState([]);
  const [mode, setModeState] = useState(() => localStorage.getItem('edgelog.mode') || 'live');
  // Evals / Funded view (top bar). Funded = trades on a funded (master) account.
  const [scope, setScopeState] = useState(() => (localStorage.getItem('tp.scope') === 'funded' ? 'funded' : 'evals'));
  const [toast, setToast] = useState(null);
  const [modal, setModal] = useState(null); // {type, props}
  const [ask, setAsk] = useState(null); // {msg, type, resolve}
  const [hidePnl, setHidePnl] = useState(() => localStorage.getItem('edgelog.hide') === '1');
  // Preserve the theme selected on this device.
  const [theme, setThemeState] = useState(() => localStorage.getItem('edgelog.theme') || 'light');
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#ffffff' : '#101724');
  }, [theme]);
  const setTheme = (t) => { localStorage.setItem('edgelog.theme', t); setThemeState(t); };
  const toggleTheme = () => setTheme(theme === 'light' ? 'dark' : 'light');

  // Usage log (super admin sees it on the Admins page): visits after 30+ min away, sign-ins, pages and key actions
  const logEvent = useCallback((type, feature) => {
    if (!getToken()) return;
    const d = new Date();
    try { localStorage.setItem('tp.lastSeenAt', String(Date.now())); } catch { /* */ }
    api.activity?.log({ type, feature, day: ymd(d), hour: d.getHours() }).catch(() => {});
  }, []);
  const track = useCallback((feature) => logEvent('feature', feature), [logEvent]);
  const notify = useCallback((msg) => { setToast(msg); clearTimeout(window.__t); window.__t = setTimeout(() => setToast(null), 2600); }, []);
  const setMode = (m) => { localStorage.setItem('edgelog.mode', m); setModeState(m); };
  const toggleHide = () => setHidePnl((h) => { localStorage.setItem('edgelog.hide', h ? '0' : '1'); return !h; });

  const loadData = useCallback(async () => {
    const token = getToken();
    const [history, a] = await Promise.all([loadHistory(api.trades.list, () => getToken() === token), api.accounts.list()]);
    if (getToken() !== token) return;
    setAllTrades(history);
    setAccounts(a.accounts);
  }, []);

  // Stay signed in: the session token is kept in this browser until you sign out.
  // Only a real "not signed in" answer (401) clears it; a sleeping or unreachable server is retried.
  const [waking, setWaking] = useState(false);
  useEffect(() => {
    let stop = false;
    (async () => {
      if (!getToken()) return setBooting(false);
      for (let attempt = 0; attempt < 12 && !stop; attempt++) {
        try {
          const { user } = await api.auth.me();
          setUser(user);
          try { localStorage.setItem('tp.lastUser', user.username); } catch { /* */ }
          await loadData();
          break;
        } catch (e) {
          if (e.status === 401 || e.status === 403) { setToken(null); break; }
          setWaking(true); // server asleep (Render free plan) or offline: wait and try again
          await new Promise((r) => setTimeout(r, Math.min(2000 + attempt * 1500, 8000)));
        }
      }
      setWaking(false);
      setBooting(false);
    })();
    return () => { stop = true; };
  }, [loadData]);

  const signIn = async (kind, creds) => {
    const { token, user } = await api.auth[kind](creds);
    setToken(token);
    logEvent('signin');
    try { localStorage.setItem('tp.lastUser', user.username); } catch { /* */ }
    setUser(user);
    await loadData();
  };
  const signInToken = async (token) => {
    setToken(token);
    const { user } = await api.auth.me();
    setUser(user);
    await loadData();
  };
  const signOut = () => { setToken(null); setUser(null); setAllTrades([]); setAccounts([]); };

  const updateUser = async (patch) => { const { user } = await api.auth.update(patch); const fresh = { ...user, settings: { ...(user.settings || {}) } }; setUser(fresh); return fresh; };

  useEffect(() => {
    if (!user) return undefined;
    const maybeVisit = () => {
      const last = Number(localStorage.getItem('tp.lastSeenAt')) || 0;
      if (Date.now() - last > 30 * 60e3) logEvent('visit'); else localStorage.setItem('tp.lastSeenAt', String(Date.now()));
    };
    maybeVisit();
    const onShow = () => document.visibilityState === 'visible' && maybeVisit();
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [user?.username, logEvent]); // eslint-disable-line react-hooks/exhaustive-deps

  // The view follows the account (same on every device); the switch saves it there
  useEffect(() => {
    const s = user?.settings?.scope;
    if (s === 'evals' || s === 'funded') { localStorage.setItem('tp.scope', s); setScopeState(s); }
  }, [user?.username]); // eslint-disable-line react-hooks/exhaustive-deps
  const setScope = (s) => {
    localStorage.setItem('tp.scope', s); setScopeState(s);
    api.auth.update({ settings: { scope: s } }).catch(() => {});
  };

  // Live mistakes: checked the moment a new trade is saved, shown as a pop-up
  const [mistakeAlert, setMistakeAlert] = useState(null);
  const afterSave = (trade, list) => {
    const same = list.filter((t) => (t.market || 'GLOBAL') === (trade.market || 'GLOBAL') && (t.mode || 'live') === (trade.mode || 'live'));
    setMistakeAlert({ trade, mistakes: tradeMistakes(trade, same, user?.settings), at: Date.now() });
    // A cool-down just started: say when it ends (push / phone) and show it on the Dynamic Island
    const g = guardStatus(same, user?.settings, trade.market || 'GLOBAL');
    if (g.state === 'cooldown' && g.until) {
      const body = `${g.streak} losses in a row. Breathe, re-read your plan. Only A+ setups from here.`;
      api.push?.later?.({ at: g.until.toISOString(), title: '⏳ Cool-down over', body, url: '/today', key: 'cooldown' }).catch(() => {});
      notifyLocalAt('cooldown', g.until, '⏳ Cool-down over', body).catch(() => {});
      islandCooldown(g.until, g.streak, trade.market).catch(() => {});
    }
  };
  const saveContract = async (data, id) => {
    const { trade } = await api.trades.saveContract({ ...data, mode }, id);
    setAllTrades(rows => id ? rows.map(t => t.id === id ? trade : t) : [trade,...rows]);
    if (trade.contract.status === 'closed' && (!id || !allTrades.some(t => t.id === id))) {
      afterSave(trade, [trade, ...allTrades]);
    }
    return trade;
  };
  const saveTrade = async (data, id) => {
    if (id) {
      const { trade } = await api.trades.update(id, data);
      setAllTrades((ts) => ts.map((t) => (t.id === id ? trade : t)));
      return trade;
    }
    const { trade } = await api.trades.create({ mode, ...data });
    setAllTrades((ts) => [trade, ...ts]);
    afterSave(trade, [trade, ...allTrades]);
    return trade;
  };
  const deleteTrade = async (id) => { await api.trades.remove(id); setAllTrades((ts) => ts.filter((t) => t.id !== id)); };
  const importTrades = async (rows) => { await api.trades.bulk(rows.map((r) => ({ mode, ...r }))); await loadData(); };

  const addAccounts = async (data) => { const { accounts: a } = await api.accounts.create(data); setAccounts((x) => [...x, ...a]); return a; };
  const updateAccount = async (id, data) => { const { account } = await api.accounts.update(id, data); setAccounts((x) => x.map((a) => (a.id === id ? account : a))); };
  const removeAccount = async (id) => { await api.accounts.remove(id); setAccounts((x) => x.filter((a) => a.id !== id)); await loadData(); };

  // The USD journal (prop firms, CFDs, futures) and the Indian markets journal (₹) are kept apart
  const trades = useMemo(() => allTrades.filter((t) => (t.mode || 'live') === mode && (t.market || 'GLOBAL') === 'GLOBAL'), [allTrades, mode]);
  const indiaTrades = useMemo(() => allTrades.filter((t) => (t.mode || 'live') === mode && t.market === 'IN'), [allTrades, mode]);
  const usTrades = useMemo(() => allTrades.filter(t => t.mode === mode && t.market === 'US'), [allTrades,mode]);
  const contractPlans = useMemo(() => records.filter(t => t.mode === mode && t.contract?.status === 'planned'), [records,mode]);
  const hiddenPages = useMemo(() => new Set(user?.settings?.hiddenPages ?? DEFAULT_HIDDEN), [user?.settings?.hiddenPages]);
  // Evals view: trades not on a funded account (evals, personal, no account). Funded view: trades on a funded account.
  // A trade copied to both kinds shows in both; "No trade day" entries show in both.
  const fundedIds = useMemo(() => new Set(accounts.filter((a) => a.kind === 'funded').map((a) => a.id)), [accounts]);
  const inScope = useCallback((t, sc) => {
    if (t.noTrade) return true;
    const ids = t.accounts || [];
    return sc === 'funded' ? ids.some((x) => fundedIds.has(x)) : !ids.length || ids.some((x) => !fundedIds.has(x));
  }, [fundedIds]);
  const scoped = useMemo(() => trades.filter((t) => inScope(t, scope)), [trades, scope, inScope]);
  const scopeAccounts = useMemo(() => accounts.filter((a) => (scope === 'funded' ? a.kind === 'funded' : a.kind !== 'funded')), [accounts, scope]);

  const value = {
    api, user, booting, waking, theme, setTheme, toggleTheme, trades, indiaTrades, usTrades, contractPlans, saveContract, hiddenPages, allTrades, accounts, mode, setMode, hidePnl, toggleHide,
    scope, setScope, scoped, inScope, fundedIds, scopeAccounts, track, usdInr: user?.settings?.finance?.usdInr || 94.4,
    signIn, signInToken, signOut, updateUser, loadData, saveTrade, deleteTrade, importTrades,
    addAccounts, updateAccount, removeAccount, notify, toast, modal, mistakeAlert, closeMistake: () => setMistakeAlert(null),
    openModal: (type, props = {}) => setModal({ type, props }), closeModal: () => setModal(null),
    ask, confirmAsk: (msg, type) => new Promise((resolve) => setAsk({ msg, type, resolve })), closeAsk: (v) => { ask?.resolve(v); setAsk(null); },
    settings: user?.settings || {}, breakEven: user?.settings?.breakEven || 0,
    isAdmin: user?.role === 'admin' || user?.role === 'superadmin',
    isSuper: user?.role === 'superadmin',
    can: (key) => can(user, key),
    canTerminal: canAnyTerminal(user),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
