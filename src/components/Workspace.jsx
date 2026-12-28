import { studies } from '../quant/catalog.js';
import PageDownload from './PageDownload.jsx';
import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronsLeft,
  ChevronsRight,
  Command,
  LayoutDashboard,
  Monitor,
  PanelsTopLeft,
  PanelRight,
  Plus,
  Search,
  Settings,
  Star,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { initials } from '../lib/format.js';
import { NAV, MARKET_TOOLS, pageByPath } from '../lib/pages.js';
import { Logo, Seg } from './ui.jsx';
import { ScopeSwitch } from './Scope.jsx';

const groups = [
 ['Trading', ['dashboard','today','journal','derivatives','progress','quant','analytics']],
 ['Accounts', ['propfirm','payouts','money']],
 ['Research', ['markets','terminal','strategy','discipline']],
 ['Personal', ['notes','todos','lifestyle','body','calm','quiz','leaderboard']],
 ['Profile & access', ['profile','traders','access']],
];

function usePreference(key, fallback) {
  const [value, set] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(fallback) ? Array.isArray(v) : typeof v === 'boolean') return v;
    } catch {
      /* storage can be disabled */
    }
    return fallback;
  });
  return [
    value,
    (v) => {
      set(v);
      try {
        localStorage.setItem(key, JSON.stringify(v));
      } catch {
        /* session only */
      }
    },
  ];
}

export function Workspace({ panel, setPanel, editing, setEditing, children }) {
  const { user, api, hiddenPages, mode, setMode, openModal, can, canTerminal, isSuper } = useApp();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [compact, setCompact] = usePreference('tp.compactNav', false);
  const [pins, setPins] = usePreference('tp.pins.' + user.id, []);
  const [query, setQuery] = useState('');
  const search = useRef(null);
  const routes = NAV.filter(
    (n) => !hiddenPages.has(n.key) && (!n.perm || (n.perm === 'super' ? isSuper : can(n.perm))),
  );
  if (canTerminal) routes.push({ key: 'terminal', to: '/terminal', label: 'Terminal', icon: Monitor });
  const pages = [...routes, { key: 'pages', to: '/pages', label: 'My pages', icon: PanelsTopLeft }];
  const lab = routes.find(n => n.key === 'quant');
  const extra = lab && query.trim() ? studies.map(p=>({ ...lab, to:p.to, label:p.title, hint:p.hint })) : [];
  const results = [...pages,...extra].filter((n) =>
    (n.label + ' ' + (n.hint || '')).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const show = () => {
    setQuery('');
    search.current.showModal();
    search.current.querySelector('input').focus();
  };
  useEffect(() => {
    const key = (e) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('.overlay,dialog[open]')
      ) {
        e.preventDefault();
        show();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const active = pageByPath(pathname);
  const title = active?.label || (pathname === '/pages' ? 'My pages' : 'Workspace');
  useEffect(() => {
    document.title = title + ' · Trade Pursuit';
  }, [title]);
  const canPin = active && !MARKET_TOOLS.includes(active.key) && active.key !== 'india';
  const pinned = canPin && pins.includes(active.key);
  const sections = [
    ['Pinned', pins.filter(k => !MARKET_TOOLS.includes(k) && k !== 'india')],
    ...groups.map(([label, keys]) => [label, keys.filter((k) => !pins.includes(k))]),
  ];
  const set = (name) => setPanel(panel === name ? null : name);
  const navLink = ({ to, key, icon: Icon, label, end }) => (
    <NavLink key={key} to={to} end={end} aria-label={label} className="tp-link" title={label}>
      <Icon size={17} strokeWidth={1.8} />
      <span>{label}</span>
    </NavLink>
  );
  return (
    <>
      <aside className={'tp-side' + (compact ? ' compact' : '')}>
        <NavLink to="/" className="tp-brand">
          <Logo size={32} />
          <span>Trade Pursuit</span>
        </NavLink>
        <button className="tp-find" onClick={show} aria-label="Find a page">
          <Search size={16} />
          <span>Find a page</span>
          <kbd>
            <Command size={11} /> K
          </kbd>
        </button>
        <nav aria-label="Workspace pages">
          {sections.map(([label, keys]) => {
            const links = keys.map((k) => routes.find((n) => n.key === k)).filter(Boolean);
            return (
              links.length > 0 && (
                <section key={label}>
                  <h3>{label}</h3>
                  {links.map(navLink)}
                </section>
              )
            );
          })}
        </nav>
        <div className="tp-tail">
          {navLink(pages.at(-1))}
          <button
            className="tp-link"
            onClick={() => setCompact(!compact)}
            title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {compact ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
            <span>Collapse</span>
          </button>
        </div>
      </aside>
      <header className="tp-toolbar">
        <div className="tp-page-name">
          <span>{title}</span>
          {canPin && (
            <button
              aria-label={pinned ? 'Unpin page' : 'Pin page'}
              title={pinned ? 'Unpin page' : 'Pin page'}
              aria-pressed={pinned}
              onClick={() => setPins(pinned ? pins.filter((k) => k !== active.key) : [...pins, active.key])}
            >
              <Star size={15} fill={pinned ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
        {api.demo && <span className="tag">Demo</span>}
        <div className="grow" />
        <Seg
          options={[
            { value: 'live', label: 'Live' },
            { value: 'paper', label: 'Paper' },
          ]}
          value={mode}
          onChange={setMode}
        />
        {!['derivatives','india','markets','progress','quant'].includes(active?.key) && <ScopeSwitch />}
        <div className="tp-tools">
          <button
            title="Accounts and guardrails"
            aria-label="Accounts and guardrails"
            aria-pressed={panel === 'accounts'}
            onClick={() => set('accounts')}
          >
            <Wallet size={18} />
          </button>
          <button
            title="Plan and checklist"
            aria-label="Plan and checklist"
            aria-pressed={panel === 'plan'}
            onClick={() => set('plan')}
          >
            <PanelRight size={18} />
          </button>
          {active?.key !== 'quant' && <button
            title="Edit layout"
            aria-label="Edit layout"
            aria-pressed={editing}
            onClick={() => setEditing(!editing)}
          >
            <LayoutDashboard size={18} />
          </button>}
          <PageDownload name={title} />
          {children}
          <button onClick={() => openModal('settings')} title="Settings">
            <Settings size={18} />
          </button>
        </div>
        {active?.key !== 'derivatives' && <button className="btn primary sm tp-log"  onClick={() => openModal('quick')} title="Quick log (Q)">
          <Plus size={16} /> Quick log
        </button>}
        <button
          className="avatar"
          onClick={() => navigate('/profile')}
          title={user.displayName}
          aria-label="My profile"
        >
          {initials(user.displayName)}
        </button>
      </header>
      <dialog
        className="tp-command"
        ref={search}
        aria-label="Find a page"
        onClick={(e) => {
          if (e.target === search.current) search.current.close();
        }}
      >
        <div className="row">
          <Search size={20} />
          <input
            value={query}
            placeholder="Search for a page…"
            aria-label="Search pages"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results.length) {
                search.current.close();
                navigate(results[0].to);
              }
            }}
          />
          <button aria-label="Close" onClick={() => search.current.close()}>
            <X size={18} />
          </button>
        </div>
        <div className="tp-results">
          {results.length ? (
            results.map(({ to, label, icon: Icon }) => (
              <button
                key={to}
                onClick={() => {
                  search.current.close();
                  navigate(to);
                }}
              >
                <Icon size={18} />
                {label}
                <ArrowUpRight size={15} />
              </button>
            ))
          ) : (
            <p>No matching page</p>
          )}
        </div>
      </dialog>
    </>
  );
}
