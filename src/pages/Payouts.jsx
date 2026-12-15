import { useEffect, useMemo, useState } from 'react';
import { HandCoins, Plus, Upload, Trash2, Lightbulb, Link2, FileSpreadsheet } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Bar, Line, BarChart, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend, Cell } from 'recharts';
import { useApp } from '../store/AppContext.jsx';
import { Seg, Reveal, Dialog, Field } from '../components/ui.jsx';
import { propAnalysis, fmtUsd, ymdOf } from '../lib/personal.js';
import ExportRows from '../components/ExportRows.jsx';
import { parsePropsCsv } from '../lib/propsCsv.js';
import { reconcile } from '../lib/reconcile.js';
import Ledger, { MatchReview } from '../features/Ledger.jsx';
import Board from '../components/Board.jsx';
import RoiPeriods from '../features/RoiPeriods.jsx';
import { CHARGES, chargesTotal, chargesLabel, cleanCharges, netOf } from '../lib/charges.js';
import { UpcomingCard, PayoutInsights, useUpcoming } from '../features/PayoutsPlus.jsx';

const AX = { tickLine: false, axisLine: false, tick: { fontSize: 12, fill: 'var(--text2)' } };
const TT = { contentStyle: { background: 'var(--panel)', border: '1px solid var(--line2)', borderRadius: 10, fontSize: 13 } };
const RED = 'var(--red)', GREEN = 'var(--green)', BLUE = 'var(--blue)';
const STATUSES = ['', 'active', 'step 1 passed', 'passed', 'funded', 'breached', 'failed'];

/** Admin only: what the funded-account journey has cost and paid */
export default function Payouts() {
  const { api, notify, accounts, openModal, isSuper, user, confirmAsk, hidePnl } = useApp();
  const [csv, setCsv] = useState(false);
  const [withAccounts, setWithAccounts] = useState(() => localStorage.getItem('tp.payoutsSync') !== '0');
  const [buys, setBuys] = useState(null);
  const [pays, setPays] = useState([]);
  const [view, setView] = useState('Transactions');
  const [edit, setEdit] = useState(null); // { kind, item }
  const storageKey = 'tp.matches.v1.' + user.id;
  const [decisions, setDecisions] = useState(() => {
    try { return JSON.parse(localStorage.getItem(storageKey)) || {}; } catch { return {}; }
  });
  const choose = (id, value) => {
    const next = { ...decisions };
    if (value) next[id]=value; else delete next[id];
    setDecisions(next);
    try { localStorage.setItem(storageKey,JSON.stringify(next)); }
    catch { notify('Storage unavailable. This change is temporary.'); }
  };
  const [error,setError] = useState('');
  const up = useUpcoming();
  const load = () => Promise.all([api.personal.list('props/purchases'), api.personal.list('props/payouts')])
    .then(([a, b]) => { setBuys(a.items); setPays(b.items); setError(''); }).catch((e) => { setError('Unable to load the ledger.'); notify(e.message); });
  useEffect(() => { load(); }, []); // eslint-disable-line

  const ledger = useMemo(() => reconcile(withAccounts ? accounts : [], buys || [], pays, decisions), [accounts, buys, pays, withAccounts, decisions]);
  const { buys: allBuys, pays: allPays } = ledger;
  const a = useMemo(() => propAnalysis(allBuys, allPays), [allBuys, allPays]);
  const reportSummary = ['Fees ' + fmtUsd(a.spent), 'Payouts ' + fmtUsd(a.net), 'Net position ' + fmtUsd(a.position),
    ledger.matches.filter(x => !x.decision).length + ' possible overlaps pending review'];
  const firms = ['All', ...new Set([...allBuys, ...allPays].map((x) => x.firm))];
  // Rise / bank / other across every payout that has the split (older rows only have a total)
  const chargeSplit = useMemo(() => Object.fromEntries(CHARGES.map(([k]) => [k, allPays.reduce((s, p) => s + (+p.charges?.[k] || 0), 0)])), [allPays]);
  const openRow = (kind, x) => {
    if (x.synced) return openModal('account', {id:x.accountId});
    const original=(kind==='props/purchases'?buys:pays).find(row=>row.id===x.id);
    if (original) setEdit({kind,item:original});
  };

  // The owner's Oct 2026 review lives on the server and only the super admin can import it
  const importSeed = async () => {
    try {
      const r = await api.personal.importReview();
      notify(r.purchases || r.payouts || r.updated ? `Synced: ${r.purchases} new purchases, ${r.payouts} new payouts${r.updated ? `, ${r.updated} corrected` : ''}${r.skipped ? ` (${r.skipped} already there)` : ''}` : 'Already up to date: everything from your statement is here');
      load();
    } catch (e) { notify(e.message); }
  };
  const save = async (kind, item) => {
    try {
      if (item.id) await api.personal.update(kind, item.id, strip(item)); else await api.personal.create(kind, strip(item));
      setEdit(null); load();
    } catch (e) { notify(e.message); }
  };
  const remove = async (kind, id) => {
    if (!await confirmAsk('Delete this transaction permanently?', 'danger')) return;
    try { await api.personal.remove(kind,id); setEdit(null); load(); } catch (e) { notify(e.message); }
  };
  if (!buys && error) return <div className="page">{error} <button className="btn" onClick={load}>Retry</button></div>;

  if (!buys) return <div className="page"><p className="muted">Loading…</p></div>;
  const empty = !allBuys.length && !allPays.length;
  return (
    <Board id="payouts" className="page wide-page tp-payouts">
      <div data-fixed className="page-head row between wrap" style={{ gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 600 }} className="row"><HandCoins size={22} /> Payouts vs purchases</h1>
          <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>Account fees and net payouts in USD. Pending payouts are tracked separately.</div>
          <label className="row small" style={{ gap: 6, marginTop: 8, cursor: 'pointer' }}>
            <input type="checkbox" checked={withAccounts} onChange={(e) => { setWithAccounts(e.target.checked); localStorage.setItem('tp.payoutsSync', e.target.checked ? '1' : '0'); }} />
            <Link2 size={14} /> Include accounts from the Propfirm page · {ledger.exactFees + ledger.exactRewards} exact matches · {ledger.linkedFees} linked fees
          </label>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          {isSuper && <button className="btn sm" onClick={importSeed} title="Adds purchases and payouts from your review and card statement (to 26 Nov 2026), fixes rows whose date or amount was corrected, and skips rows already here"><Upload size={14} /> Sync statement review</button>}
          <button className="btn sm" onClick={() => setCsv(true)} title="Paste or upload a CSV of your own purchases and payouts"><FileSpreadsheet size={14} /> Import CSV</button>
          <button className="btn sm" onClick={() => setEdit({ kind: 'props/purchases', item: { date: ymdOf(), firm: '', fee: '', status: 'active' } })}><Plus size={14} /> Purchase</button>
          <button className="btn sm primary" onClick={() => setEdit({ kind: 'props/payouts', item: { date: ymdOf(), firm: '', gross: '', fee: 0, net: '', charges: {} } })}><Plus size={14} /> Payout</button>
        </div>
      </div>

      {error && <div className="card neg" role="alert">{error} Totals may be out of date. <button className="btn" onClick={load}>Retry</button></div>}
      <div className="tp-balances" data-blk="cash">
        <div><span>Net position</span><b>{fmtUsd(a.position,true)}</b><small>{a.position < 0 ? 'Unrecovered fees' : a.position > 0 ? 'Above break-even' : 'Break-even'}</small></div>
        <div><span>Account fees</span><b>{fmtUsd(a.spent)}</b><small>{a.count} purchase records</small></div>
        <div><span>Net payouts</span><b className="pos">{fmtUsd(a.net)}</b><small>{a.payoutCount} payouts · {fmtUsd(a.fees)} charges</small></div>
        <div><span>Fees recovered</span><b>{a.spent ? a.ratio.toFixed(1)+'%' : '—'}</b>
          <div className="bar"><i style={{width:Math.min(100, Math.max(0, a.ratio))+'%',background:'var(--blue)'}}/></div>
        </div>
      </div>
      <div className="tp-view row between wrap" data-fixed>
        <Seg options={['Transactions','Analysis','Upcoming']} value={view} onChange={setView}/>
        <span className="muted small">{(up.items||[]).filter(x=>x.status==='pending').length} pending · {ledger.matches.filter(x=>!x.decision).length} to review</span>
      </div>
      {!!ledger.matches.length && <MatchReview data-blk="review" matches={ledger.matches} choose={choose} openRow={openRow}/>}
      {view==='Upcoming' && <UpcomingCard data-blk="upcoming" up={up} onChange={load} />}
      {view==='Transactions' && !empty && <Ledger data-blk="ledger" buys={allBuys} pays={allPays} openRow={openRow}/>}

      {view !== 'Upcoming' && empty ? (
        <Reveal className="card" style={{ marginTop: 16, padding: 28, textAlign: 'center' }}>
          <h3 style={{ marginTop: 0 }}>Nothing tracked yet</h3>
          {isSuper ? <>
            <p className="muted">Import your statement review or add records as you go.</p>
            <button className="btn primary" onClick={importSeed}><Upload size={15} /> Sync statement review</button>
          </> : <>
            <p className="muted">Add each prop-firm account you bought and each payout you received, or import them from a spreadsheet. Your records are yours alone.</p>
            <div className="row" style={{ gap: 8, justifyContent: 'center' }}>
              <button className="btn" onClick={() => setEdit({ kind: 'props/purchases', item: { date: ymdOf(), firm: '', fee: '', status: 'active' } })}><Plus size={15} /> Add a purchase</button>
              <button className="btn" onClick={() => setEdit({ kind: 'props/payouts', item: { date: ymdOf(), firm: '', gross: '', fee: 0, net: '', charges: {} } })}><Plus size={15} /> Add a payout</button>
              <button className="btn primary" onClick={() => setCsv(true)}><FileSpreadsheet size={15} /> Import CSV</button>
            </div>
          </>}
        </Reveal>
      ) : view === 'Analysis' && (
        <>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))', marginTop: 16 }}>
            {[
              ['Avg net payout', fmtUsd(a.avgNetPayout), `last 3: ${fmtUsd(a.avgRecent)}`],
              ['Payout charges', fmtUsd(a.fees), [a.gross ? `${((a.fees / a.gross) * 100).toFixed(1)}% of gross` : '', chargesLabel(chargeSplit, fmtUsd)].filter(Boolean).join(' · ')],
            ].map(([l, v, sub, c]) => (
              <Reveal key={l} className="card stat" style={{ padding: 16 }}><div className="label">{l}</div><div className="val" style={{ fontSize: 24, marginTop: 10, color: c }}>{v}</div>{sub && <div className="foot" style={{ fontSize: 12.5 }}>{sub}</div>}</Reveal>
            ))}
          </div>

          <PayoutInsights data-blk="insights2" buys={allBuys} pays={allPays} upcoming={up.items || []} />

          <RoiPeriods data-blk="roi-periods" buys={allBuys} pays={allPays} />

          <Reveal className="card" style={{ marginTop: 16 }}>
            <h3 className="row" style={{ margin: 0, fontSize: 17 }}><Lightbulb size={17} /> What the numbers say</h3>
            <ul style={{ margin: '10px 0 0', paddingLeft: 18, lineHeight: 1.65, fontSize: 14 }}>{a.insights.map((t) => <li key={t}>{t}</li>)}</ul>
            <p className="dim" style={{ fontSize: 12, marginBottom: 0 }}>Analysis of your own records, not financial advice.</p>
          </Reveal>

          <Reveal className="card" style={{ marginTop: 16 }}>
            <div className="row between wrap">
              <h3 style={{ margin: 0, fontSize: 17 }}>Monthly cash flow</h3>
              <ExportRows name="monthly-cash-flow" hidden={hidePnl} data={() => ({
                title: 'Monthly cash flow / USD', summary: reportSummary,
                columns: ['Month', 'Purchases', 'Spent', 'Payouts', 'Received', 'Net', 'Running net'],
                rows: a.monthly.map(m => [m.m, m.count, m.spend, m.payoutCount, m.payouts, m.net, m.cum]),
              })} />
            </div>
            <div className="sub" style={{ fontSize: 13, marginTop: 4 }}>Bars: money spent (red) and received (green) each month. Line: cumulative net position.</div>
            <div style={{ height: 340, marginTop: 12 }}>
              <ResponsiveContainer>
                <ComposedChart data={a.monthly}>
                  <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="var(--line)" />
                  <XAxis dataKey="label" {...AX} minTickGap={8} />
                  <YAxis yAxisId="m" {...AX} width={62} tickFormatter={(v) => `$${Math.round(v)}`} />
                  <YAxis yAxisId="c" orientation="right" {...AX} width={66} tickFormatter={(v) => `$${Math.round(v)}`} />
                  <Tooltip {...TT} formatter={(v, n) => [fmtUsd(v, n === 'Cumulative net'), n]} />
                  <Legend wrapperStyle={{ fontSize: 13 }} iconType="circle" />
                  <ReferenceLine yAxisId="c" y={0} stroke="var(--line2)" />
                  <Bar yAxisId="m" dataKey="spend" name="Spent" fill={RED} radius={[4, 4, 0, 0]} />
                  <Bar yAxisId="m" dataKey="payouts" name="Payouts (net)" fill={GREEN} radius={[4, 4, 0, 0]} />
                  <Line yAxisId="c" dataKey="cum" name="Cumulative net" stroke={BLUE} strokeWidth={2.4} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Reveal>

          <>
            <Reveal data-span={6} className="card" style={{ marginTop: 16 }}>
              <h3 style={{ margin: 0, fontSize: 17 }}>Spent vs received by firm</h3>
              <div style={{ height: 300, marginTop: 12 }}>
                <ResponsiveContainer>
                  <BarChart data={a.byFirm} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 4" horizontal={false} stroke="var(--line)" />
                    <XAxis type="number" {...AX} tickFormatter={(v) => `$${Math.round(v)}`} />
                    <YAxis type="category" dataKey="firm" {...AX} width={96} />
                    <Tooltip {...TT} formatter={(v, n) => [fmtUsd(v), n]} />
                    <Legend wrapperStyle={{ fontSize: 13 }} iconType="circle" />
                    <Bar dataKey="spent" name="Spent" fill={RED} radius={[0, 4, 4, 0]} />
                    <Bar dataKey="received" name="Received" fill={GREEN} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Reveal>
            <Reveal data-span={6} className="card" style={{ marginTop: 16, padding: 0, overflow: 'hidden' }}>
              <div className="row between wrap" style={{ padding: '16px 18px 6px' }}>
                <h3 style={{ margin: 0, fontSize: 17 }}>Firm scorecard</h3>
                <ExportRows name="firm-scorecard" hidden={hidePnl} data={() => ({
                  title: 'Firm scorecard / USD', summary: reportSummary,
                  columns: ['Firm', 'Purchases', 'Spent', 'Share %', 'Payouts', 'Received', 'Net', 'Recovered %'],
                  rows: a.byFirm.map(f => [f.firm, f.count, f.spent, +f.share.toFixed(2), f.payouts, f.received, f.pnl, f.spent ? +f.recovered.toFixed(2) : null]),
                })} />
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="tbl tr-tbl">
                  <thead><tr><th>Firm</th><th className="r">Purchases</th><th className="r">Spent</th><th className="r">Share</th><th className="r">Received</th><th className="r">Net</th><th className="r">Recovered</th></tr></thead>
                  <tbody>
                    {a.byFirm.map((f) => (
                      <tr key={f.firm}><td><b>{f.firm}</b></td><td className="r mono">{f.count}</td><td className="r mono">{fmtUsd(f.spent)}</td><td className="r mono">{f.share.toFixed(1)}%</td><td className="r mono">{fmtUsd(f.received)}</td><td className={`r mono ${f.pnl >= 0 ? 'pos' : 'neg'}`} style={{ fontWeight: 600 }}>{fmtUsd(f.pnl, true)}</td><td className="r mono">{f.recovered.toFixed(1)}%</td></tr>
                    ))}
                    <tr><td><b>Total</b></td><td className="r mono">{a.count}</td><td className="r mono">{fmtUsd(a.spent)}</td><td className="r mono">100%</td><td className="r mono">{fmtUsd(a.net)}</td><td className={`r mono ${a.position >= 0 ? 'pos' : 'neg'}`} style={{ fontWeight: 700 }}>{fmtUsd(a.position, true)}</td><td className="r mono">{a.ratio.toFixed(1)}%</td></tr>
                  </tbody>
                </table>
              </div>
            </Reveal>
          </>

          <>
            <Reveal data-span={6} className="card" style={{ marginTop: 16 }}>
              <h3 style={{ margin: 0, fontSize: 17 }}>Purchases per month</h3>
              <div style={{ height: 240, marginTop: 12 }}>
                <ResponsiveContainer>
                  <BarChart data={a.monthly}>
                    <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="var(--line)" />
                    <XAxis dataKey="label" {...AX} minTickGap={8} />
                    <YAxis {...AX} width={34} allowDecimals={false} />
                    <Tooltip {...TT} />
                    <Bar dataKey="count" name="Accounts bought" radius={[4, 4, 0, 0]}>{a.monthly.map((m) => <Cell key={m.m} fill={m.count >= 10 ? RED : 'var(--blue)'} />)}</Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="dim" style={{ fontSize: 12, margin: 0 }}>Red bars: 10+ accounts in a month.</p>
            </Reveal>
            <Reveal data-span={6} className="card" style={{ marginTop: 16 }}>
              <h3 style={{ margin: 0, fontSize: 17 }}>Break-even outlook (next 3 months)</h3>
              <div className="sub" style={{ fontSize: 13, marginTop: 4 }}>Payouts needed = current deficit + 3 × monthly purchases, at your recent average net payout ({fmtUsd(a.avgRecent)}).</div>
              {a.position >= 0 ? <p className="pos" style={{ fontWeight: 600 }}>You're already past break-even.</p> : (
                <table className="tbl tr-tbl" style={{ marginTop: 10 }}>
                  <thead><tr><th>If you buy each month…</th><th className="r">Net payouts needed</th><th className="r">≈ payouts</th></tr></thead>
                  <tbody>{a.scenarios.map((s) => <tr key={s.buy}><td>{fmtUsd(s.buy)}{s.buy === Math.round(a.avgMonthlySpend) ? ' (your average month)' : ''}</td><td className="r mono">{fmtUsd(s.need)}</td><td className="r mono">{s.payouts ? s.payouts.toFixed(1) : '—'}</td></tr>)}</tbody>
                </table>
              )}
              <p className="dim" style={{ fontSize: 12, marginBottom: 0 }}>A scenario, not a forecast: assumes no new breaches and the same payout size.</p>
            </Reveal>
          </>

        </>
      )}
      {csv && <CsvDialog data-free onClose={() => setCsv(false)} onDone={(r) => { setCsv(false); notify(`Imported ${r.purchases} purchases and ${r.payouts} payouts${r.skipped ? ` (${r.skipped} already there)` : ''}`); load(); }} />}
      <EditDialog data-free edit={edit} onClose={() => setEdit(null)} onSave={save} onDelete={remove} firms={firms.filter((f) => f !== 'All')} />
    </Board>
  );
}

const strip = ({ id, user, createdAt, updatedAt, ...rest }) => {
  const out = { ...rest };
  for (const k of ['fee', 'gross', 'net', 'inr', 'size']) if (k in out) out[k] = out[k] === '' || out[k] == null ? (k === 'inr' || k === 'size' ? null : 0) : Number(out[k]);
  if ('charges' in out) { out.charges = cleanCharges(out.charges) || null; out.fee = chargesTotal(out.charges); out.net = netOf(out.gross, out.charges); }
  return out;
};

function EditDialog({ edit, onClose, onSave, onDelete, firms }) {
  const [f, setF] = useState(null);
  useEffect(() => {
    if (!edit) return setF(null);
    const it = { ...edit.item };
    // Older payouts only have a single fee: show it under "Other" so the split can be fixed
    if (edit.kind === 'props/payouts') it.charges = it.charges || (it.fee > 0 ? { other: it.fee } : {});
    setF(it);
  }, [edit]);
  if (!edit || !f) return null;
  const isBuy = edit.kind === 'props/purchases';
  const set = (k) => (e) => setF((x) => {
    const n = { ...x, [k]: e.target.value };
    if (!isBuy && k === 'gross') n.net = netOf(n.gross, n.charges);
    return n;
  });
  const setC = (k) => (e) => setF((x) => { const charges = { ...x.charges, [k]: e.target.value }; return { ...x, charges, fee: chargesTotal(charges), net: netOf(x.gross, charges) }; });
  const fees = isBuy ? 0 : chargesTotal(f.charges);
  const over = !isBuy && f.gross !== '' && fees > Number(f.gross || 0);
  const ok = f.date && f.firm.trim() && (isBuy ? f.fee !== '' && Number(f.fee)>=0 : f.gross !== '' && Number(f.gross)>=0 && !over);
  return (
    <Dialog open onClose={onClose}>
      <h2 style={{ marginTop: 0, fontSize: 21 }}>{f.id ? 'Edit' : 'Add'} {isBuy ? 'purchase' : 'payout'}</h2>
      <datalist id="firm-list">{firms.map((x) => <option key={x} value={x} />)}</datalist>
      <div className="fgrid">
        <Field label="Date"><input className="input" type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Firm"><input className="input" list="firm-list" value={f.firm} onChange={set('firm')} placeholder="FundingPips" /></Field>
        {isBuy ? (
          <>
            <Field label="Fee (USD)"><input className="input" type="number" inputMode="decimal" value={f.fee} onChange={set('fee')} /></Field>
            <Field label="Debited (₹, optional)"><input className="input" type="number" inputMode="decimal" value={f.inr ?? ''} onChange={set('inr')} /></Field>
            <Field label="Program / size"><input className="input" value={f.program || ''} onChange={set('program')} placeholder="10K 2-Step Pro" /></Field>
            <Field label="Status"><select className="select" value={f.status || ''} onChange={set('status')}>{STATUSES.map((s) => <option key={s} value={s}>{s || '—'}</option>)}</select></Field>
          </>
        ) : (
          <>
            <Field label="Payout amount (USD)" hint="What the firm paid out, before charges"><input className="input" type="number" inputMode="decimal" value={f.gross} onChange={set('gross')} /></Field>
            <Field label="Net received (USD)" hint="Payout amount − all charges"><div className="input" style={{ fontWeight: 600, color: over ? 'var(--red)' : 'var(--green)' }}>{over ? 'Charges exceed payout' : fmtUsd(f.gross === '' ? 0 : netOf(f.gross, f.charges))}</div></Field>
            <div style={{ gridColumn: '1 / -1' }}>
              <div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>Charges by (leave blank if none){fees > 0 && <> · total <b style={{ color: 'var(--text)' }}>{fmtUsd(fees)}</b>{Number(f.gross) > 0 && ` (${((fees / Number(f.gross)) * 100).toFixed(1)}% of payout)`}</>}</div>
              <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: 10 }}>
                {CHARGES.map(([k, l]) => <Field key={k} label={`${l} (USD)`}><input className="input" type="number" inputMode="decimal" min="0" placeholder="0" value={f.charges?.[k] ?? ''} onChange={setC(k)} /></Field>)}
              </div>
            </div>
            <Field label="Account"><input className="input" value={f.account || ''} onChange={set('account')} placeholder="Payout account" /></Field>
            <Field label="Reference"><input className="input" value={f.ref || ''} onChange={set('ref')} /></Field>
          </>
        )}
      </div>
      <Field label="Note"><input className="input" value={f.note || ''} onChange={set('note')} /></Field>
      <div className="row" style={{ marginTop: 16, gap: 8 }}>
        {f.id && <button className="btn danger" onClick={() => onDelete(edit.kind, f.id)}><Trash2 size={14} /> Delete</button>}
        <span className="grow" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ok} onClick={() => onSave(edit.kind, f)}>Save</button>
      </div>
    </Dialog>
  );
}

function CsvDialog({ onClose, onDone }) {
  const { api, notify } = useApp();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const p = useMemo(() => (text.trim() ? parsePropsCsv(text) : null), [text]);
  const file = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => setText(String(r.result || '')); r.readAsText(f); };
  const go = async () => { setBusy(true); try { onDone(await api.personal.importProps({ purchases: p.purchases, payouts: p.payouts })); } catch (e) { notify(e.message); } setBusy(false); };
  return (
    <Dialog open onClose={onClose}>
      <h2 style={{ marginTop: 0, fontSize: 21 }}>Import your purchases and payouts</h2>
      <p className="muted" style={{ fontSize: 13.5 }}>Use a purchases or payouts CSV from this page, or a file with these headers. Include <b>type</b> (purchase or payout), <b>date</b>, <b>firm</b>, <b>amount</b> (the fee you paid, or the net you received, in US$). Optional: gross, rise, bank, other (charges), program, status, account, note. Rows already here are skipped.</p>
      <pre className="mono" style={{ background: 'var(--panel2)', padding: 10, borderRadius: 8, fontSize: 12, overflowX: 'auto' }}>{`type,date,firm,amount,program,note\npurchase,2026-10-02,FundingPips,59,10K 2-Step,\npayout,2026-10-22,FundingPips,480,,first payout`}</pre>
      <input type="file" accept=".csv,.txt,.tsv" onChange={file} style={{ margin: '6px 0 10px' }} />
      <textarea className="input" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="…or paste the rows here" style={{ width: '100%', fontFamily: 'var(--mono, monospace)', fontSize: 12.5 }} />
      {p && <div className="small" style={{ marginTop: 8 }}><b>{p.purchases.length}</b> purchases · <b>{p.payouts.length}</b> payouts ready{p.skipped ? <span> · {p.skipped} synced rows excluded</span> : null}{p.errors.length ? <span className="neg"> · {p.errors.length} rows skipped: {p.errors.slice(0, 3).join('; ')}{p.errors.length > 3 ? '…' : ''}</span> : ''}</div>}
      <div className="row" style={{ marginTop: 16, gap: 8, justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy || !p || !(p.purchases.length + p.payouts.length)} onClick={go}><Upload size={14} /> Import</button>
      </div>
    </Dialog>
  );
}
