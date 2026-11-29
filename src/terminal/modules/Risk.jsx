import { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useTerminal, useDataset } from '../live.jsx';
import { Panel, Info, Chg, fmt, fmtBig, cx } from '../ui.jsx';
import { logRets, sd, ols, align } from '../calc.js';

// point value = money per 1.0 price move per unit
const INSTR = [
  ['stock', 'Stock / ETF (per share)', 1, 'shares'], ['xau', 'XAUUSD CFD (1 lot = 100 oz)', 100, 'lots'], ['gc', 'Gold futures GC ($100/pt)', 100, 'contracts'], ['mgc', 'Micro gold MGC ($10/pt)', 10, 'contracts'],
  ['nq', 'Nasdaq futures NQ ($20/pt)', 20, 'contracts'], ['mnq', 'Micro Nasdaq MNQ ($2/pt)', 2, 'contracts'], ['es', 'S&P futures ES ($50/pt)', 50, 'contracts'], ['mes', 'Micro S&P MES ($5/pt)', 5, 'contracts'],
  ['nifty', 'NIFTY futures (₹ × lot size)', null, 'lots'], ['custom', 'Custom point value', null, 'units'],
];
const LS = 'tp.term.portfolio';
const loadP = () => { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch { return []; } };

export default function Risk() {
  const { api, quotes } = useTerminal();
  // ── position size ──
  const [s, setS] = useState({ instr: 'xau', capital: 100000, riskPct: 0.5, entry: 4396, stop: 4381, target: 4441, lot: 75, pv: 1, atr: '', atrMult: 1.5 });
  const set = (k) => (e) => setS((x) => ({ ...x, [k]: e.target.type === 'number' ? +e.target.value : e.target.value }));
  const ins = INSTR.find((i) => i[0] === s.instr);
  const pv = s.instr === 'nifty' ? s.lot : s.instr === 'custom' ? s.pv : ins[2];
  const stop = s.atr ? (s.entry > s.stop ? s.entry - s.atr * s.atrMult : s.entry + s.atr * s.atrMult) : s.stop;
  const riskUnit = Math.abs(s.entry - stop) * pv, riskMoney = (s.capital * s.riskPct) / 100;
  const raw = riskUnit ? riskMoney / riskUnit : 0;
  const size = s.instr === 'xau' ? Math.floor(raw * 100) / 100 : Math.floor(raw);
  const rr = Math.abs(s.target - s.entry) / Math.abs(s.entry - stop || 1);
  const actual = size * riskUnit, notional = size * s.entry * (s.instr === 'stock' ? 1 : pv);
  // ── portfolio ──
  const [pos, setPos] = useState(loadP);
  const [form, setForm] = useState({ sym: '', qty: '', entry: '' });
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify(pos)); } catch { /* ignore */ } }, [pos]);
  const syms = [...new Set([...pos.map((p) => p.sym), 'SPY', '^NSEI', 'USDINR=X'])];
  const H = useDataset(pos.length ? `hist1:port:${syms.join(',')}` : null, () => api.terminal.history(syms, 1.2), { ttl: 30 * 60e3, deps: [syms.join(',')] });
  const port = useMemo(() => {
    if (!pos.length || !H.data) return null;
    const S = H.data.series, inr = quotes.get('USDINR=X')?.p || S['USDINR=X']?.closes.at(-1)[1] || 1;
    const rows = pos.map((p) => {
      const c = S[p.sym]?.closes, px = quotes.get(p.sym)?.p ?? c?.at(-1)?.[1];
      const isInr = /\.(NS|BO)$|^\^NSE|^\^BSE/.test(p.sym), fx = isInr ? 1 / inr : 1;
      const bench = isInr ? S['^NSEI']?.closes : S.SPY?.closes;
      let beta = null; if (c && bench) { const al = align(c, bench).slice(-253); if (al.length > 60) beta = ols(logRets(al.map((x) => x[2])), logRets(al.map((x) => x[1]))).b; }
      const value = px != null ? px * p.qty * fx : null;
      return { ...p, px, value, pnl: px != null && p.entry ? (px - p.entry) * p.qty * fx : null, beta, isInr, rets: c ? new Map(c.slice(-253).map((x, i, a) => (i ? [x[0], Math.log(x[1] / a[i - 1][1])] : null)).filter(Boolean)) : null };
    });
    const gross = rows.reduce((t, r) => t + Math.abs(r.value || 0), 0), net = rows.reduce((t, r) => t + (r.value || 0), 0);
    rows.forEach((r) => { r.w = gross ? (r.value || 0) / gross : 0; });
    const pbeta = rows.reduce((t, r) => t + (r.beta ?? 1) * r.w, 0);
    const ok = rows.filter((r) => r.rets && r.value);
    const days = ok.length ? [...ok[0].rets.keys()].filter((d) => ok.every((r) => r.rets.has(d))) : [];
    const daily = days.map((d) => ok.reduce((t, r) => t + (r.value / (gross || 1)) * r.rets.get(d), 0));
    const vol = daily.length > 20 ? sd(daily) : null;
    return { rows, gross, net, pbeta, vol: vol ? vol * Math.sqrt(252) * 100 : null, var95: vol ? 1.645 * vol * gross : null, largest: rows.reduce((m, r) => (Math.abs(r.w) > Math.abs(m?.w || 0) ? r : m), null) };
  }, [pos, H.data, quotes]);
  const add = (e) => { e.preventDefault(); if (!form.sym || !+form.qty) return; setPos((p) => [...p, { sym: form.sym.toUpperCase().trim(), qty: +form.qty, entry: +form.entry || null }]); setForm({ sym: '', qty: '', entry: '' }); };
  const cur = s.instr === 'nifty' ? '₹' : '$';
  return (
    <>
      <div className="t-title"><h1>RISK · Sizing & portfolio</h1><p>Size every trade from the money you are willing to lose, then check what all your positions add up to.</p><Info k="sizing" /></div>
      <div className="t-grid">
        <Panel className="c6" title="Position size" info="sizing">
          <div className="t-grid" style={{ gap: 8 }}>
            <label className="c12 t-mut" style={{ fontSize: 11.5 }}>Instrument<select className="t-sel" style={{ width: '100%', marginTop: 3 }} value={s.instr} onChange={set('instr')}>{INSTR.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            {[['capital', `Account (${cur})`], ['riskPct', 'Risk per trade (%)'], ['entry', 'Entry'], ['stop', 'Stop'], ['target', 'Target']].map(([k, l]) => <label key={k} className="c4 t-mut" style={{ fontSize: 11.5 }}>{l}<input className="t-in" type="number" step="any" value={s[k]} onChange={set(k)} style={{ width: '100%', marginTop: 3 }} /></label>)}
            {s.instr === 'nifty' && <label className="c4 t-mut" style={{ fontSize: 11.5 }}>Lot size (check NSE)<input className="t-in" type="number" value={s.lot} onChange={set('lot')} style={{ width: '100%', marginTop: 3 }} /></label>}
            {s.instr === 'custom' && <label className="c4 t-mut" style={{ fontSize: 11.5 }}>Point value<input className="t-in" type="number" step="any" value={s.pv} onChange={set('pv')} style={{ width: '100%', marginTop: 3 }} /></label>}
            <label className="c4 t-mut" style={{ fontSize: 11.5 }}>ATR (optional) <Info k="atr" /><input className="t-in" type="number" step="any" value={s.atr} placeholder="sets the stop" onChange={(e) => setS((x) => ({ ...x, atr: e.target.value === '' ? '' : +e.target.value }))} style={{ width: '100%', marginTop: 3 }} /></label>
            {s.atr !== '' && <label className="c4 t-mut" style={{ fontSize: 11.5 }}>Stop = ATR ×<input className="t-in" type="number" step="0.1" value={s.atrMult} onChange={set('atrMult')} style={{ width: '100%', marginTop: 3 }} /></label>}
          </div>
          <div className="t-kv" style={{ marginTop: 12, fontSize: 13 }}>
            {s.atr !== '' && <><span>Stop from ATR</span><b>{fmt(stop)}</b></>}
            <span>Money at risk</span><b>{cur}{riskMoney.toLocaleString(undefined, { maximumFractionDigits: 0 })}</b>
            <span>Risk per {ins[3].replace(/s$/, '')}</span><b>{cur}{riskUnit.toLocaleString(undefined, { maximumFractionDigits: 2 })}</b>
            <span>Position size</span><b className="t-amb" style={{ fontSize: 18 }}>{size.toLocaleString()} {ins[3]}</b>
            <span>Actual risk at that size</span><b>{cur}{actual.toLocaleString(undefined, { maximumFractionDigits: 0 })} ({((actual / s.capital) * 100).toFixed(2)}%)</b>
            <span>Reward : risk</span><b className={rr >= 2 ? 'up' : 'dn'}>{rr.toFixed(2)} : 1</b>
            <span>Profit at target</span><b className="up">{cur}{(size * Math.abs(s.target - s.entry) * pv).toLocaleString(undefined, { maximumFractionDigits: 0 })}</b>
            <span>Notional exposure</span><b>{cur}{notional.toLocaleString(undefined, { maximumFractionDigits: 0 })}</b>
          </div>
          <div className="t-note">Size is rounded down. Gaps and slippage can make the real loss bigger, especially around CPI, jobs and Fed releases. With a 15-point gold stop and 0.5% risk on $100,000, one standard lot risks $1,500, so the size comes out at 0.33 lots.</div>
        </Panel>
        <Panel className="c6" title="Portfolio risk" info="portfolioRisk">
          <form className="t-row" onSubmit={add} style={{ marginBottom: 8 }}>
            <input className="t-in" placeholder="Symbol (AAPL, INFY.NS)" value={form.sym} onChange={(e) => setForm({ ...form, sym: e.target.value })} style={{ width: 150 }} />
            <input className="t-in" placeholder="Qty (− for short)" type="number" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} style={{ width: 110 }} />
            <input className="t-in" placeholder="Entry (optional)" type="number" step="any" value={form.entry} onChange={(e) => setForm({ ...form, entry: e.target.value })} style={{ width: 110 }} />
            <button className="t-btn" type="submit">ADD</button>
          </form>
          {!pos.length ? <div className="t-dim">Add positions to see exposure, beta, volatility and value at risk. Saved on this device only.</div> : !port ? <div className="t-dim">Loading prices…</div> : <>
            <table className="t-tbl">
              <thead><tr><th>Symbol</th><th>Qty</th><th>Price</th><th>Value ($)</th><th>Weight</th><th>Beta</th><th>P&L ($)</th><th></th></tr></thead>
              <tbody>{port.rows.map((r, i) => <tr key={r.sym + i}><td className="txt mono">{r.sym}</td><td>{r.qty}</td><td>{fmt(r.px)}</td><td>{fmtBig(r.value)}</td><td>{(r.w * 100).toFixed(1)}%</td><td>{r.beta?.toFixed(2) ?? '—'}</td><td><Chg v={r.pnl} dp={0} suffix="" /></td><td><button className="t-icon" onClick={() => setPos((p) => p.filter((_, k) => k !== i))} aria-label="Remove"><Trash2 size={13} /></button></td></tr>)}</tbody>
            </table>
            <div className="t-kv" style={{ marginTop: 10 }}>
              <span>Gross / net exposure</span><b>{fmtBig(port.gross, '$')} / {fmtBig(port.net, '$')}</b>
              <span>Portfolio beta <Info k="beta" /></span><b>{port.pbeta.toFixed(2)}</b>
              <span>Volatility (1 year, annualised)</span><b>{port.vol?.toFixed(1) ?? '—'}%</b>
              <span>1-day value at risk, 95% <Info k="var" /></span><b className="dn">{port.var95 ? fmtBig(port.var95, '$') : '—'}</b>
              <span>Largest position</span><b>{port.largest?.sym} ({(Math.abs(port.largest?.w || 0) * 100).toFixed(0)}%)</b>
            </div>
            <div className="t-note">Indian positions converted to dollars at the live USD/INR rate. Beta vs SPY for US holdings and NIFTY for Indian ones. VaR assumes normal returns over the last year; real tails are fatter. Check correlations between holdings in QUANT.</div>
          </>}
        </Panel>
      </div>
    </>
  );
}
void cx;
