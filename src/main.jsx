import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { AppProvider } from './store/AppContext.jsx';
import App from './App.jsx';
// Self-hosted fonts (no third-party font requests): Inter for text, JetBrains Mono for numbers, Space Grotesk for Terminal headings
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/space-grotesk';
// Roboto for the app style (light 300 headings, 400/500/700 text)
import '@fontsource/roboto/300.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import './styles.css';
import { warmUp } from './api/http.js';
import { registerWorker } from './lib/push.js';

if (import.meta.env.VITE_DEMO !== 'true') warmUp();
registerWorker();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <AppProvider><App /></AppProvider>
    </MotionConfig>
  </StrictMode>
);
