import { useMemo, useState } from 'react';
import { useTerminal, useNow } from '../live.jsx';
import { Panel, Info, Age, cx } from '../ui.jsx';
import { tagHeadline } from '../../lib/macro.js';
import { ArrowUp, ArrowDown, ExternalLink } from 'lucide-react';

const REGIONS = ['All', 'US', 'India', 'Global', 'Central banks'];
const Dir = ({ v }) => (v > 0 ? <ArrowUp size={12} className="up" /> : v < 0 ? <ArrowDown size={12} className="dn" /> : <span className="t-dim">·</span>);

export default function News() {
  const { news } = useTerminal();
  const now = useNow();
  const [region, setRegion] = useState('All');
  const [theme, setTheme] = useState('All');
  const [q, setQ] = useState('');
  const tagged = useMemo(() => news.map((h) => ({ ...h, ...tagHeadline(h.title) })), [news]);
  const counts = useMemo(() => { const c = {}; for (const h of tagged) if (now - h.at < 24 * 3600e3) for (const t of h.themes) c[t] = (c[t] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]); }, [tagged, Math.floor(now / 60e3)]); // eslint-disable-line
  const list = tagged.filter((h) => (region === 'All' || h.region === region) && (theme === 'All' || h.themes.includes(theme)) && (!q || h.title.toLowerCase().includes(q.toLowerCase())));
  const tilt = (k) => { const xs = tagged.filter((h) => now - h.at < 24 * 3600e3 && h[k]); return [xs.filter((h) => h[k] > 0).length, xs.filter((h) => h[k] < 0).length]; };
  const [gu, gd] = tilt('gold'), [nu, nd] = tilt('nq');
  return (
    <>
      <div className="t-title"><h1>NEWS · Live news</h1><p>Central banks, US, India and global market headlines, pushed the moment the feeds publish them. New items flash amber.</p><Info k="news" /></div>
      <div className="t-grid">
        <Panel className="c9" title={`Headlines · ${list.length}`} right={<span className="t-row"><input className="t-in" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 160 }} /><div className="t-seg">{REGIONS.map((r) => <button key={r} className={cx(region === r && 'on')} onClick={() => setRegion(r)}>{r.toUpperCase()}</button>)}</div></span>}>
          <div className="t-row" style={{ marginBottom: 6 }}>{['All', ...counts.map(([k]) => k)].map((t) => <button key={t} className={cx('t-btn sm', theme === t && 'on')} onClick={() => setTheme(t)}>{t}</button>)}</div>
          <div className="t-news">
            {list.slice(0, 200).map((h) => (
              <div key={h.id || h.title} className={cx(h.fresh && now - h.fresh < 6000 && 'fresh')}>
                <span className="meta"><i>{h.source}</i><Age t={h.at} /><br />{h.region}</span>
                <span>{h.link ? <a href={h.link} target="_blank" rel="noopener noreferrer">{h.title} <ExternalLink size={11} /></a> : h.title}
                  {(h.themes.length > 0 || h.reads.length > 0) && <span className="t-tags">{h.themes.map((t) => <span key={t}>{t}</span>)}{h.reads.map((r) => <span key={r} className="t-cy">{r}</span>)}</span>}</span>
                <span className="mono t-mut" style={{ fontSize: 10.5, textAlign: 'right' }} title="Keyword read for gold / Nasdaq">G <Dir v={h.gold} /><br />N <Dir v={h.nq} /></span>
              </div>
            ))}
            {!list.length && <div className="t-dim" style={{ display: 'block' }}>{news.length ? 'Nothing matches these filters.' : 'Waiting for the first headlines…'}</div>}
          </div>
        </Panel>
        <Panel className="c3" title="Last 24 hours" info="news">
          <div className="t-kv"><span>Headlines</span><b>{tagged.filter((h) => now - h.at < 24 * 3600e3).length}</b><span>Gold: supportive / negative</span><b><span className="up">{gu}</span> / <span className="dn">{gd}</span></b><span>Nasdaq: supportive / negative</span><b><span className="up">{nu}</span> / <span className="dn">{nd}</span></b></div>
          <div className="t-pt" style={{ margin: '10px 0 4px' }}>Themes</div>
          <div className="t-kv">{counts.map(([k, n]) => [<span key={k}>{k}</span>, <b key={`${k}n`}>{n}</b>])}</div>
          <div className="t-note">Keyword sorting, not a person or an AI reading the story: a quick map of what the news flow is about, not a signal. Sources: Federal Reserve, ECB, RBI, Investing.com, MarketWatch, CNBC, BBC, FXStreet, Economic Times, Moneycontrol, Mint, Business Standard. Feeds that don’t answer are skipped.</div>
        </Panel>
      </div>
    </>
  );
}
