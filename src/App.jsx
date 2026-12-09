import { MemoryRouter, BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState, lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import { useApp } from './store/AppContext.jsx';
import { Logo } from './components/ui.jsx';
import Layout from './components/Layout.jsx';
import Auth from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Journal from './pages/Journal.jsx';
import Analytics from './pages/Analytics.jsx';
import Propfirm from './pages/Propfirm.jsx';
import Strategy from './pages/Strategy.jsx';
import Leaderboard from './pages/Leaderboard.jsx';
import Options from './pages/Options.jsx';
import Stocks from './pages/Stocks.jsx';
import Goldbach from './pages/Goldbach.jsx';
import Levels from './pages/Levels.jsx';
// The Terminal (with the Macro desk inside it) loads only when an admin opens it
const Terminal = lazy(() => import('./terminal/Terminal.jsx'));
import Notes from './pages/Notes.jsx';
import Quiz from './pages/Quiz.jsx';
import Calm from './pages/Calm.jsx';
import News from './pages/News.jsx';
import Traders from './pages/Traders.jsx';
import Money from './pages/Money.jsx';
import Payouts from './pages/Payouts.jsx';
import Life from './pages/Life.jsx';
import Access from './pages/Access.jsx';
import Today from './pages/Today.jsx';
import India from './pages/India.jsx';
import Todos from './pages/Todos.jsx';
import Discipline from './pages/Discipline.jsx';
import Body from './pages/Body.jsx';
import MyPages from './pages/MyPages.jsx';
import Profile from './pages/Profile.jsx';
import Reminders from './components/Reminders.jsx';
import { isNative } from './lib/native.js';
import UpdateNotice from './components/UpdateNotice.jsx';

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
    <Router>
      <UpdateNotice />
      {can('lifestyle') && <Reminders />}
      <Routes>
        <Route path="terminal/*" element={(canTerminal ? (<Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#000', color: '#ffb000', display: 'grid', placeItems: 'center', fontFamily: 'monospace' }}>LOADING TERMINAL…</div>}><Terminal /></Suspense>) : <Navigate to="/" replace />)} />
        <Route element={<Layout />}>
          <Route index element={isNative() && !sessionStorage.getItem('tp.home') ? <HomeOnce /> : <Dashboard />} />
          <Route path="today" element={<Today />} />
          <Route path="india" element={<India />} />
          <Route path="todos" element={admin(<Todos />, 'lifestyle')} />
          <Route path="discipline" element={admin(<Discipline />, 'lifestyle')} />
          <Route path="body" element={admin(<Body />, 'lifestyle')} />
          <Route path="pages" element={<MyPages />} />
          <Route path="profile" element={<Profile />} />
          <Route path="journal" element={<Journal />} />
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
  );
}

/** In the iPhone app, the first screen after opening is Today */
function HomeOnce() {
  sessionStorage.setItem('tp.home', '1');
  return <Navigate to="/today" replace />;
}
