import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { AppProvider } from './store/AppContext.jsx';
import App from './App.jsx';
// Self-hosted fonts (no third-party font requests): Inter for text, JetBrains Mono for numbers, Space Grotesk for Terminal headings
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/space-grotesk';
import './styles.css';
import './workspace.css';
import './progress.css';
import './aurora.css';
import { warmUp } from './api/http.js';
import { registerWorker } from './lib/push.js';

// Only the standalone sample build seeds a fictional account. Never hit the HTTP API here.
if (import.meta.env.VITE_DEMO === 'true' && import.meta.env.VITE_SAMPLE_START === 'true') {
  const { api, getToken } = await import('./api/index.js');
  if (!getToken() && api.demo) {
    try { await api.sample(); } catch { /* fall back to the demo welcome screen */ }
  }
}
if (import.meta.env.VITE_DEMO !== 'true') warmUp();
registerWorker();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <AppProvider><App /></AppProvider>
    </MotionConfig>
  </StrictMode>
);
