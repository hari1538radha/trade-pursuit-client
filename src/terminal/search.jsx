import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { useTerminal } from './live.jsx';
import { cx } from './ui.jsx';

/** Search every market (stocks, ETFs, indices, futures, currencies, crypto) as you type */
export function useSymbolSearch(q, delay = 250) {
  const { api } = useTerminal();
  const [res, setRes] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setRes([]); return undefined; }
    let live = true;
    const id = setTimeout(() => { setBusy(true); api.terminal.search(t).then((r) => live && setRes(r.results || []), () => live && setRes([])).finally(() => live && setBusy(false)); }, delay);
    return () => { live = false; clearTimeout(id); };
  }, [q, api, delay]);
  return { results: res, busy };
}

/** An input that suggests matching symbols; onPick(symbol, name) */
export function SymbolInput({ onPick, placeholder = 'Search any market: Apple, TATASTEEL, gold, EURUSD…', width = 280, autoFocus }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const { results, busy } = useSymbolSearch(q);
  const box = useRef(null);
  const pick = (r) => { onPick(r.s, r.n); setQ(''); setOpen(false); };
  const submit = (e) => {
    e.preventDefault();
    if (results[hi]) pick(results[hi]);
    else if (/^[A-Za-z0-9^.\-=&_]{1,25}$/.test(q.trim())) { onPick(q.trim().toUpperCase()); setQ(''); }
  };
  return (
    <form className="t-sym" ref={box} onSubmit={submit} style={{ width }}>
      <Search size={13} />
      <input value={q} autoFocus={autoFocus} placeholder={placeholder} onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(results.length - 1, h + 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); } }} spellCheck={false} />
      {busy && <i className="t-spin" />}
      {open && results.length > 0 && <div className="t-sug">{results.map((r, i) => <button type="button" key={r.s} className={cx(i === hi && 'on')} onMouseDown={(e) => { e.preventDefault(); pick(r); }}><b>{r.s}</b><span>{r.n}</span><em>{r.type}{r.ex ? ` · ${r.ex}` : ''}</em></button>)}</div>}
    </form>
  );
}
