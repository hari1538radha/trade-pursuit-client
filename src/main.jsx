import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { AppProvider } from './store/AppContext.jsx';
import App from './App.jsx';
// Self-hosted fonts (no third-party font requests): Inter for text, JetBrains Mono for numbers, Space Grotesk for Terminal headings
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/playfair-display'; // serif headings (Luxe theme)
import './styles.css';
import { warmUp } from './api/http.js';

if (import.meta.env.VITE_DEMO !== 'true') warmUp();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <AppProvider><App /></AppProvider>
    </MotionConfig>
  </StrictMode>
);
