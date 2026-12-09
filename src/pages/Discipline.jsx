import { useEffect, useMemo, useState } from 'react';
import { ShieldCheck, Flame, Plus, X, Check, BookOpenCheck, Sparkles, Trash2, Swords, Brain } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { useApp } from '../store/AppContext.jsx';
import { Seg, Field, Dialog, Reveal, Empty } from '../components/ui.jsx';
import { monkProgress, MONK_PRESETS, learnStats, LEARN_KINDS, tiltReport, guardOf } from '../lib/discipline.js';
import { inr } from '../lib/india.js';
import { AiCheck } from './Body.jsx';
import { today, addDays, dayMonth } from '../lib/dates.js';
import { cls, money } from '../lib/format.js';

const AX = { tickLine: false, axisLine: false, tick: { fontSize: 11, fill: 'var(--muted)' } };

/** Load challenges; the active one is the newest not stopped */
export function useMonk(enabled = true) {
  const { api, notify } = useApp();
  const [items, setItems] = useState(null);
  useEffect(() => { if (!enabled) return; api.personal.list('life/challenges').then((r) => setItems(r.items)).catch((e) => { notify(e.message); setItems([]); }); }, []); // eslint-disable-line
  const active = (items || []).find((c) => c.status === 'active') || null;
  const put = (item) => setItems((xs) => [item, ...(xs || []).filter((x) => x.id !== item.id)]);
  const keep = async (ch, date, kept, note) => {
    put({ ...ch, checks: { ...(ch.checks || {}), [date]: kept } }); // instant tick, then save
    try { put((await api.personal.challengeDay(ch.id, date, { kept, ...(note != null && { note }) })).item); } catch (e) { notify(e.message); }
  };
  const create = async (b) => put((await api.personal.create('life/challenges', b)).item);
  const update = async (id, b) => put((await api.personal.update('life/challenges', id, b)).item);
  return { items, active, keep, create, update };
}

/** Load the learning log */
export function useLearn(enabled = true) {
  const { api, notify } = useApp();
  const [items, setItems] = useState(null);
  useEffect(() => { if (!enabled) return; api.personal.list('life/learn', { from: addDays(today(), -180) }).then((r) => setItems(r.items)).catch((e) => { notify(e.message); setItems([]); }); }, []); // eslint-disable-line
  const add = async (b) => { const { item } = await api.personal.create('life/learn', b); setItems((xs) => [item, ...(xs || [])]); };
  const remove = async (id) => { await api.personal.remove('life/learn', id); setItems((xs) => xs.filter((x) => x.id !== id)); };
  return { items, add, remove };
}

export default function Discipline() {
  const [tab, setTab] = useState('monk');
  return (
    <div className="page wide-page">
      <div className="page-head row between wrap" style={{ gap: 12 }}>
        <div>
          <div className="eyebrow">Psychology · consistency</div>
          <h1 className="row" style={{ margin: '4px 0 0' }}><ShieldCheck size={24} /> Discipline</h1>
          <div className="muted" style={{ marginTop: 4 }}>Monk mode, daily learning and an honest look at how you trade under pressure.</div>
        </div>
        <Seg options={[{ value: 'monk', label: 'Monk mode' }, { value: 'learn', label: 'Learning' }, { value: 'trading', label: 'Trading mind' }]} value={tab} onChange={setTab} />
      </div>
      <div style={{ marginTop: 16 }}>
        {tab === 'monk' && <Monk />}
        {tab === 'learn' && <Learning />}
        {tab === 'trading' && <TradingMind />}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Monk mode
function Monk() {
  const { confirmAsk, notify } = useApp();
  const { items, active, keep, create, update } = useMonk();
  const [start, setStart] = useState(false);
  const [note, setNote] = useState('');
  const p = monkProgress(active);
  const day = today();
  useEffect(() => { setNote(active?.notes?.[day] || ''); }, [active?.id]); // eslint-disable-line
  if (!items) return <p className="muted">Loading…</p>;
  if (!active) return (
    <>
      <Empty icon={<Flame size={28} />} title="Start monk mode" action={<button className="btn primary" onClick={() => setStart(true)}><Plus size={15} /> Choose 21, 30 or 90 days</button>}>
        Pick a few rules you will keep every single day. Tick them each night. Miss one and the perfect-day streak resets. That is the point.
      </Empty>
      <Past items={items} />
      <StartDialog open={start} onClose={() => setStart(false)} onStart={async (b) => { await create(b); setStart(false); notify('Monk mode started. Day 1.'); }} />
    </>
  );
  const kept = p.todayKept;
  const flip = (id) => keep(active, day, kept.includes(id) ? kept.filter((x) => x !== id) : [...kept, id]);
  const inRun = p.started && !p.finished;
  return (
    <div className="grid monk-grid">
      <Reveal className="card monk-hero">
        <div className="row between wrap">
          <div>
            <div className="eyebrow">{active.name}</div>
            <div className="monk-day serif">{p.started ? (p.finished ? 'Complete' : `Day ${p.dayNo}`) : `Starts ${dayMonth(active.start)}`} <span className="muted">of {active.days}</span></div>
          </div>
          <div className="row" style={{ gap: 18 }}>
            <div><div className="label">Perfect-day streak</div><div className="gval gold"><Flame size={16} /> {p.streak}</div></div>
            <div><div className="label">Rules kept</div><div className="gval">{p.rate.toFixed(0)}%</div></div>
          </div>
        </div>
        <div className="monk-track" role="img" aria-label={`${p.perfect} perfect days so far`}>
          {p.days.map((d) => <i key={d.date} className={cls(d.future ? 'future' : d.perfect ? 'perfect' : d.kept ? 'partial' : 'missed', d.today && 'today')} title={`${dayMonth(d.date)}: ${d.kept}/${active.rules.length}`} />)}
        </div>
        {active.why && <p className="muted" style={{ margin: '12px 0 0', fontStyle: 'italic' }}>“{active.why}”</p>}
      </Reveal>

      <Reveal className="card">
        <h3 className="serif" style={{ margin: '0 0 6px' }}>Today's rules</h3>
        {!inRun && <p className="muted small">{p.finished ? 'This run is over. Start the next one below.' : 'Ticking opens on day 1.'}</p>}
        {active.rules.map((r) => (
          <label key={r.id} className={cls('rule-row', kept.includes(r.id) && 'on')}>
            <input type="checkbox" disabled={!inRun} checked={kept.includes(r.id)} onChange={() => flip(r.id)} />
            <span>{r.label}</span>
            {kept.includes(r.id) && <Check size={16} className="gold" />}
          </label>
        ))}
        <Field label="One line about today">
          <input className="input" value={note} disabled={!inRun} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== (active.notes?.[day] || '') && keep(active, day, kept, note)} placeholder="What was hard, what held" maxLength={500} />
        </Field>
      </Reveal>

      <Reveal className="card">
        <h3 className="serif" style={{ margin: '0 0 10px' }}>Where you slip</h3>
        {p.byRule.map((r) => {
          const done = Math.max(1, Math.min(p.dayNo, active.days));
          return (
            <div key={r.id} style={{ marginBottom: 10 }}>
              <div className="row between small"><span>{r.label}</span><span className="muted">{r.kept}/{done}</span></div>
              <div className="bar"><i style={{ width: `${(r.kept / done) * 100}%` }} /></div>
            </div>
          );
        })}
        <div className="row" style={{ gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          {p.finished && <button className="btn primary sm" onClick={() => update(active.id, { status: 'done' })}><Check size={14} /> Close this run</button>}
          {!p.finished && <button className="btn ghost sm neg" onClick={async () => { if (await confirmAsk('Stop this monk mode run? Your ticks stay in the history.', 'danger')) update(active.id, { status: 'stopped' }); }}><X size={14} /> Stop run</button>}
        </div>
      </Reveal>
      <Past items={items.filter((c) => c.id !== active.id)} />
    </div>
  );
}

function Past({ items }) {
  if (!items?.length) return null;
  return (
    <Reveal className="card" style={{ gridColumn: '1 / -1', marginTop: 16 }}>
      <h3 className="serif" style={{ margin: '0 0 8px' }}>Past runs</h3>
      {items.map((c) => { const p = monkProgress(c); return <div key={c.id} className="row between small" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}><span>{c.name} · {c.days} days from {dayMonth(c.start)}</span><span className="muted">{p.perfect} perfect days · {p.rate.toFixed(0)}% kept · {c.status}</span></div>; })}
    </Reveal>
  );
}

function StartDialog({ open, onClose, onStart }) {
  const [days, setDays] = useState(30);
  const [rules, setRules] = useState(MONK_PRESETS.slice(0, 6));
  const [custom, setCustom] = useState('');
  const [why, setWhy] = useState('');
  const [start, setStart] = useState(today());
  const has = (id) => rules.some((r) => r.id === id);
  const flip = (r) => setRules((rs) => (has(r.id) ? rs.filter((x) => x.id !== r.id) : [...rs, r].slice(0, 15)));
  return (
    <Dialog open={open} onClose={onClose} title="Start monk mode">
      <div className="col" style={{ gap: 14 }}>
        <Field label="Length"><Seg options={[{ value: 21, label: '21 days' }, { value: 30, label: '30 days' }, { value: 90, label: '90 days' }]} value={days} onChange={setDays} /></Field>
        <Field label="Start"><input type="date" className="input" value={start} min={addDays(today(), -7)} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="Daily rules" hint={`${rules.length} chosen · keep it to what you'll really do every day`}>
          <div className="row wrap" style={{ gap: 6 }}>
            {[...MONK_PRESETS, ...rules.filter((r) => !MONK_PRESETS.some((m) => m.id === r.id))].map((r) => <button type="button" key={r.id} className={cls('chip', has(r.id) && 'on')} onClick={() => flip(r)}>{r.label}</button>)}
          </div>
          <form className="row" style={{ gap: 6, marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); const l = custom.trim(); if (!l) return; flip({ id: `c${Date.now().toString(36).slice(-6)}`, label: l.slice(0, 80) }); setCustom(''); }}>
            <input className="input grow" placeholder="Your own rule" value={custom} onChange={(e) => setCustom(e.target.value)} />
            <button className="btn sm" type="submit">Add</button>
          </form>
        </Field>
        <Field label="Why you're doing this"><textarea className="input" rows={2} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Read this on the hard days" maxLength={500} /></Field>
        <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!rules.length} onClick={() => onStart({ name: `Monk mode · ${days} days`, days, start, rules, why, status: 'active' })}>Start</button>
        </div>
      </div>
    </Dialog>
  );
}

// ------------------------------------------------------------------ Learning
function Learning() {
  const { notify, settings } = useApp();
  const { items, add, remove } = useLearn();
  const goal = settings.learnGoal || 60;
  const [f, setF] = useState({ kind: 'backtest', minutes: '', topic: '', trades: '', wins: '', r: '', note: '' });
  const s = useMemo(() => learnStats(items || [], new Date(), goal), [items, goal]);
  if (!items) return <p className="muted">Loading…</p>;
  const submit = async (e) => {
    e.preventDefault();
    const n = (v) => (v === '' ? null : +v);
    try {
      await add({ date: today(), kind: f.kind, minutes: +f.minutes, topic: f.topic, note: f.note, ...(f.kind === 'backtest' && { trades: n(f.trades), wins: n(f.wins), r: n(f.r) }) });
      setF({ ...f, minutes: '', topic: '', trades: '', wins: '', r: '', note: '' }); notify('Logged');
    } catch (er) { notify(er.message); }
  };
  return (
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))' }}>
      <Reveal className="card">
        <h3 className="serif" style={{ margin: '0 0 10px' }}>Log time spent getting better</h3>
        <form className="col" style={{ gap: 10 }} onSubmit={submit}>
          <Seg options={LEARN_KINDS.slice(0, 4)} value={f.kind} onChange={(kind) => setF({ ...f, kind })} size="sm" />
          <div className="grid" style={{ gridTemplateColumns: '110px 1fr', gap: 10 }}>
            <Field label="Minutes"><input className="input" inputMode="numeric" value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value.replace(/\D/g, '') })} /></Field>
            <Field label="Topic"><input className="input" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} placeholder={f.kind === 'backtest' ? 'Gold S&D on 15m, London' : 'What you worked on'} /></Field>
          </div>
          {f.kind === 'backtest' && (
            <div className="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
              <Field label="Trades"><input className="input" inputMode="numeric" value={f.trades} onChange={(e) => setF({ ...f, trades: e.target.value.replace(/\D/g, '') })} /></Field>
              <Field label="Wins"><input className="input" inputMode="numeric" value={f.wins} onChange={(e) => setF({ ...f, wins: e.target.value.replace(/\D/g, '') })} /></Field>
              <Field label="Total R"><input className="input" inputMode="decimal" value={f.r} onChange={(e) => setF({ ...f, r: e.target.value })} /></Field>
            </div>
          )}
          <Field label="Lesson"><input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="One thing you learned" /></Field>
          <button className="btn primary" type="submit" disabled={!(+f.minutes > 0)}><Plus size={15} /> Log</button>
        </form>
      </Reveal>
      <Reveal className="card">
        <div className="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
          <div><div className="label">Today</div><div className="gval">{s.today} <span className="muted small">/ {goal} min</span></div></div>
          <div><div className="label">This week</div><div className="gval">{(s.weekMin / 60).toFixed(1)} h</div></div>
          <div><div className="label">Streak</div><div className="gval gold"><Flame size={15} /> {s.streak}</div></div>
        </div>
        <div style={{ height: 150, marginTop: 12 }}>
          <ResponsiveContainer>
            <BarChart data={s.last14.map((d) => ({ ...d, d: dayMonth(d.date) }))}>
              <XAxis dataKey="d" {...AX} minTickGap={18} /><YAxis {...AX} width={30} />
              <Tooltip contentStyle={{ background: 'var(--panel)', border: '1px solid var(--line2)', borderRadius: 10 }} formatter={(v) => [`${v} min`, 'Learning']} />
              <Bar dataKey="min" radius={[5, 5, 0, 0]}>{s.last14.map((d) => <Cell key={d.date} fill={d.min >= goal ? 'var(--gold)' : 'var(--line2)'} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        {s.backtest.trades > 0 && <p className="small" style={{ margin: '10px 0 0' }}><BookOpenCheck size={14} /> Backtested {s.backtest.trades} trades over {s.backtest.sessions} sessions · win rate {s.backtest.winRate.toFixed(0)}% · {s.backtest.r >= 0 ? '+' : ''}{s.backtest.r.toFixed(1)}R</p>}
        <div className="row wrap small muted" style={{ gap: 10, marginTop: 8 }}>{s.byKind.map((k) => <span key={k.value}>{k.label}: {(k.min / 60).toFixed(1)} h</span>)}</div>
      </Reveal>
      <Reveal className="card" style={{ gridColumn: '1 / -1' }}>
        <h3 className="serif" style={{ margin: '0 0 8px' }}>Recent sessions</h3>
        {items.slice(0, 20).map((l) => (
          <div key={l.id} className="row between small" style={{ padding: '7px 0', borderBottom: '1px solid var(--line)', gap: 8 }}>
            <span style={{ minWidth: 0 }}><b>{LEARN_KINDS.find((k) => k.value === l.kind)?.label}</b> · {l.minutes} min{l.topic ? ` · ${l.topic}` : ''}{l.trades ? ` · ${l.wins ?? 0}/${l.trades} wins` : ''}{l.note ? <span className="muted"> · {l.note}</span> : ''}</span>
            <span className="row" style={{ gap: 6 }}><span className="muted">{dayMonth(l.date)}</span><button className="icon-btn sm" onClick={() => remove(l.id)} aria-label="Delete"><Trash2 size={13} /></button></span>
          </div>
        ))}
        {!items.length && <p className="muted small">Nothing logged yet.</p>}
      </Reveal>
    </div>
  );
}

// ------------------------------------------------------------------ Trading mind
function TradingMind() {
  const { trades, indiaTrades, settings, api, notify } = useApp();
  const [days, setDays] = useState(30);
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  const from = addDays(today(), -(days - 1));
  const usd = useMemo(() => tiltReport(trades.filter((t) => t.date >= from)), [trades, from]);
  const ind = useMemo(() => tiltReport(indiaTrades.filter((t) => t.date >= from)), [indiaTrades, from]);
  const g = guardOf(settings);
  const rows = [
    ['Trades', usd.n, ind.n],
    ['Followed the plan', usd.planRate == null ? '—' : `${usd.planRate.toFixed(0)}%`, ind.planRate == null ? '—' : `${ind.planRate.toFixed(0)}%`],
    ['Re-entered within 15 min of a loss', `${usd.quickAfterLoss} · ${money(usd.quickNet, { cents: false })}`, `${ind.quickAfterLoss} · ${inr(ind.quickNet, { sign: true })}`],
    ['Sized up after a loss', usd.upsizedAfterLoss, ind.upsizedAfterLoss],
    ['Tagged revenge / FOMO / greed', `${usd.tilted} · ${money(usd.tiltedNet, { cents: false })}`, `${ind.tilted} · ${inr(ind.tiltedNet, { sign: true })}`],
    ['Broke a locked guard', `${usd.ruleBreaks} · ${money(usd.ruleBreakNet, { cents: false })}`, `${ind.ruleBreaks} · ${inr(ind.ruleBreakNet, { sign: true })}`],
  ];
  const askAI = async () => {
    setBusy(true);
    try {
      const learn = await api.personal.list('life/learn', { from }).then((r) => r.items).catch(() => []);
      const ch = await api.personal.list('life/challenges').then((r) => r.items.find((c) => c.status === 'active')).catch(() => null);
      const mp = monkProgress(ch);
      const ls = learnStats(learn);
      setReview(await api.personal.aiReview({ stats: {
        periodDays: days, usdJournal: usd, indiaJournal: ind, guard: { lossLimitUsd: g.dailyLossLimit, lossLimitInr: g.inLossLimit, maxTrades: g.maxTradesPerDay, cooldownAfterLosses: g.maxLossStreak },
        monkMode: mp && { day: mp.dayNo, of: ch.days, perfectDays: mp.perfect, streak: mp.streak, keptRate: Math.round(mp.rate), weakestRules: mp.byRule.slice(0, 3).map((r) => r.label) },
        learning: { weekMinutes: ls.weekMin, streakDays: ls.streak, backtestTrades: ls.backtest.trades, backtestWinRate: ls.backtest.winRate },
      } }));
    } catch (e) { notify(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(340px,1fr))' }}>
      <Reveal className="card">
        <div className="row between"><h3 className="serif" style={{ margin: 0 }}><Swords size={17} /> Revenge & tilt check</h3><Seg options={[{ value: 7, label: '7d' }, { value: 30, label: '30d' }, { value: 90, label: '90d' }]} value={days} onChange={setDays} size="sm" /></div>
        <div className="table-wrap" style={{ marginTop: 10 }}>
          <table className="tbl">
            <thead><tr><th /><th>USD journal</th><th>Indian markets</th></tr></thead>
            <tbody>{rows.map(([l, a, b]) => <tr key={l}><td>{l}</td><td className="mono">{a}</td><td className="mono">{b}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="muted small" style={{ margin: '10px 0 0' }}>Every number here should trend to zero except "followed the plan". Losses are part of trading; reacting to them is the part you control.</p>
      </Reveal>
      <Reveal className="card">
        <div className="row between"><h3 className="serif" style={{ margin: 0 }}><Brain size={17} /> Coach review</h3>
          <button className="btn sm primary" onClick={askAI} disabled={busy}><Sparkles size={14} /> {busy ? 'Thinking…' : review ? 'Review again' : 'Review my last ' + days + ' days'}</button></div>
        {!review && <AiCheck api={api} />}
        {!review && <p className="muted small" style={{ marginTop: 10 }}>Gemini reads your trading, monk mode and learning numbers (no notes or screenshots) and gives a short, blunt review with three actions for tomorrow.</p>}
        {review && (
          <div className="col" style={{ gap: 10, marginTop: 12 }}>
            <b className="serif" style={{ fontSize: 18 }}>{review.headline}</b>
            {[['Working', review.wins, 'pos'], ['Fix', review.fixes, 'neg'], ['Tomorrow', review.tomorrow, 'gold']].map(([l, xs, c]) => xs.length > 0 && (
              <div key={l}><div className={cls('label', c)}>{l}</div><ul className="insights">{xs.map((x) => <li key={x}>{x}</li>)}</ul></div>
            ))}
          </div>
        )}
      </Reveal>
    </div>
  );
}
