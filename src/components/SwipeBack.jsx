import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { isNative } from '../lib/native.js';
import { isStandalone } from '../lib/push.js';

/**
 * iPhone-style swipe from the left edge to go back, for the Home Screen app and the Xcode app
 * (Safari in the browser already has its own). Moves the page with your finger at 60 fps by
 * writing the transform directly, then goes back if you pass a third of the screen or flick.
 */
export default function SwipeBack({ target }) {
  const nav = useNavigate();
  const loc = useLocation();
  const st = useRef(null);
  useEffect(() => {
    if (!(isNative() || isStandalone())) return undefined;
    const el = () => target.current;
    const shade = document.createElement('div');
    shade.className = 'swipe-shade';
    document.body.appendChild(shade);
    const down = (e) => {
      const t = e.touches[0];
      if (t.clientX > 24 || e.touches.length > 1 || loc.key === 'default' || document.querySelector('.overlay')) return;
      st.current = { x: t.clientX, y: t.clientY, t: performance.now(), dx: 0, locked: null };
    };
    const move = (e) => {
      const s = st.current; if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x, dy = t.clientY - s.y;
      if (s.locked == null && Math.abs(dx) + Math.abs(dy) > 8) s.locked = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
      if (s.locked !== 'x') { if (s.locked === 'y') st.current = null; return; }
      e.preventDefault();
      s.dx = Math.max(0, dx);
      const n = el(); if (!n) return;
      n.style.transition = 'none';
      n.style.transform = `translate3d(${s.dx}px,0,0)`;
      n.style.boxShadow = '-12px 0 30px -18px rgba(36,28,84,.5)';
      shade.style.opacity = String(Math.max(0, 0.25 - (s.dx / window.innerWidth) * 0.25));
      shade.style.display = 'block';
    };
    const up = () => {
      const s = st.current; st.current = null;
      const n = el(); if (!s || !n || s.locked !== 'x') return;
      const v = s.dx / Math.max(1, performance.now() - s.t); // px per ms
      const go = s.dx > window.innerWidth / 3 || (v > 0.5 && s.dx > 40);
      n.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)';
      n.style.transform = go ? 'translate3d(100%,0,0)' : 'translate3d(0,0,0)';
      shade.style.display = 'none';
      setTimeout(() => {
        if (go) nav(-1);
        requestAnimationFrame(() => { n.style.transition = ''; n.style.transform = ''; n.style.boxShadow = ''; });
      }, 220);
    };
    window.addEventListener('touchstart', down, { passive: true });
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', up);
    window.addEventListener('touchcancel', up);
    return () => {
      window.removeEventListener('touchstart', down); window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', up); window.removeEventListener('touchcancel', up);
      shade.remove();
    };
  }, [loc.key]); // eslint-disable-line
  return null;
}
