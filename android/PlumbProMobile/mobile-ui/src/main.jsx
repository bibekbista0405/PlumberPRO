import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import './styles/art.css';
import App from './App';

// Weaker phones (few cores / little RAM) get a lighter look: no live blur, fewer decorative loops.
try {
  const weak = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || (navigator.deviceMemory && navigator.deviceMemory <= 3);
  if (weak) document.documentElement.setAttribute('data-lite', '');
} catch { /* ignore */ }

createRoot(document.getElementById('root')).render(<App />);
