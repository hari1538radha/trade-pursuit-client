import { Link } from 'react-router-dom';
import { ArrowUpRight, Globe2, Clock, Monitor, ClipboardList } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NAV, MARKET_TOOLS } from '../lib/pages.js';
import { useApp } from '../store/AppContext.jsx';
const regions = [
  {
    market: 'IN',
    title: 'India',
    zone: 'Asia/Kolkata',
    venues: 'NSE / BSE · INR',
    instruments: ['NIFTY', 'BANKNIFTY', 'SENSEX'],
    type: 'options',
  },
  {
    market: 'US',
    title: 'United States',
    zone: 'America/New_York',
    venues: 'US options / futures · USD',
    instruments: ['SPY', 'QQQ', 'ES', 'NQ'],
    type: 'options',
  },
];
const desks = [
  ['MON', 'Market monitor'],
  ['WATCH', 'Watchlists'],
  ['CHART', 'Chart wall'],
  ['DESK', 'Gold & Nasdaq'],
  ['CAL', 'Economic calendar'],
  ['SECT', 'Sector rotation'],
];
const descriptions = {
  options: 'Strikes, open interest and changes',
  stocks: 'Indian stock scanner',
  levels: 'Gold, silver and Nasdaq daily ranges',
  goldbach: 'Dealing ranges and price levels',
  news: 'Economic releases and market events',
};
export default function Markets() {
  const { hiddenPages, can, canTerminal, contractPlans, mode } = useApp();
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  const tools = NAV.filter(
    (n) => MARKET_TOOLS.includes(n.key) && !hiddenPages.has(n.key) && (!n.perm || can(n.perm)),
  );
  return (
    <div className="page pr-page">
      <div className="row between wrap">
        <div>
          <div className="eyebrow">Research</div>
          <h1>Market Tools</h1>
        </div>
        {canTerminal && (
          <Link className="btn primary" to="/terminal">
            <Monitor size={17} /> Open terminal
          </Link>
        )}
      </div>
      <div className="pr-regions">
        {regions.map(({ market, title, zone, venues, instruments }) => {
          const plans = contractPlans.filter((t) => t.market === market);
          return (
            <div className="card pr-region" key={market}>
              <div className="row between wrap">
                <h2 className="row">
                  <Globe2 size={20} />
                  {title}
                </h2>
                <span className="row small">
                  <Clock size={14} />
                  {time.toLocaleString('en-GB', {
                    timeZone: zone,
                    weekday: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZoneName: 'short',
                  })}
                </span>
              </div>
              <p>{venues}</p>
              <small>Start a plan for</small>
              <div className="row wrap">
                {instruments.map((s) => (
                  <Link
                    className="btn sm"
                    key={s}
                    to={
                      '/derivatives?market=' +
                      market +
                      '&plan=' +
                      s +
                      '&type=' +
                      (['NQ', 'ES'].includes(s) ? 'futures' : 'options')
                    }
                  >
                    {s} <ArrowUpRight size={14} />
                  </Link>
                ))}
              </div>
              <Link className="row" to={'/derivatives?market=' + market + '&tab=plans'}>
                <ClipboardList size={16} />
                {plans.length} saved {mode} plans <ArrowUpRight size={14} />
              </Link>
            </div>
          );
        })}
      </div>
      {!!tools.length && (
        <>
          <h3>Analysis tools</h3>
          <div className="pr-toolgrid">
            {tools.map(({ key, label, to, icon: Icon }) => (
              <Link key={key} to={to} className="card pr-tool">
                <Icon size={21} />
                <div>
                  <b>{label}</b>
                  <small>{descriptions[key]}</small>
                </div>
                <ArrowUpRight size={16} />
              </Link>
            ))}
          </div>
        </>
      )}
      {canTerminal && (
        <div className="card pr-chart">
          <h3>Terminal shortcuts</h3>
          <div className="row wrap pr-shortcuts">
            {desks
              .filter(([code]) => can('terminal:' + code))
              .map(([code, label]) => (
                <Link className="btn" key={code} to={'/terminal/' + code.toLowerCase()}>
                  {label}
                  <ArrowUpRight size={15} />
                </Link>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
