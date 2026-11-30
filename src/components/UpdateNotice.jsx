import { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

// The app is a single page: after a new version is deployed, an open tab keeps running the old code.
// Every 5 minutes (and when you come back to the tab) this checks whether the site's main script changed,
// and offers a one-click reload. Data itself never needs a reload: it refreshes on its own.
const current = () => document.querySelector('script[type="module"][src*="/assets/index-"]')?.getAttribute('src') || null;

export default function UpdateNotice() {
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (import.meta.env.DEV || import.meta.env.VITE_DEMO === 'true') return undefined;
    const mine = current();
    if (!mine) return undefined;
    let stop = false;
    const check = async () => {
      if (stop || document.hidden) return;
      try {
        const html = await (await fetch(`/?v=${Date.now()}`, { cache: 'no-store' })).text();
        const m = html.match(/src="([^"]*\/assets\/index-[^"]+\.js)"/);
        if (m && m[1] !== mine) setReady(true);
      } catch { /* offline: try later */ }
    };
    const id = setInterval(check, 5 * 60e3);
    document.addEventListener('visibilitychange', check);
    return () => { stop = true; clearInterval(id); document.removeEventListener('visibilitychange', check); };
  }, []);
  if (!ready || hidden) return null;
  return (
    <div className="update-notice" role="status">
      <RefreshCw size={15} />
      <span>A new version of Trade Pursuit is ready.</span>
      <button className="btn sm primary" onClick={() => window.location.reload()}>Reload</button>
      <button className="icon-btn" onClick={() => setHidden(true)} aria-label="Later"><X size={14} /></button>
    </div>
  );
}
