import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck, X, AlertTriangle, Leaf } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../store/AppContext.jsx';
import { mistakeFeed, MISTAKE_LABEL } from '../lib/mistakes.js';
import { instrumentName, inr } from '../lib/india.js';
import { today } from '../lib/dates.js';
import { cls } from '../lib/format.js';

const usd = (n) => `${n < 0 ? '−' : '+'}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
const pnlOf = (t) => (t.market === 'IN' ? inr(t.pnl, { sign: true }) : usd(t.pnl || 0));
const weekResult = (w, hide) => (w.market === 'GLOBAL' ? 'Global' : w.market) + (hide ? '' : ' · ' + pnlOf({market:w.market,pnl:w.cost}));
const nameOf = (t) => (t.market === 'IN' ? instrumentName(t.india, t.symbol) : t.symbol || 'Trade');
const timeOf = (at) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Today's and this week's mistakes, updated the moment you log a trade */
export function useMistakes() {
  const { allTrades, mode, settings } = useApp();
  const [day, setDay] = useState(today());
  useEffect(() => { const t = setInterval(() => setDay(today()), 60_000); return () => clearInterval(t); }, []);
  return useMemo(() => mistakeFeed(allTrades.filter((t) => (t.mode || 'live') === mode), settings, day), [allTrades, mode, settings, day]);
}

/**
 * Live strip at the bottom of the screen: every mistake today as it happens, then this week's repeats.
 * Tap it for the full list.
 */
export default function WeekTicker() {
  const {hidePnl} = useApp();
  const feed = useMistakes();
  const [open, setOpen] = useState(false);
  const items = [
    ...feed.today.map((m) => ({ key: `t${m.trade.id}${m.code}`, hot: true, main: m.text, sub: `${nameOf(m.trade)} · ${timeOf(m.at)}` })),
    ...feed.week.slice(0, 6).map((w) => ({ key: `w${w.key}`, main: `${MISTAKE_LABEL[w.code]} ×${w.n}`, sub: `this week · ${weekResult(w, hidePnl)}` })),
  ];
  if (!items.length) return <div className="wk-ticker empty-tick"><ShieldCheck size={14} /> <span className="live-dot ok" /> Live · no mistakes this week. Keep it clean.</div>;
  const strip = items.map((x) => <span key={x.key} className={cls('wk-item', x.hot && 'hot')}><b>{x.main}</b><span className="wk-why"> · {x.sub}</span></span>);
  return (
    <>
      <button className="wk-ticker" onClick={() => setOpen(true)} aria-label="Open live mistakes">
        <span className="wk-label"><span className="live-dot" /> LIVE <span className="wk-label-text">· {feed.today.length ? `${feed.today.length} today` : 'this week'}</span></span>
        <span className="wk-track"><span className="wk-run" style={{ animationDuration: `${Math.max(24, items.length * 9)}s` }}>{strip}{strip}</span></span>
      </button>
      <MistakesSheet open={open} onClose={() => setOpen(false)} feed={feed} />
    </>
  );
}

function MistakesSheet({ open, onClose, feed }) {
  const {hidePnl} = useApp();
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="overlay snooze-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div className="snooze-sheet glass mistakes-sheet" role="dialog" aria-label="Live mistakes" initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grab" />
            <div className="row between"><h3 style={{ margin: 0, fontWeight: 400 }}><span className="live-dot" /> Live mistakes</h3><button className="icon-btn ghost-ico" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
            <div className="label" style={{ marginTop: 12 }}>Today</div>
            {feed.today.length ? feed.today.map((m) => (
              <div key={`${m.trade.id}${m.code}`} className={cls('mistake-row', m.level)}>
                <AlertTriangle size={15} />
                <span className="grow" style={{ minWidth: 0 }}><b>{m.text}</b><span className="muted small" style={{ display: 'block' }}>{nameOf(m.trade)} · {timeOf(m.at)} · {hidePnl?'•••':pnlOf(m.trade)}</span></span>
              </div>
            )) : <p className="muted small">Nothing today. That is the job.</p>}
            <div className="label" style={{ marginTop: 14 }}>Last 7 days</div>
            {feed.week.length ? feed.week.map((w) => (
              <div key={w.key} className="mistake-row week">
                <span className="mk-n">{w.n}×</span>
                <span className="grow">{MISTAKE_LABEL[w.code]}</span>
                <span className={cls('mono small', w.cost < 0 ? 'neg' : 'muted')}>{weekResult(w, hidePnl)}</span>
              </div>
            )) : <p className="muted small">A clean week.</p>}
            <Link to="/discipline" className="btn" style={{ width: '100%', marginTop: 12 }} onClick={onClose}><Leaf size={15} /> Revenge & tilt check</Link>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
