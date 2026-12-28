import { MemoryRouter, BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState, lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import { useApp } from './store/AppContext.jsx';
import { Logo } from './components/ui.jsx';
import Auth from './pages/Auth.jsx';
import Reminders from './components/Reminders.jsx';
import { isNative } from './lib/native.js';
import UpdateNotice from './components/UpdateNotice.jsx';

const Layout = lazy(() => import('./components/Layout.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Journal = lazy(() => import('./pages/Journal.jsx'));
const QuantLab = lazy(() => import('./pages/QuantLab.jsx'));
const Analytics = lazy(() => import('./pages/Analytics.jsx'));
const Propfirm = lazy(() => import('./pages/Propfirm.jsx'));
const Strategy = lazy(() => import('./pages/Strategy.jsx'));
const Leaderboard = lazy(() => import('./pages/Leaderboard.jsx'));
const Options = lazy(() => import('./pages/Options.jsx'));
const Stocks = lazy(() => import('./pages/Stocks.jsx'));
const Goldbach = lazy(() => import('./pages/Goldbach.jsx'));
const Levels = lazy(() => import('./pages/Levels.jsx'));
// The Terminal (with the Macro desk inside it) loads only when an admin opens it
const Terminal = lazy(() => import('./terminal/Terminal.jsx'));
const Notes = lazy(() => import('./pages/Notes.jsx'));
const Quiz = lazy(() => import('./pages/Quiz.jsx'));
const Calm = lazy(() => import('./pages/Calm.jsx'));
const News = lazy(() => import('./pages/News.jsx'));
const Traders = lazy(() => import('./pages/Traders.jsx'));
const Money = lazy(() => import('./pages/Money.jsx'));
const Payouts = lazy(() => import('./pages/Payouts.jsx'));
const Life = lazy(() => import('./pages/Life.jsx'));
const Access = lazy(() => import('./pages/Access.jsx'));
const Today = lazy(() => import('./pages/Today.jsx'));
const Derivatives = lazy(() => import('./pages/Derivatives.jsx'));
const Progress = lazy(() => import('./pages/Progress.jsx'));
const Markets = lazy(() => import('./pages/Markets.jsx'));
const India = lazy(() => import('./pages/India.jsx'));
const Todos = lazy(() => import('./pages/Todos.jsx'));
const Discipline = lazy(() => import('./pages/Discipline.jsx'));
const Body = lazy(() => import('./pages/Body.jsx'));
const MyPages = lazy(() => import('./pages/MyPages.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));

// In-memory routing in the static preview, clean URLs when served by the API server.
const Router = import.meta.env.VITE_DEMO === 'true' ? MemoryRouter : BrowserRouter;

export default function App() {
  const { user, booting, isSuper, can, canTerminal } = useApp();
  // Admin pages: each admin opens only the sections the super admin gave them; others go back to the dashboard
  const admin = (el, key) => (can(key) ? el : <Navigate to="/" replace />);
  const superOnly = (el) => (isSuper ? el : <Navigate to="/" replace />);
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 4000); return () => clearTimeout(t); }, []);
  if (booting) return (
    <div style={{ height: '100vh', display: 'grid', placeItems: 'center', textAlign: 'center' }}>
      <div>
        <motion.div animate={{ scale: [1, 1.1, 1], opacity: [0.6, 1, 0.6] }} transition={{ repeat: Infinity, duration: 1.4 }} style={{ display: 'inline-block' }}><Logo size={48} /></motion.div>
        {slow && <p className="muted" style={{ marginTop: 18 }}>Waking up the server. The first load after a quiet spell can take up to a minute.</p>}
      </div>
    </div>
  );
  if (!user) return <Auth />;
  return (
    <Suspense fallback={<div className="tp-loading" role="status">Opening workspace…</div>}>
    <Router>
      <UpdateNotice />
      {can('lifestyle') && <Reminders />}
      <Routes>
        <Route path="terminal/*" element={(canTerminal ? (<Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#000', color: '#ffb000', display: 'grid', placeItems: 'center', fontFamily: 'monospace' }}>LOADING TERMINAL…</div>}><Terminal /></Suspense>) : <Navigate to="/" replace />)} />
        <Route element={<Layout />}>
          <Route index element={isNative() && !sessionStorage.getItem('tp.home') ? <HomeOnce /> : <Dashboard />} />
          <Route path="today" element={<Today />} />
          <Route path="derivatives" element={<Derivatives />} />
          <Route path="progress" element={<Progress />} />
          <Route path="markets" element={<Markets />} />
          <Route path="india"  element={<India />} />
          <Route path="todos" element={admin(<Todos />, 'lifestyle')} />
          <Route path="discipline" element={admin(<Discipline />, 'lifestyle')} />
          <Route path="body" element={admin(<Body />, 'lifestyle')} />
          <Route path="pages" element={<MyPages />} />
          <Route path="profile" element={<Profile />} />
          <Route path="journal" element={<Journal />} />
          <Route path="quant/:slug?" element={<QuantLab />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="propfirm" element={<Propfirm />} />
          <Route path="strategy" element={<Strategy />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="options" element={admin(<Options />, 'options')} />
          <Route path="stocks" element={admin(<Stocks />, 'stocks')} />
          <Route path="goldbach" element={admin(<Goldbach />, 'goldbach')} />
          <Route path="levels" element={admin(<Levels />, 'levels')} />
          <Route path="macro" element={<Navigate to="/terminal/desk" replace />} />
          <Route path="notes" element={admin(<Notes />, 'notes')} />
          <Route path="quiz" element={admin(<Quiz />, 'quiz')} />
          <Route path="calm" element={admin(<Calm />, 'calm')} />
          <Route path="news" element={<News />} />
          <Route path="money" element={admin(<Money />, 'money')} />
          <Route path="payouts" element={admin(<Payouts />, 'payouts')} />
          <Route path="lifestyle" element={admin(<Life />, 'lifestyle')} />
          <Route path="traders" element={admin(<Traders />, 'traders')} />
          <Route path="access" element={superOnly(<Access />)} />
          <Route path="traders/:id" element={admin(<Traders />, 'traders')} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Router>
    </Suspense>
  );
}

/** In the iPhone app, the first screen after opening is Today */
function HomeOnce() {
  sessionStorage.setItem('tp.home', '1');
  return <Navigate to="/today" replace />;
}
