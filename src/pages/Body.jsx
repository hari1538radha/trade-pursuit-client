import { useEffect, useMemo, useRef, useState } from 'react';
import { Scale, Camera, Sparkles, Plus, Trash2, Footprints, Flame, RefreshCw, Target, Ruler, Settings2 } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, BarChart, Bar, Cell } from 'recharts';
import { useApp } from '../store/AppContext.jsx';
import { Seg, Field, Dialog, Reveal } from '../components/ui.jsx';
import { bodyJourney, calorieTarget, intakeOf, macrosOf } from '../lib/discipline.js';
import { readHealthDays, healthAvailable, isNative } from '../lib/native.js';
import { compressImage } from '../lib/image.js';
import { today, addDays, dayMonth, parseYmd } from '../lib/dates.js';
import { cls } from '../lib/format.js';

const AX = { tickLine: false, axisLine: false, tick: { fontSize: 11, fill: 'var(--muted)' } };
const TT = { contentStyle: { background: 'var(--panel)', border: '1px solid var(--line2)', borderRadius: 10, fontSize: 12.5 } };
const MEALS = [{ value: 'breakfast', label: 'Breakfast' }, { value: 'lunch', label: 'Lunch' }, { value: 'dinner', label: 'Dinner' }, { value: 'snacks', label: 'Snacks' }];
const guessMeal = () => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 18 ? 'snacks' : 'dinner'; };

/** Daily logs (shared with Lifestyle) with a debounced save */
export function useDays(back = 120, enabled = true) {
  const { api, notify } = useApp();
  const [days, setDays] = useState(null);
  const pending = useRef({});
  const timers = useRef({});
  useEffect(() => { if (!enabled) return; api.personal.days(addDays(today(), -back)).then((r) => setDays(r.items)).catch((e) => { notify(e.message); setDays([]); }); }, []); // eslint-disable-line
  const byDate = useMemo(() => new Map((days || []).map((d) => [d.date, d])), [days]);
  const patch = (date, p, now = false) => {
    setDays((ds) => { const cur = (ds || []).find((d) => d.date === date) || { date }; return [...(ds || []).filter((d) => d.date !== date), { ...cur, ...p }]; });
    pending.current[date] = { ...(pending.current[date] || {}), ...p };
    clearTimeout(timers.current[date]);
    const go = async () => {
      const send = pending.current[date]; delete pending.current[date];
      try { const { item } = await api.personal.saveDay(date, send); setDays((ds) => [...(ds || []).filter((d) => d.date !== date), item]); } catch (e) { notify(e.message); }
    };
    if (now) return go();
    timers.current[date] = setTimeout(go, 500);
  };
  return { days, byDate, patch };
}

export default function Body() {
  const { settings, updateUser, notify, api } = useApp();
  const profile = settings.life?.body || {};
  const { days, byDate, patch } = useDays(180);
  const [date, setDate] = useState(today());
  const [setup, setSetup] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [canHealth, setCanHealth] = useState(false);
  useEffect(() => { healthAvailable().then(setCanHealth); }, []);
  const d = byDate.get(date) || { date };
  const j = useMemo(() => bodyJourney(days || [], profile), [days, profile]);
  const target = profile.kcalTarget || calorieTarget(profile, j.now?.trend || d.weight, d.activeKcal ?? 300, profile.rate ?? 0.5);
  const intake = intakeOf(d) || 0;
  const m = macrosOf(d);
  const proteinGoal = profile.proteinTarget || (j.now?.trend ? Math.round(j.now.trend * 1.6) : null);

  const syncHealth = async () => {
    setSyncing(true);
    try {
      const h = await readHealthDays(14);
      const stamp = new Date().toISOString();
      let n = 0;
      for (const [day, v] of Object.entries(h)) {
        const cur = byDate.get(day) || {};
        const p = { ...v, healthAt: stamp };
        if (cur.weight && v.weight) delete p.weight; // a weight you typed wins
        await patch(day, p, true); n++;
      }
      notify(n ? `Apple Health: ${n} day${n > 1 ? 's' : ''} updated` : 'Nothing new in Apple Health');
    } catch (e) { notify(`Apple Health: ${e.message}`); } finally { setSyncing(false); }
  };

  if (!days) return <div className="page"><p className="muted">Loading…</p></div>;
  const series = j.series.slice(-60).map((s) => ({ ...s, d: dayMonth(s.date) }));
  const energy = j.energy.filter((e) => e.date > addDays(today(), -14)).map((e) => ({ ...e, d: dayMonth(e.date) }));
  const label = date === today() ? 'Today' : parseYmd(date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const needsProfile = !profile.heightCm || !profile.birthYear;

  return (
    <div className="page wide-page">
      <div className="page-head row between wrap" style={{ gap: 12 }}>
        <div>
          <div className="eyebrow">Weight-loss journey</div>
          <h1 className="row" style={{ margin: '4px 0 0' }}><Scale size={24} /> Body</h1>
          <div className="muted" style={{ marginTop: 4 }}>Log weight and meals each day. AI reads your food; Apple Health adds steps and active calories.</div>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          <div className="row month-pick">
            <button className="icon-btn" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">‹</button>
            <b style={{ minWidth: 100, textAlign: 'center' }}>{label}</b>
            <button className="icon-btn" onClick={() => setDate(addDays(date, 1))} disabled={date >= today()} aria-label="Next day">›</button>
          </div>
          {(canHealth || isNative()) && <button className="btn sm" onClick={syncHealth} disabled={syncing}><RefreshCw size={14} className={syncing ? 'spin' : ''} /> Apple Health</button>}
          <button className="btn sm" onClick={() => setSetup(true)}><Settings2 size={14} /> Profile & goal</button>
        </div>
      </div>

      {needsProfile && <div className="card" style={{ marginTop: 14 }}><b>Add your height, birth year and goal</b> <span className="muted">so the app can work out your burn, a calorie target and body-fat from tape measurements.</span> <button className="btn sm primary" style={{ marginLeft: 8 }} onClick={() => setSetup(true)}>Set up</button></div>}

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', marginTop: 16, gap: 12 }}>
        {[
          ['Weight (7-day avg)', j.now ? `${j.now.trend} kg` : '—', '', j.weekly != null ? `${j.weekly > 0 ? '+' : ''}${j.weekly} kg / week` : 'log 4+ days for a trend'],
          ['Lost so far', j.lost != null ? `${j.lost} kg` : '—', j.lost > 0 ? 'pos' : j.lost < 0 && 'neg', j.start ? `since ${dayMonth(j.start.date)}` : ''],
          ['Fat lost', j.fatLost != null ? `${j.fatLost} kg` : '—', j.fatLost > 0 && 'pos', j.bodyFat ? `body fat ${j.bodyFat}%` : 'needs waist + neck or a scale %'],
          ['Lean mass change', j.leanGained != null ? `${j.leanGained > 0 ? '+' : ''}${j.leanGained} kg` : '—', j.leanGained == null ? '' : j.leanGained >= 0 ? 'pos' : 'neg', 'muscle, water, bone'],
          ['Goal', profile.goalWeight ? `${profile.goalWeight} kg` : '—', '', j.eta ? `on pace for ${dayMonth(j.eta)}` : ''],
        ].map(([l, v, c, sub]) => (
          <Reveal key={l} className="card stat" style={{ padding: 16 }}>
            <div className="label">{l}</div><div className={cls('val', c)} style={{ fontSize: 22, marginTop: 6 }}>{v}</div>
            {sub && <div className="muted small" style={{ marginTop: 4 }}>{sub}</div>}
          </Reveal>
        ))}
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', marginTop: 16 }}>
        <Reveal className="card">
          <h3 className="serif" style={{ margin: '0 0 10px' }}>{label}</h3>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
            <Field label="Weight (kg)"><input className="input" inputMode="decimal" value={d.weight ?? ''} onChange={(e) => patch(date, { weight: e.target.value === '' ? null : +e.target.value })} /></Field>
            <Field label="Steps"><input className="input" inputMode="numeric" value={d.steps ?? ''} onChange={(e) => patch(date, { steps: e.target.value === '' ? null : +e.target.value })} /></Field>
            <Field label="Active kcal"><input className="input" inputMode="numeric" value={d.activeKcal ?? ''} onChange={(e) => patch(date, { activeKcal: e.target.value === '' ? null : +e.target.value })} /></Field>
          </div>
          <details style={{ marginTop: 10 }}>
            <summary className="small muted" style={{ cursor: 'pointer' }}><Ruler size={13} /> Tape measurements & body fat (weekly is enough)</summary>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginTop: 8 }}>
              {[['waist', 'Waist cm'], ['neck', 'Neck cm'], ...(profile.sex === 'female' ? [['hip', 'Hip cm']] : []), ['bodyFat', 'Body fat % (scale)']].map(([k, l]) => (
                <Field key={k} label={l}><input className="input" inputMode="decimal" value={d[k] ?? ''} onChange={(e) => patch(date, { [k]: e.target.value === '' ? null : +e.target.value })} /></Field>
              ))}
            </div>
          </details>
          {d.healthAt && <p className="muted small" style={{ margin: '8px 0 0' }}><Footprints size={13} /> From Apple Health{d.distance ? ` · ${d.distance} km walked` : ''}</p>}
          <div className="kcal-ring">
            <div><div className="label">Eaten</div><div className="gval">{Math.round(intake)}</div></div>
            <div><div className="label">Target</div><div className="gval">{target ?? '—'}</div></div>
            <div><div className="label">Left</div><div className={cls('gval', target && intake > target ? 'neg' : 'pos')}>{target ? Math.round(target - intake) : '—'}</div></div>
            <div><div className="label">Protein</div><div className="gval">{Math.round(m.protein || 0)}<span className="muted small"> / {proteinGoal ?? '—'} g</span></div></div>
          </div>
          <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${target ? Math.min(100, (intake / target) * 100) : 0}%`, background: target && intake > target ? 'var(--red)' : undefined }} /></div>
        </Reveal>

        <FoodLog day={d} onChange={(foods) => patch(date, { foods }, true)} api={api} notify={notify} />
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', marginTop: 16 }}>
        <Reveal className="card">
          <h3 className="serif" style={{ margin: '0 0 10px' }}>Weight trend</h3>
          <div style={{ height: 220 }}>
            <ResponsiveContainer>
              <LineChart data={series} margin={{ right: 8, top: 6 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="d" {...AX} minTickGap={24} /><YAxis {...AX} width={36} domain={['dataMin - 1', 'dataMax + 1']} />
                <Tooltip {...TT} formatter={(v, k) => [`${v} kg`, k === 'trend' ? '7-day average' : k === 'weight' ? 'Scale' : k === 'lean' ? 'Lean mass' : 'Fat mass']} />
                {profile.goalWeight && <ReferenceLine y={profile.goalWeight} stroke="var(--gold)" strokeDasharray="4 4" />}
                <Line dataKey="weight" stroke="var(--line2)" dot={{ r: 2 }} strokeWidth={0} isAnimationActive={false} />
                <Line dataKey="trend" stroke="var(--gold)" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Reveal>
        <Reveal className="card">
          <h3 className="serif" style={{ margin: '0 0 4px' }}>Energy balance, 14 days</h3>
          <p className="muted small" style={{ margin: '0 0 8px' }}>{j.avgBalance != null ? `Average ${j.avgBalance > 0 ? 'surplus' : 'deficit'} ${Math.abs(j.avgBalance)} kcal a day${j.expectedFatKg != null ? ` · about ${Math.abs(j.expectedFatKg)} kg of fat ${j.expectedFatKg >= 0 ? 'lost' : 'gained'} on paper` : ''}.` : 'Needs food logs and your profile.'}</p>
          <div style={{ height: 190 }}>
            <ResponsiveContainer>
              <BarChart data={energy}>
                <XAxis dataKey="d" {...AX} minTickGap={18} /><YAxis {...AX} width={40} />
                <Tooltip {...TT} formatter={(v) => [`${v > 0 ? '+' : ''}${v} kcal`, 'Eaten − burned']} />
                <ReferenceLine y={0} stroke="var(--line2)" />
                <Bar dataKey="balance" radius={[5, 5, 0, 0]}>{energy.map((e) => <Cell key={e.date} fill={(e.balance || 0) <= 0 ? 'var(--green)' : 'var(--red)'} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="muted small" style={{ margin: '6px 0 0' }}>Burn = resting burn (from your height, age and weight) plus active energy. Estimates, not lab numbers; the 7-day weight trend is the truth.</p>
        </Reveal>
      </div>

      <ProfileDialog open={setup} profile={profile} onClose={() => setSetup(false)} onSave={async (body) => { await updateUser({ settings: { life: { ...(settings.life || {}), body } } }); setSetup(false); notify('Saved'); }} />
    </div>
  );
}

function FoodLog({ day, onChange, api, notify }) {
  const [text, setText] = useState('');
  const [meal, setMeal] = useState(guessMeal);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState(false);
  const fileRef = useRef(null);
  const foods = day.foods || [];
  const ask = async (b) => {
    setBusy(true);
    try {
      const r = await api.personal.foodAi({ ...b, meal });
      if (!r.items.length) return notify('No food found. Try describing it.');
      onChange([...foods, ...r.items]);
      setText('');
      if (r.note) notify(r.note);
    } catch (e) { notify(e.message); } finally { setBusy(false); }
  };
  const photo = async (file) => { if (!file) return; try { await ask({ image: await compressImage(file, 1024, 0.8), ...(text.trim() && { text: text.trim() }) }); } catch (e) { notify(e.message); } };
  const edit = (i, p) => onChange(foods.map((f, j) => (j === i ? { ...f, ...p, src: 'manual' } : f)));
  return (
    <Reveal className="card">
      <div className="row between wrap" style={{ gap: 8 }}><h3 className="serif" style={{ margin: 0 }}>Food</h3><div style={{ maxWidth: '100%', overflowX: 'auto' }}><Seg options={MEALS} value={meal} onChange={setMeal} size="sm" /></div></div>
      <form className="row" style={{ gap: 6, marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); text.trim() && ask({ text: text.trim() }); }}>
        <input className="input grow" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. 3 chapati, dal, paneer sabzi, curd" aria-label="Describe what you ate" />
        <button className="btn sm primary" type="submit" disabled={busy || !text.trim()}><Sparkles size={14} /> {busy ? '…' : 'Estimate'}</button>
        <button className="btn sm" type="button" onClick={() => fileRef.current?.click()} disabled={busy} aria-label="Photo of your meal"><Camera size={15} /></button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { photo(e.target.files?.[0]); e.target.value = ''; }} />
      </form>
      <div className="col" style={{ marginTop: 10 }}>
        {MEALS.map(({ value, label }) => {
          const xs = foods.map((f, i) => ({ ...f, i })).filter((f) => (f.meal || 'snacks') === value);
          if (!xs.length) return null;
          return (
            <div key={value} style={{ marginBottom: 6 }}>
              <div className="label">{label} · {Math.round(xs.reduce((a, f) => a + (f.kcal || 0), 0))} kcal</div>
              {xs.map((f) => (
                <div key={f.i} className="food-row">
                  <span className="grow" style={{ minWidth: 0 }}>{f.name}{f.qty ? <span className="muted"> · {f.qty}</span> : ''}{f.src === 'ai' && <Sparkles size={11} className="gold" style={{ marginLeft: 4 }} aria-label="AI estimate" />}</span>
                  <input className="input mini" inputMode="numeric" value={f.kcal} onChange={(e) => edit(f.i, { kcal: +e.target.value || 0 })} aria-label={`${f.name} calories`} />
                  <span className="muted small" style={{ width: 70 }}>P {Math.round(f.protein || 0)} g</span>
                  <button className="icon-btn sm" onClick={() => onChange(foods.filter((_, j) => j !== f.i))} aria-label={`Remove ${f.name}`}><Trash2 size={13} /></button>
                </div>
              ))}
            </div>
          );
        })}
        {!foods.length && <p className="muted small" style={{ margin: 0 }}>Type what you ate or snap a photo. The AI fills calories and macros; tap a number to correct it.</p>}
      </div>
      <AiCheck api={api} />
      {manual ? <ManualFood meal={meal} onAdd={(f) => { onChange([...foods, f]); setManual(false); }} onCancel={() => setManual(false)} />
        : <button className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => setManual(true)}><Plus size={14} /> Add by hand</button>}
    </Reveal>
  );
}

/** "Is the AI working?" — asks the server, which tries the key and tells you exactly what's wrong */
export function AiCheck({ api }) {
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); try { setS(await api.personal.aiStatus()); } catch (e) { setS({ ok: false, error: e.message }); } finally { setBusy(false); } };
  return (
    <div className="ai-check small">
      <button className="link-btn" onClick={run} disabled={busy}>{busy ? 'Checking AI…' : 'Check AI connection'}</button>
      {s && <span className={s.ok ? 'pos' : 'neg'}> {s.ok ? `✓ Working (${s.model})` : `✕ ${s.error}`}</span>}
    </div>
  );
}

function ManualFood({ meal, onAdd, onCancel }) {
  const [f, setF] = useState({ name: '', kcal: '', protein: '' });
  return (
    <form className="row wrap" style={{ gap: 6, marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); onAdd({ name: f.name.trim(), meal, kcal: +f.kcal || 0, protein: +f.protein || 0, src: 'manual' }); }}>
      <input className="input grow" placeholder="Food" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <input className="input mini" placeholder="kcal" inputMode="numeric" value={f.kcal} onChange={(e) => setF({ ...f, kcal: e.target.value })} />
      <input className="input mini" placeholder="protein g" inputMode="numeric" value={f.protein} onChange={(e) => setF({ ...f, protein: e.target.value })} />
      <button className="btn sm primary" disabled={!f.name.trim()}>Add</button><button type="button" className="btn sm ghost" onClick={onCancel}>Cancel</button>
    </form>
  );
}

function ProfileDialog({ open, profile, onClose, onSave }) {
  const [p, setP] = useState(profile);
  useEffect(() => { if (open) setP(profile); }, [open]); // eslint-disable-line
  const n = (v) => (v === '' ? null : +v);
  return (
    <Dialog open={open} onClose={onClose} title="Profile & goal">
      <div className="col" style={{ gap: 12 }}>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
          <Field label="Height (cm)"><input className="input" inputMode="decimal" value={p.heightCm ?? ''} onChange={(e) => setP({ ...p, heightCm: n(e.target.value) })} /></Field>
          <Field label="Birth year"><input className="input" inputMode="numeric" value={p.birthYear ?? ''} onChange={(e) => setP({ ...p, birthYear: n(e.target.value) })} /></Field>
          <Field label="Sex"><Seg options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} value={p.sex || 'male'} onChange={(sex) => setP({ ...p, sex })} size="sm" /></Field>
          <Field label="Goal weight (kg)"><input className="input" inputMode="decimal" value={p.goalWeight ?? ''} onChange={(e) => setP({ ...p, goalWeight: n(e.target.value) })} /></Field>
          <Field label="Pace (kg / week)"><Seg options={[{ value: 0.25, label: '0.25' }, { value: 0.5, label: '0.5' }, { value: 0.75, label: '0.75' }]} value={p.rate ?? 0.5} onChange={(rate) => setP({ ...p, rate })} size="sm" /></Field>
          <Field label="Calorie target" hint="blank = worked out"><input className="input" inputMode="numeric" value={p.kcalTarget ?? ''} onChange={(e) => setP({ ...p, kcalTarget: n(e.target.value) })} /></Field>
          <Field label="Protein target (g)" hint="blank = 1.6 g per kg"><input className="input" inputMode="numeric" value={p.proteinTarget ?? ''} onChange={(e) => setP({ ...p, proteinTarget: n(e.target.value) })} /></Field>
        </div>
        <p className="muted small" style={{ margin: 0 }}><Target size={13} /> The target never goes below 1,500 kcal (men) or 1,200 kcal (women). For anything medical, ask a doctor.</p>
        <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" onClick={() => onSave(p)}>Save</button></div>
      </div>
    </Dialog>
  );
}
