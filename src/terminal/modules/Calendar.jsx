import { useState } from 'react';
import { useTerminal, useDataset, useNow } from '../live.jsx';
import { Panel, Info, Loading, Err, Pill, cx } from '../ui.jsx';
import { classifyEvent } from '../../lib/macro.js';

const CUR = ['USD', 'EUR', 'GBP', 'JPY', 'CNY', 'AUD', 'CAD', 'CHF', 'NZD'];
const until = (t, now) => { const m = Math.round((t - now) / 60e3); if (m < 0) return `${Math.abs(m) < 60 ? `${-m}m` : `${Math.round(-m / 60)}h`} ago`; const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60); return d ? `in ${d}d ${h}h` : h ? `in ${h}h ${m % 60}m` : `in ${m}m`; };

export default function Calendar() {
  const { api } = useTerminal();
  const now = useNow();
  const C = useDataset('calendar', () => api.terminal.calendar(), { ttl: 20 * 60e3 });
  const [cur, setCur] = useState(['USD', 'EUR', 'GBP', 'JPY', 'CNY']);
  const [imp, setImp] = useState('high+medium');
  const [open, setOpen] = useState(null);
  if (C.loading && !C.data) return <><Head /><Loading what="the calendar" /></>;
  if (C.error && !C.data) return <><Head /><Err msg={C.error} retry={() => C.reload(true)} /></>;
  const ev = (C.data.events || []).filter((e) => cur.includes(e.currency) && (imp === 'all' ? e.impact !== 'holiday' : imp === 'high' ? e.impact === 'high' : ['high', 'medium'].includes(e.impact))).map((e) => ({ ...e, at: Date.parse(e.date), ...classifyEvent(e.title) }));
  const days = {};
  for (const e of ev) (days[new Date(e.at).toDateString()] ||= []).push(e);
  const nextOfficial = ['CPI', 'NFP', 'FOMC'].map((t) => (C.data.official || []).find((e) => e.type === t && e.at > now)).filter(Boolean);
  return (
    <>
      <Head />
      <div className="t-grid">
        <Panel className="c8" title="Economic calendar · this week and next" info="calendar" right={<span className="t-row">
          <div className="t-seg">{CUR.map((c) => <button key={c} className={cx(cur.includes(c) && 'on')} onClick={() => setCur((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]))}>{c}</button>)}</div>
          <div className="t-seg">{[['high', 'HIGH'], ['high+medium', 'HIGH+MED'], ['all', 'ALL']].map(([k, l]) => <button key={k} className={cx(imp === k && 'on')} onClick={() => setImp(k)}>{l}</button>)}</div>
        </span>}>
          {C.data.errors?.calendar && <div className="t-err">⚠ Calendar feed: {C.data.errors.calendar}</div>}
          {!ev.length && <div className="t-dim">Nothing matches these filters.</div>}
          {Object.entries(days).map(([d, list]) => (
            <div key={d} style={{ marginBottom: 8 }}>
              <div className={cx('t-pt')} style={{ padding: '4px 0', borderBottom: '1px solid var(--line)', color: new Date(d).toDateString() === new Date(now).toDateString() ? 'var(--t-cyan)' : undefined }}>{new Date(list[0].at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}</div>
              <table className="t-tbl"><tbody>{list.map((e) => (
                [<tr key={e.id} className="click" onClick={() => setOpen(open === e.id ? null : e.id)} style={e.at < now ? { opacity: 0.5 } : null}>
                  <td className="txt mono" style={{ width: 52 }}>{new Date(e.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</td>
                  <td style={{ width: 40 }}><span className={cx('t-pill', e.impact === 'high' ? 'dn' : e.impact === 'medium' ? 'amb' : '')}>{e.currency}</span></td>
                  <td className="txt">{e.title}</td>
                  <td className="t-mut">{e.actual ? <b className="t-amb">{e.actual}</b> : null}{e.forecast ? ` f ${e.forecast}` : ''}{e.previous ? ` · p ${e.previous}` : ''}</td>
                  <td className="t-mut" style={{ width: 90 }}>{until(e.at, now)}</td>
                </tr>,
                open === e.id && <tr key={`${e.id}-x`}><td /><td colSpan={4} className="txt t-mut" style={{ fontSize: 12 }}>{e.text || 'No typical reaction on file for this release.'}</td></tr>]
              ))}</tbody></table>
            </div>
          ))}
          <div className="t-note">Your local time. Tap a row for how markets usually react. Forecasts are consensus estimates; the surprise (actual minus forecast) is what moves prices <Info k="surprise" />.</div>
        </Panel>
        <Panel className="c4" title="Next US releases (official dates)" info="schedule">
          {nextOfficial.map((e) => <div key={e.type} style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}><div className="t-row" style={{ justifyContent: 'space-between' }}><b>{e.label}</b><Pill tone="cy">{until(e.at, now)}</Pill></div><div className="t-mut mono" style={{ fontSize: 11.5 }}>{new Date(e.at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} your time</div></div>)}
          <div className="t-note">Dates from the BLS and Federal Reserve schedules. Gold and Nasdaq reactions to each are measured in DESK.</div>
        </Panel>
        <Panel className="c4" title="US Treasury auctions" info="auctions">
          {C.data.errors?.auctions && <div className="t-err">⚠ {C.data.errors.auctions}</div>}
          <table className="t-tbl"><thead><tr><th>Security</th><th>Date</th><th>Yield</th><th>Bid/cover</th></tr></thead><tbody>
            {(C.data.upcomingAuctions || []).slice(0, 5).map((a) => <tr key={`u${a.term}${a.date}`}><td className="txt">{a.term} {a.type}{a.tips ? ' TIPS' : ''}</td><td>{a.date}</td><td colSpan={2} className="t-cy">upcoming</td></tr>)}
            {(C.data.auctions || []).slice(0, 10).map((a) => <tr key={`d${a.term}${a.date}${a.cusip}`}><td className="txt">{a.term} {a.type}{a.tips ? ' TIPS' : ''}</td><td>{a.date}</td><td>{a.highYield == null ? '—' : `${a.highYield.toFixed(3)}%`}</td><td className={a.bidToCover < 2.3 ? 'dn' : a.bidToCover > 2.6 ? 'up' : ''}>{a.bidToCover?.toFixed(2) ?? '—'}</td></tr>)}
          </tbody></table>
          <div className="t-note">Source: TreasuryDirect. Low bid-to-cover (weak demand) on 10- and 30-year auctions can push yields up across the board.</div>
        </Panel>
      </div>
    </>
  );
}
const Head = () => <div className="t-title"><h1>CAL · Calendar</h1><p>What could move markets next: global economic releases, the official US dates, and Treasury auctions. Check this before opening a position.</p><Info k="schedule" /></div>;
