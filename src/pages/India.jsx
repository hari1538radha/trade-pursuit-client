import { useNavigate } from 'react-router-dom';
import ExportRows from '../components/ExportRows.jsx';
import { useMemo, useState } from 'react';
import { IndianRupee, Plus, Pencil, Trash2, TrendingUp, TrendingDown, Receipt, Target, CalendarClock, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, Cell, ReferenceLine } from 'recharts';
import { useApp } from '../store/AppContext.jsx';
import { Seg, Field, Dialog, Reveal, ChipGroup, Empty } from '../components/ui.jsx';
import { GuardCard, GuardGate, useGuard, gateOpen } from '../components/Guard.jsx';
import { INDICES, STOCKS, SEGMENTS, PRODUCTS, lotSizeOf, exchangeOf, tradeCharges, instrumentName, inr, indiaStats, DEFAULT_BROKER } from '../lib/india.js';
import { tiltReport } from '../lib/discipline.js';
import { POS, NEG } from '../lib/tradeFields.js';
import { today, addDays, dayMonth } from '../lib/dates.js';
import { cls } from '../lib/format.js';

const AX = { tickLine: false, axisLine: false, tick: { fontSize: 11, fill: 'var(--muted)' } };
const TT = { contentStyle: { background: 'var(--panel)', border: '1px solid var(--line2)', borderRadius: 10, fontSize: 12.5 } };
const RANGES = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'all', label: 'All' }];

/** Journal for NSE/BSE trades: options, futures and equity, in ₹ after every charge */
export default function India() {
  const navigate = useNavigate();
  const { indiaTrades, deleteTrade, confirmAsk, notify } = useApp();
  const [range, setRange] = useState('month');
  const [seg, setSeg] = useState('all');
  const [edit, setEdit] = useState(null); // null | {} (new) | trade
  const from = range === 'week' ? addDays(today(), -6) : range === 'month' ? addDays(today(), -29) : '0000';
  const list = useMemo(() => indiaTrades.filter((t) => t.date >= from && (seg === 'all' || t.india?.segment === seg)).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || '')), [indiaTrades, from, seg]);
  const st = useMemo(() => indiaStats(list), [list]);
  const tilt = useMemo(() => tiltReport(list), [list]);
  const curve = useMemo(() => {
    let c = 0;
    const byDay = new Map();
    for (const t of [...list].reverse()) byDay.set(t.date, (byDay.get(t.date) || 0) + (t.pnl || 0));
    return [...byDay].map(([d, v]) => ({ d: dayMonth(d), day: Math.round(v), net: Math.round((c += v)) }));
  }, [list]);

  const remove = async (t) => {
    if (!(await confirmAsk(`Delete ${instrumentName(t.india, t.symbol)} on ${dayMonth(t.date)}?`, 'danger'))) return;
    await deleteTrade(t.id); notify('Deleted');
  };

  return (
    <div className="page wide-page">
      <div className="page-head row between wrap" style={{ gap: 12 }}>
        <div>
          <div className="eyebrow">NSE · BSE</div>
          <h1 className="row" style={{ margin: '4px 0 0' }}><IndianRupee size={24} /> Indian markets</h1>
          <div className="muted" style={{ marginTop: 4 }}>Options, futures and equity, net of brokerage, STT, exchange fees, stamp duty and GST.</div>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          <Seg options={[{ value: 'all', label: 'All' }, ...SEGMENTS]} value={seg} onChange={setSeg} size="sm" />
          <ExportRows name="india" disabled={!list.length} data={() => ({
            title:'Indian markets / ' + range + ' / ' + seg,
            summary:['Gross INR ' + st.gross, 'Charges INR ' + st.charges, 'Net INR ' + st.net],
            columns:['Date','Instrument','Segment','Side','Gross INR','Costs INR','Net INR'],
            rows:list.map(t=>[t.date,instrumentName(t.india,t.symbol),t.india?.segment,t.direction,t.india?.gross,t.india?.charges?.total,t.pnl])
          })}/>
          <Seg options={RANGES} value={range} onChange={setRange} size="sm" />
          <button className="btn" onClick={() => navigate('/derivatives?market=IN')}>Options &amp; futures</button>
          <button className="btn primary" onClick={() => setEdit({})}><Plus size={15} /> Log trade</button>
        </div>
      </div>

      <div className="grid india-top" style={{ marginTop: 16 }}>
        <GuardCard market="IN" title="Guard · Indian markets" />
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12 }}>
          {[
            ['Net P&L', inr(st.net, { sign: true }), st.net < 0 ? 'neg' : st.net > 0 && 'pos', `${st.n} trade${st.n === 1 ? '' : 's'}`],
            ['Charges paid', inr(st.charges), '', st.chargeShare != null ? `${st.chargeShare.toFixed(0)}% of gross profit` : 'brokerage + taxes'],
            ['Win rate', st.winRate == null ? '—' : `${st.winRate.toFixed(0)}%`, '', st.payoff ? `payoff ${st.payoff.toFixed(2)} : 1` : ''],
            ['Avg win / loss', `${inr(st.avgWin)} / ${inr(st.avgLoss)}`, '', ''],
            ['Rule breaks', String(st.ruleBreaks), st.ruleBreaks ? 'neg' : 'pos', st.ruleBreaks ? 'trades taken while locked' : 'clean'],
          ].map(([l, v, c, sub]) => (
            <Reveal key={l} className="card stat" style={{ padding: 16 }}>
              <div className="label">{l}</div>
              <div className={cls('val', c)} style={{ fontSize: 22, marginTop: 6 }}>{v}</div>
              {sub && <div className="muted small" style={{ marginTop: 4 }}>{sub}</div>}
            </Reveal>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <div style={{ marginTop: 24 }}><Empty icon={<IndianRupee size={28} />} title="No Indian trades yet" action={<button className="btn primary" onClick={() => setEdit({})}><Plus size={15} /> Log your first trade</button>}>Log NIFTY, BANKNIFTY or stock options, futures and equity. Charges are worked out for you.</Empty></div>
      ) : (
        <>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', marginTop: 16 }}>
            <Reveal className="card">
              <h3 className="serif" style={{ margin: '0 0 10px' }}>Equity curve</h3>
              <div style={{ height: 220 }}>
                <ResponsiveContainer>
                  <AreaChart data={curve} margin={{ left: 0, right: 8, top: 6 }}>
                    <defs><linearGradient id="inCurve" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--gold)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--gold)" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid stroke="var(--grid)" vertical={false} />
                    <XAxis dataKey="d" {...AX} minTickGap={24} />
                    <YAxis {...AX} width={62} tickFormatter={(v) => inr(v)} />
                    <Tooltip {...TT} formatter={(v, k) => [inr(v, { sign: true }), k === 'net' ? 'Running total' : 'Day']} />
                    <ReferenceLine y={0} stroke="var(--line2)" />
                    <Area dataKey="net" stroke="var(--gold)" strokeWidth={2} fill="url(#inCurve)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Reveal>
            <Reveal className="card">
              <h3 className="serif" style={{ margin: '0 0 10px' }}>By instrument</h3>
              <div style={{ height: 220 }}>
                <ResponsiveContainer>
                  <BarChart data={st.byUnderlying.slice(0, 8)} layout="vertical" margin={{ left: 8, right: 12 }}>
                    <XAxis type="number" {...AX} tickFormatter={(v) => inr(v)} />
                    <YAxis type="category" dataKey="u" {...AX} width={92} />
                    <Tooltip {...TT} formatter={(v) => [inr(v, { sign: true }), 'Net']} />
                    <ReferenceLine x={0} stroke="var(--line2)" />
                    <Bar dataKey="net" radius={[0, 6, 6, 0]}>{st.byUnderlying.slice(0, 8).map((x) => <Cell key={x.u} fill={x.net >= 0 ? 'var(--green)' : 'var(--red)'} />)}</Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Reveal>
          </div>

          <Reveal className="card" style={{ marginTop: 16 }}>
            <h3 className="serif" style={{ margin: '0 0 8px' }}>What the numbers say</h3>
            <ul className="insights">
              {st.chargeShare != null && st.chargeShare > 25 && <li><Receipt size={15} /> Charges took {st.chargeShare.toFixed(0)}% of your gross profit. Fewer, bigger-conviction trades keep more of it.</li>}
              {st.charges > 0 && st.chargeShare == null && <li><Receipt size={15} /> You paid {inr(st.charges)} in charges on a gross loss. Overtrading costs twice.</li>}
              {st.expiryDay.n > 0 && <li><CalendarClock size={15} /> Expiry-day trades: {st.expiryDay.n}, net {inr(st.expiryDay.net, { sign: true })}.</li>}
              {tilt.quickAfterLoss > 0 && <li><AlertTriangle size={15} /> {tilt.quickAfterLoss} trade{tilt.quickAfterLoss > 1 ? 's' : ''} taken within 15 minutes of a loss, net {inr(tilt.quickNet, { sign: true })}. That is the revenge pattern.</li>}
              {tilt.upsizedAfterLoss > 0 && <li><AlertTriangle size={15} /> You increased size after a loss {tilt.upsizedAfterLoss} time{tilt.upsizedAfterLoss > 1 ? 's' : ''}.</li>}
              {tilt.offPlan > 0 && <li><Target size={15} /> Off-plan trades: {tilt.offPlan}, net {inr(tilt.offPlanNet, { sign: true })}.</li>}
              {['options', 'futures', 'equity'].filter((k) => st.bySeg[k].n).map((k) => <li key={k}>{st.bySeg[k].net >= 0 ? <TrendingUp size={15} /> : <TrendingDown size={15} />} {SEGMENTS.find((s) => s.value === k).label}: {st.bySeg[k].n} trades, {inr(st.bySeg[k].net, { sign: true })}</li>)}
            </ul>
          </Reveal>

          <div className="col" style={{ gap: 10, marginTop: 16 }}>
            {list.map((t) => (
              <div key={t.id} className="card in-trade">
                <div className="row between wrap" style={{ gap: 8 }}>
                  <div className="row" style={{ gap: 10, minWidth: 0 }}>
                    <span className={cls('dir-dot', t.direction)}>{t.direction === 'short' ? 'S' : 'B'}</span>
                    <div style={{ minWidth: 0 }}>
                      <b>{t.noTrade ? 'No trade day' : instrumentName(t.india, t.symbol)}</b>
                      <div className="muted small">{dayMonth(t.date)}{t.entryTime ? ` · ${t.entryTime}` : ''} · {t.india?.segment}{t.india?.product ? ` · ${t.india.product}` : ''}{t.india?.lots ? ` · ${t.india.lots} lot${t.india.lots > 1 ? 's' : ''}` : t.india?.qty ? ` · ${t.india.qty} qty` : ''}</div>
                    </div>
                  </div>
                  <div className="row" style={{ gap: 14 }}>
                    {!t.noTrade && <div style={{ textAlign: 'right' }}><div className={cls('mono', (t.pnl || 0) >= 0 ? 'pos' : 'neg')} style={{ fontWeight: 700 }}>{inr(t.pnl, { sign: true })}</div><div className="muted small">{t.entry} → {t.exit} · charges {inr(t.india?.charges?.total)}</div></div>}
                    <button className="icon-btn" onClick={() => t.contract ? navigate('/derivatives?market=IN&edit=' + t.id) : setEdit(t)} aria-label="Edit" ><Pencil size={15} /></button>
                    <button className="icon-btn" onClick={() => remove(t)} aria-label="Delete"><Trash2 size={15} /></button>
                  </div>
                </div>
                {(t.ruleBreak || (t.emotionsNeg || []).length > 0 || t.notes) && (
                  <div className="row wrap small" style={{ gap: 6, marginTop: 8 }}>
                    {t.ruleBreak && <span className="tag red">Rule break: {t.ruleBreak}</span>}
                    {(t.emotionsPos || []).map((e) => <span key={e} className="tag green">{e}</span>)}
                    {(t.emotionsNeg || []).map((e) => <span key={e} className="tag red">{e}</span>)}
                    {t.notes && <span className="muted">{t.notes}</span>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      <IndiaTradeDialog trade={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

const blank = () => ({
  date: today(), entryTime: '', exitTime: '', direction: 'long', segment: 'options', product: 'NRML', underlying: 'NIFTY', exchange: 'NSE',
  expiry: '', strike: '', optionType: 'CE', lots: '1', lotSize: '65', qty: '', entry: '', exit: '', stopLoss: '', target: '',
  followedPlan: true, emotionsPos: [], emotionsNeg: [], grade: '', notes: '', orders: '2',
});

export function IndiaTradeDialog({ trade, onClose }) {
  const { saveTrade, notify, settings } = useApp();
  const open = !!trade;
  const [f, setF] = useState(blank);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const g = useGuard('IN');
  const [seen, setSeen] = useState(null);
  if (open && seen !== trade) {
    setSeen(trade);
    setReason(trade.ruleBreak || '');
    const i = trade.india || {};
    setF(trade.id ? {
      ...blank(), date: trade.date, entryTime: trade.entryTime || '', exitTime: trade.exitTime || '', direction: trade.direction || 'long',
      segment: i.segment || 'options', product: i.product || 'NRML', underlying: i.underlying || trade.symbol || '', exchange: i.exchange || 'NSE',
      expiry: i.expiry || '', strike: i.strike ?? '', optionType: i.optionType || 'CE', lots: i.lots ?? '', lotSize: i.lotSize ?? '', qty: i.qty ?? '',
      entry: trade.entry ?? '', exit: trade.exit ?? '', stopLoss: trade.stopLoss ?? '', target: trade.target ?? '',
      followedPlan: trade.followedPlan !== false, emotionsPos: trade.emotionsPos || [], emotionsNeg: trade.emotionsNeg || [], grade: trade.grade || '', notes: trade.notes || '',
    } : blank());
  }
  if (!open && seen) setSeen(null);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const derivative = f.segment !== 'equity';
  const qty = derivative ? (+f.lots || 0) * (+f.lotSize || 0) : +f.qty || 0;
  const broker = { ...DEFAULT_BROKER, ...(settings.india?.broker || {}) };
  const calc = tradeCharges({ ...f, qty }, broker);
  const gateActive = f.date >= today() && (g.state === 'locked' || g.state === 'cooldown');
  const ok = f.underlying && qty > 0 && calc && (f.segment !== 'options' || (f.strike && f.expiry)) && gateOpen(g, settings, reason, f.date);

  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    const n = (v) => (v === '' || v == null ? null : +v);
    try {
      await saveTrade({
        market: 'IN', date: f.date, symbol: f.underlying.toUpperCase().slice(0, 20), assetClass: SEGMENTS.find((s) => s.value === f.segment).label,
        tradeType: f.product === 'CNC' ? 'Swing' : 'Day', direction: f.direction, session: 'NSE',
        entry: n(f.entry), exit: n(f.exit), stopLoss: n(f.stopLoss), target: n(f.target), size: qty, pnl: calc.net,
        entryTime: f.entryTime || null, exitTime: f.exitTime || null,
        followedPlan: f.followedPlan, emotionsPos: f.emotionsPos, emotionsNeg: f.emotionsNeg, grade: f.grade, notes: f.notes,
        ruleBreak: gateActive ? reason.trim() : (trade.ruleBreak || ''),
        india: {
          segment: f.segment, product: f.product, exchange: f.exchange, underlying: f.underlying,
          expiry: derivative && f.expiry ? f.expiry : null, strike: f.segment === 'options' ? n(f.strike) : null, optionType: f.segment === 'options' ? f.optionType : null,
          lots: derivative ? n(f.lots) : null, lotSize: derivative ? n(f.lotSize) : null, qty, gross: calc.gross, charges: calc.charges, broker: broker.name || undefined,
        },
      }, trade.id);
      notify(`Saved · ${inr(calc.net, { sign: true })} net`);
      onClose();
    } catch (e) { notify(e.message); } finally { setBusy(false); }
  };

  const pickU = (u) => { const ls = lotSizeOf(u); set({ underlying: u, exchange: exchangeOf(u), ...(ls && { lotSize: String(ls) }) }); };
  return (
    <Dialog open={open} onClose={onClose} wide title={trade?.id ? 'Edit Indian trade' : 'Log an Indian trade'}>
      <div className="col" style={{ gap: 14 }}>
        <div className="row wrap" style={{ gap: 8 }}>
          <Seg options={SEGMENTS} value={f.segment} onChange={(v) => set({ segment: v, product: v === 'equity' ? 'MIS' : 'NRML' })} />
          <Seg options={PRODUCTS[f.segment]} value={f.product} onChange={(product) => set({ product })} size="sm" />
          <Seg options={[{ value: 'long', label: f.segment === 'options' ? 'Bought' : 'Long' }, { value: 'short', label: f.segment === 'options' ? 'Sold (written)' : 'Short' }]} value={f.direction} onChange={(direction) => set({ direction })} size="sm" />
        </div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12 }}>
          <Field label={f.segment === 'equity' ? 'Stock' : 'Underlying'}>
            <input className="input" list="in-underlyings" value={f.underlying} onChange={(e) => pickU(e.target.value.toUpperCase())} placeholder="NIFTY" />
            <datalist id="in-underlyings">{(f.segment === 'equity' ? STOCKS.map((s) => [s, s]) : [...INDICES, ...STOCKS.map((s) => [s, s])]).map(([s, n]) => <option key={s} value={s}>{n}</option>)}</datalist>
          </Field>
          <Field label="Date"><input type="date" className="input" value={f.date} onChange={(e) => set({ date: e.target.value })} /></Field>
          {derivative && <Field label="Expiry"><input type="date" className="input" value={f.expiry} onChange={(e) => set({ expiry: e.target.value })} /></Field>}
          {f.segment === 'options' && <Field label="Strike"><input className="input" inputMode="decimal" value={f.strike} onChange={(e) => set({ strike: e.target.value })} placeholder="24500" /></Field>}
          {f.segment === 'options' && <Field label="Type"><Seg options={[{ value: 'CE', label: 'CE · call' }, { value: 'PE', label: 'PE · put' }]} value={f.optionType} onChange={(optionType) => set({ optionType })} size="sm" /></Field>}
          {derivative ? (
            <>
              <Field label="Lots"><input className="input" inputMode="numeric" value={f.lots} onChange={(e) => set({ lots: e.target.value.replace(/\D/g, '') })} /></Field>
              <Field label="Lot size" hint={qty ? `${qty} qty` : ''}><input className="input" inputMode="numeric" value={f.lotSize} onChange={(e) => set({ lotSize: e.target.value.replace(/\D/g, '') })} /></Field>
            </>
          ) : <Field label="Quantity"><input className="input" inputMode="numeric" value={f.qty} onChange={(e) => set({ qty: e.target.value.replace(/\D/g, '') })} /></Field>}
        </div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: 12 }}>
          <Field label={f.segment === 'options' ? 'Entry premium' : 'Entry price'}><input className="input" inputMode="decimal" value={f.entry} onChange={(e) => set({ entry: e.target.value })} /></Field>
          <Field label={f.segment === 'options' ? 'Exit premium' : 'Exit price'}><input className="input" inputMode="decimal" value={f.exit} onChange={(e) => set({ exit: e.target.value })} /></Field>
          <Field label="Stop loss"><input className="input" inputMode="decimal" value={f.stopLoss} onChange={(e) => set({ stopLoss: e.target.value })} /></Field>
          <Field label="Target"><input className="input" inputMode="decimal" value={f.target} onChange={(e) => set({ target: e.target.value })} /></Field>
          <Field label="Entry time"><input type="time" className="input" value={f.entryTime} onChange={(e) => set({ entryTime: e.target.value })} /></Field>
          <Field label="Exit time"><input type="time" className="input" value={f.exitTime} onChange={(e) => set({ exitTime: e.target.value })} /></Field>
        </div>

        {calc && (
          <div className="card charges-box">
            <div className="row between wrap" style={{ gap: 10 }}>
              <div><div className="label">Gross</div><b className={cls('mono', calc.gross >= 0 ? 'pos' : 'neg')}>{inr(calc.gross, { sign: true })}</b></div>
              <div><div className="label">Charges</div><b className="mono">−{inr(calc.charges.total).replace('−', '')}</b></div>
              <div><div className="label">Net</div><b className={cls('mono', calc.net >= 0 ? 'pos' : 'neg')} style={{ fontSize: 20 }}>{inr(calc.net, { sign: true })}</b></div>
              <div><div className="label">Break-even move</div><b className="mono">{calc.breakeven} pts</b></div>
            </div>
            <div className="muted small" style={{ marginTop: 8 }}>
              Brokerage {inr(calc.charges.brokerage)} · STT {inr(calc.charges.stt)} · Exchange {inr(calc.charges.exchange)} · SEBI {inr(calc.charges.sebi)} · Stamp {inr(calc.charges.stamp)} · GST {inr(calc.charges.gst)}
            </div>
          </div>
        )}

        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 12 }}>
          <Field label="How I felt (good)"><ChipGroup options={POS} value={f.emotionsPos} onChange={(emotionsPos) => set({ emotionsPos })} tone="green" /></Field>
          <Field label="How I felt (watch out)"><ChipGroup options={NEG} value={f.emotionsNeg} onChange={(emotionsNeg) => set({ emotionsNeg })} tone="red" /></Field>
        </div>
        <div className="row wrap" style={{ gap: 12 }}>
          <Field label="Followed my plan"><Seg options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} value={f.followedPlan ? 'yes' : 'no'} onChange={(v) => set({ followedPlan: v === 'yes' })} size="sm" /></Field>
          <Field label="Grade"><Seg options={['A+', 'A', 'B', 'C', 'F'].map((x) => ({ value: x, label: x }))} value={f.grade} onChange={(grade) => set({ grade })} size="sm" /></Field>
        </div>
        <Field label="Notes"><textarea className="input" rows={2} value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Setup, reason for entry and exit, lesson" /></Field>
        <GuardGate market="IN" reason={reason} setReason={setReason} date={f.date} />
        <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!ok || busy} onClick={save}>{busy ? 'Saving…' : 'Save trade'}</button>
        </div>
      </div>
    </Dialog>
  );
}
