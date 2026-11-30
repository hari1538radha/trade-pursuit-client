import { useMemo, useState } from 'react';
import { useTerminal } from '../live.jsx';
import { Panel, Info, Chg, cx, fmt, heat, heatText } from '../ui.jsx';
import { StrengthMeter } from '../strength.jsx';

// [currency, Yahoo pair, true if the pair is quoted as USD per unit (EUR/USD style)]
const CCY = [['USD', null], ['EUR', 'EURUSD=X', true], ['JPY', 'USDJPY=X'], ['GBP', 'GBPUSD=X', true], ['CHF', 'USDCHF=X'], ['AUD', 'AUDUSD=X', true], ['CAD', 'USDCAD=X'], ['NZD', 'NZDUSD=X', true], ['CNY', 'USDCNY=X'], ['INR', 'USDINR=X'], ['KRW', 'USDKRW=X'], ['SGD', 'USDSGD=X'], ['MXN', 'USDMXN=X'], ['BRL', 'USDBRL=X'], ['ZAR', 'USDZAR=X']];
const FLAG = { USD: 'US dollar', EUR: 'Euro', JPY: 'Japanese yen', GBP: 'British pound', CHF: 'Swiss franc', AUD: 'Australian dollar', CAD: 'Canadian dollar', NZD: 'New Zealand dollar', CNY: 'Chinese yuan', INR: 'Indian rupee', KRW: 'Korean won', SGD: 'Singapore dollar', MXN: 'Mexican peso', BRL: 'Brazilian real', ZAR: 'South African rand' };

export default function FXC() {
  const { quotes, version, openChart } = useTerminal();
  const [show, setShow] = useState('chg');
  const [set, setSet] = useState('all');
  const list = set === 'g10' ? CCY.filter(([c]) => ['USD', 'EUR', 'JPY', 'GBP', 'CHF', 'AUD', 'CAD', 'NZD'].includes(c)) : CCY;
  // units of each currency per 1 US$, now and at the previous close
  const U = useMemo(() => {
    const out = {};
    for (const [c, pair, inv] of CCY) {
      if (!pair) { out[c] = { now: 1, prev: 1 }; continue; }
      const q = quotes.get(pair); if (!q?.p || !q.pc) continue;
      out[c] = inv ? { now: 1 / q.p, prev: 1 / q.pc } : { now: q.p, prev: q.pc };
    }
    return out;
  }, [version]); // eslint-disable-line
  const have = list.filter(([c]) => U[c]);
  // value of 1 unit of a in b, and its % change today
  const cross = (a, b) => ({ rate: U[b].now / U[a].now, chg: ((U[b].now / U[a].now) / (U[b].prev / U[a].prev) - 1) * 100 });
  // strength: average % change of the currency against every other one shown
  const strength = have.map(([a]) => { const xs = have.filter(([b]) => b !== a).map(([b]) => cross(a, b).chg); return { c: a, v: xs.reduce((s, x) => s + x, 0) / (xs.length || 1) }; }).sort((x, y) => y.v - x.v);
  const smax = Math.max(0.2, ...strength.map((s) => Math.abs(s.v)));
  return (
    <>
      <div className="t-title"><h1>FXC · Currency strength</h1><p>Which currencies are strong and weak right now, how that built up through the day, and every cross rate worked out live from the US-dollar pairs.</p><Info k="strength" /></div>
      <div className="t-grid">
        <StrengthMeter />
        <Panel className="c4" title={`Strength across ${list.length} currencies today`} info="strength" right={<div className="t-seg"><button className={cx(set === 'all' && 'on')} onClick={() => setSet('all')}>ALL 15</button><button className={cx(set === 'g10' && 'on')} onClick={() => setSet('g10')}>MAJORS</button></div>}>
          {strength.map((s, i) => (
            <div key={s.c} className="t-mover" style={{ animation: `tin .35s ${i * 0.03}s both`, cursor: 'default' }}>
              <div><div><b>{s.c}</b> <span className="t-mut" style={{ fontSize: 11 }}>{FLAG[s.c]}</span></div>
                <div style={{ position: 'relative', height: 6, background: 'var(--panel3)', borderRadius: 3, marginTop: 3 }}><i style={{ position: 'absolute', top: 0, bottom: 0, borderRadius: 3, left: s.v >= 0 ? '50%' : `${50 - (Math.abs(s.v) / smax) * 50}%`, width: `${(Math.abs(s.v) / smax) * 50}%`, background: s.v >= 0 ? 'var(--t-up)' : 'var(--t-dn)', transition: 'all .6s' }} /></div></div>
              <span className="t-dim mono" style={{ fontSize: 10.5 }}>#{i + 1}</span><Chg v={s.v} />
            </div>
          ))}
          <div className="t-note">Strength = the average of a currency’s change today against each of the others shown. Strong at the top, weak at the bottom.</div>
        </Panel>
        <Panel className="c8" title={show === 'chg' ? 'Row vs column currency · % change today' : 'Price of 1 unit of the row currency in the column currency'} right={<div className="t-seg"><button className={cx(show === 'chg' && 'on')} onClick={() => setShow('chg')}>% CHANGE</button><button className={cx(show === 'rate' && 'on')} onClick={() => setShow('rate')}>CROSS RATES</button></div>}>
          <div style={{ overflowX: 'auto' }}><table className="t-tbl t-matrix">
            <thead><tr><th />{have.map(([c]) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{have.map(([a]) => (
              <tr key={a}><td className="txt"><b>{a}</b></td>{have.map(([b]) => {
                if (a === b) return <td key={b} style={{ background: 'var(--panel3)' }} />;
                const x = cross(a, b);
                const pair = CCY.find((r) => r[0] === (a === 'USD' ? b : b === 'USD' ? a : null))?.[1];
                return <td key={b} title={`1 ${a} = ${fmt(x.rate)} ${b} · ${x.chg > 0 ? '+' : ''}${x.chg.toFixed(3)}% today${pair ? ' · click for chart' : ''}`} onClick={() => pair && openChart(pair)} style={{ cursor: pair ? 'pointer' : 'default', ...(show === 'chg' ? { background: heat(x.chg, 1), color: heatText(x.chg, 1) } : {}) }}>
                  {show === 'chg' ? `${x.chg > 0 ? '+' : ''}${x.chg.toFixed(2)}` : fmt(x.rate, x.rate >= 100 ? 1 : x.rate >= 1 ? 3 : 5)}
                </td>;
              })}</tr>
            ))}</tbody>
          </table></div>
          <div className="t-note">Read across: a green cell means the row currency rose against the column currency today. Cross rates are calculated from each currency’s US-dollar rate, so they can differ slightly from a direct quote.</div>
        </Panel>
        <Panel className="c12" title="US-dollar pairs">
          <table className="t-tbl"><thead><tr><th>Pair</th><th>Last</th><th>Prev. close</th><th>%</th><th>What a rise means</th></tr></thead>
            <tbody>{CCY.filter(([, p]) => p).map(([c, p, inv]) => { const q = quotes.get(p); return <tr key={p} className="click" onClick={() => openChart(p, q?.n)}><td className="txt"><b>{q?.n || p}</b></td><td>{fmt(q?.p)}</td><td className="t-mut">{fmt(q?.pc)}</td><td><Chg v={q?.chp} /></td><td className="txt t-mut">{inv ? `${c} stronger, US$ weaker` : `US$ stronger, ${c} weaker`}</td></tr>; })}</tbody>
          </table>
        </Panel>
      </div>
    </>
  );
}
