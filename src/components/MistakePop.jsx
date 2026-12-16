import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Leaf, X } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { instrumentName, inr } from '../lib/india.js';
import { cls } from '../lib/format.js';

/** Pops up right after you log a trade: the mistakes in it, or a "clean trade" well done */
export default function MistakePop() {
  const { mistakeAlert: a, closeMistake, hidePnl } = useApp();
  const nav = useNavigate();
  const clean = a && !a.mistakes.length;
  useEffect(() => {
    if (!a) return undefined;
    try { navigator.vibrate?.(clean ? 20 : [30, 60, 30]); } catch { /* not on iPhone */ }
    const t = setTimeout(closeMistake, clean ? 3500 : 12000);
    return () => clearTimeout(t);
  }, [a?.at]); // eslint-disable-line
  const name = a ? (a.trade.market === 'IN' ? instrumentName(a.trade.india, a.trade.symbol) : a.trade.symbol) : '';
  const pnl = a ? (a.trade.market === 'IN' ? inr(a.trade.pnl, { sign: true }) : `${a.trade.pnl < 0 ? '−' : '+'}$${Math.abs(a.trade.pnl || 0).toLocaleString('en-US')}`) : '';
  const high = a?.mistakes.some((m) => m.level === 'high');
  return (
    <AnimatePresence>
      {a && (
        <motion.div key={a.at} className={cls('mistake-pop glass', clean ? 'clean' : high ? 'high' : 'mid')} role="alert"
          initial={{ y: -90, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -90, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          drag="y" dragConstraints={{ top: 0, bottom: 0 }} onDragEnd={(_, i) => i.offset.y < -30 && closeMistake()}>
          <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
            <span className="mp-ico">{clean ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}</span>
            <div className="grow" style={{ minWidth: 0 }}>
              <b>{clean ? 'Clean trade. Rules kept.' : `${a.mistakes.length} mistake${a.mistakes.length > 1 ? 's' : ''} on ${name}`}</b>
              <span className="muted small" style={{ display: 'block' }}>{name} · {hidePnl?'•••':pnl}</span>
              {!clean && <ul className="mp-list">{a.mistakes.slice(0, 4).map((m) => <li key={m.code} className={m.level}>{m.text}</li>)}</ul>}
            </div>
            <button className="icon-btn ghost-ico" onClick={closeMistake} aria-label="Dismiss"><X size={16} /></button>
          </div>
          {high && <button className="btn sm" style={{ marginTop: 8, width: '100%' }} onClick={() => { closeMistake(); nav('/calm'); }}><Leaf size={14} /> Two minutes in Calm before the next trade</button>}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
