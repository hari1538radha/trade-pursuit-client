import { useMemo } from 'react';
import { Telescope, ThumbsUp, Ban, Crosshair, Info } from 'lucide-react';
import { useApp } from '../store/AppContext.jsx';
import { Reveal } from './ui.jsx';
import { outlook } from '../lib/forecast.js';
import { fundedStatus, inr } from '../lib/funded.js';
import { edgeReport, weekPlan } from '../lib/edge.js';
import { money, cls } from '../lib/format.js';
import { today, addDays, dayMonth, parseYmd } from '../lib/dates.js';

const m0 = (v) => money(v, { cents: false });
const pc = (v) => `${Math.round(v * 100)}%`;

/** Next week / next month range from your own recent days; in the Funded view, payout and breach chances per account */
export function OutlookCard(props) {
  const { scoped, scope, accounts, allTrades, usdInr, hidePnl } = useApp();
  const now = today();
  const o = useMemo(() => outlook(scoped), [scoped]);
  const per = useMemo(() => (scope !== 'funded' ? [] : accounts.filter((a) => a.kind === 'funded' && a.status === 'active').map((a) => {
    const st = fundedStatus(a, allTrades, now);
    const target = st.minPayout ? st.minPayout / (st.split / 100) : 1; // profit needed this cycle for the minimum payout
    const by = st.windowOpens > now ? st.windowOpens : addDays(now, 7);
    return { a, st, by, o: outlook(st.mine, { buffer: st.buffer, need: target - st.cycleProfit, byDate: by, now }) };
  })), [scope, accounts, allTrades, now]);
  const h = (v) => (hidePnl ? '•••' : v);

  return (
    <Reveal className="card outlook" {...props}>
      <h3 className="row" style={{ margin: 0, gap: 8 }}><Telescope size={18} /> Outlook</h3>
      <div className="sub" style={{ marginTop: 2 }}>If the next weeks go like your last 12, here's the likely range ({scope === 'funded' ? 'funded accounts' : 'evals'})</div>
      {!o ? <p className="muted" style={{ marginBottom: 0 }}>Needs at least 8 trading days in the last 12 weeks to work out a range.</p> : (
        <>
          <div className="ol-grid">
            {[['Next week', o.week], ['Next 4 weeks', o.month]].map(([l, x]) => (
              <div key={l} className="ol-box">
                <span className="muted">{l}</span>
                <b className={x.mid >= 0 ? 'pos' : 'neg'}>{h(m0(x.mid))}</b>
                <small className="dim">{h(inr(x.mid, usdInr, { sign: true }))} · most likely</small>
                <div className="ol-range"><span>{h(m0(x.low))}</span><i /><span>{h(m0(x.high))}</span></div>
                <small>{pc(x.up)} chance it's green</small>
              </div>
            ))}
          </div>
          <div className="dim" style={{ fontSize: 12.5, marginTop: 8 }}>From {o.days} trading days: you trade about {o.tradeDaysWeek.toFixed(1)} days a week and average {h(m0(o.perDay))} a trading day. Range = 8 in 10 outcomes.</div>
        </>
      )}
      {per.length > 0 && (
        <div className="ol-acc">
          {per.map(({ a, st, by, o: x }) => (
            <div key={a.id} className="ol-acc-row">
              <b className="ell">{a.name}</b>
              {!x ? <span className="dim">Needs more trades on this account</span> : (
                <span>
                  <span className={cls(x.payout >= 0.6 ? 'pos' : x.payout < 0.3 ? 'neg' : '')}>{pc(x.payout)}</span> chance of {st.minPayout ? 'the minimum payout' : 'being in profit'} by {dayMonth(by)}
                  {x.breach != null && <> · <span className={cls(x.breach > 0.1 ? 'neg' : '')}>{pc(x.breach)}</span> breach risk in 4 weeks</>}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="dim row" style={{ gap: 6, fontSize: 12, margin: '10px 0 0' }}><Info size={12} /> A range from your own history, not a promise. It changes as you log trades.</p>
    </Reveal>
  );
}

/** Keep / stop / focus for next week. Highlighted at the weekend and on Monday. */
export function WeekPlan(props) {
  const { scoped, breakEven } = useApp();
  const p = useMemo(() => weekPlan(scoped, breakEven), [scoped, breakEven]);
  const wd = parseYmd(today()).getDay();
  const review = wd === 0 || wd === 6 || wd === 1;
  return (
    <Reveal className={cls('card weekplan', review && 'review')} {...props}>
      <div className="row between"><h3 style={{ margin: 0 }}>Next week</h3>{review && <span className="tag blue">Weekly review</span>}</div>
      <div className="sub" style={{ marginTop: 2 }}>From your last {p?.trades || 0} trades</div>
      {!p ? <p className="muted" style={{ marginBottom: 0 }}>Log a few more trades and a plan appears here.</p> : (
        <ul className="wp">
          <li className="keep"><ThumbsUp size={16} /><div><b>Keep</b><span>{p.keep}</span></div></li>
          <li className="stop"><Ban size={16} /><div><b>Stop</b><span>{p.stop}</span></div></li>
          <li className="focus"><Crosshair size={16} /><div><b>Focus</b><span>{p.focus}</span></div></li>
        </ul>
      )}
    </Reveal>
  );
}

const tone = (pnl, max) => (!pnl ? 'var(--panel2)' : pnl > 0 ? `color-mix(in srgb, var(--green) ${Math.round(12 + Math.min(1, pnl / max) * 55)}%, var(--panel2))` : `color-mix(in srgb, var(--red) ${Math.round(12 + Math.min(1, -pnl / max) * 55)}%, var(--panel2))`);

function Grid({ g, rowLabel = (r) => r, colLabel = (c) => c, hidePnl, title, sub }) {
  if (!g.rows.length || !g.cols.length) return <div className="ins-card"><h4>{title}</h4><p className="muted">Not enough tagged trades yet.</p></div>;
  const max = Math.max(1, ...g.rows.flatMap((r) => g.cols.map((c) => Math.abs(g.cell(r, c).pnl))));
  return (
    <div className="ins-card">
      <h4>{title}</h4>{sub && <div className="sub" style={{ fontSize: 12.5, marginBottom: 8 }}>{sub}</div>}
      <div style={{ overflowX: 'auto' }}>
        <div className="ins-grid" style={{ gridTemplateColumns: `minmax(90px,1.2fr) repeat(${g.cols.length}, minmax(70px,1fr))` }}>
          <span />{g.cols.map((c) => <span key={c} className="hm-col">{colLabel(c)}</span>)}
          {g.rows.map((r) => [
            <span key={`${r}n`} className="hm-name"><b className="ell">{rowLabel(r)}</b></span>,
            ...g.cols.map((c) => { const x = g.cell(r, c); return (
              <span key={`${r}${c}`} className="ins-cell" style={{ background: tone(x.pnl, max) }} title={`${rowLabel(r)} · ${colLabel(c)}: ${x.n} trades`}>
                {x.n ? <><b>{hidePnl ? '•••' : m0(x.pnl)}</b><small>{x.n}t{x.wr != null ? ` · ${x.wr.toFixed(0)}%` : ''}</small></> : <small className="dim">—</small>}
              </span>
            ); }),
          ])}
        </div>
      </div>
    </div>
  );
}

/** Strategy page: where your edge is, and where it leaks */
export function StrategyInsights(props) {
  const { scoped, breakEven, hidePnl } = useApp();
  const r = useMemo(() => edgeReport(scoped, breakEven), [scoped, breakEven]);
  if (r.count < 3) return null;
  const maxR = Math.max(1, ...r.rSpread.map((b) => b.n));
  const h = (v) => (hidePnl ? '•••' : m0(v));
  const hr = (x) => `${((x + 11) % 12) + 1}${x < 12 ? 'am' : 'pm'}`;
  return (
    <Reveal className="card ins" {...props}>
      <h3 style={{ margin: 0 }}>Where your edge is</h3>
      <div className="sub" style={{ marginTop: 2 }}>{r.count} trades · cells show P/N, trades and win rate · green makes money, red loses it</div>
      <div className="ins-wrap">
        <Grid g={r.setupSession} title="Setup × session" hidePnl={hidePnl} />
        <Grid g={r.emotionSession} title="Emotion × session" sub="Which feelings cost you in which session" hidePnl={hidePnl} />

        <div className="ins-card">
          <h4>Emotion vs result</h4>
          {r.emotions.length ? (
            <table className="tbl tr-tbl ins-tbl"><thead><tr><th>Felt</th><th className="r">Trades</th><th className="r">Win %</th><th className="r">Avg</th><th className="r">Total</th></tr></thead>
              <tbody>{r.emotions.map((x) => (
                <tr key={x.e}><td><span className={cls('tag', x.pos ? 'green' : 'red')}>{x.e}</span></td><td className="r mono">{x.n}</td><td className="r mono">{x.wr == null ? '—' : `${x.wr.toFixed(0)}%`}</td><td className={cls('r mono', x.avg >= 0 ? 'pos' : 'neg')}>{h(x.avg)}</td><td className={cls('r mono', x.pnl >= 0 ? 'pos' : 'neg')}>{h(x.pnl)}</td></tr>
              ))}</tbody></table>
          ) : <p className="muted">Tag how you felt on each trade (Quick Log asks now).</p>}
        </div>

        <div className="ins-card">
          <h4>R-multiple spread</h4>
          <div className="rbars">{r.rSpread.map((b) => (
            <div key={b.label} className="rbar"><i style={{ height: `${(b.n / maxR) * 100}%`, background: b.neg ? 'var(--red)' : 'var(--green)' }} /><b>{b.n}</b><small>{b.label}</small></div>
          ))}</div>
          <div className="ins-kv">
            <span>Hit the stop</span><b>{r.sl.slHitRate == null ? '—' : `${r.sl.slHitRate.toFixed(0)}%`}</b>
            <span>Target captured (winners)</span><b>{r.tpCapture == null ? '—' : `${r.tpCapture.toFixed(0)}%`}</b>
          </div>
        </div>

        <div className="ins-card">
          <h4>How trades ended</h4>
          {r.hasExit ? (
            <table className="tbl tr-tbl ins-tbl"><thead><tr><th>Exit</th><th className="r">Trades</th><th className="r">Win %</th><th className="r">P/N</th></tr></thead>
              <tbody>{r.exits.filter((x) => x.n).map((x) => <tr key={x.k}><td>{x.label}</td><td className="r mono">{x.n}</td><td className="r mono">{x.wr == null ? '—' : `${x.wr.toFixed(0)}%`}</td><td className={cls('r mono', x.pnl >= 0 ? 'pos' : 'neg')}>{h(x.pnl)}</td></tr>)}</tbody></table>
          ) : <p className="muted">New trades record how they ended (TP, SL, manual, breakeven).</p>}
          <h4 style={{ marginTop: 14 }}>Stop discipline</h4>
          {r.sl.tracked ? (
            <div className="ins-kv">
              <span>Score (stop not moved further)</span><b className={r.sl.score >= 90 ? 'pos' : r.sl.score < 70 ? 'neg' : ''}>{r.sl.score.toFixed(0)}%</b>
              <span>Moved further</span><b>{r.sl.wider}× · {h(r.sl.widerPnl)}</b>
              <span>Cost on the ones that lost</span><b className="neg">{h(r.sl.widerLossCost)}</b>
              <span>Moved closer</span><b>{r.sl.tighter}×</b>
            </div>
          ) : <p className="muted">Answer "Did you move your stop?" in Quick Log to see this.</p>}
        </div>

        <Grid g={r.dayHour} title="Best days and times" sub="By entry hour" rowLabel={r.dayHour.rowLabel} colLabel={hr} hidePnl={hidePnl} />
      </div>
    </Reveal>
  );
}
