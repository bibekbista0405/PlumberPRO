import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import './styles/art.css';
import App from './App';
import { initPerf } from './lib/perf';
import { initI18n } from './lib/i18n';
import { markReady } from './lib/updates';

initPerf();
initI18n();

createRoot(document.getElementById('root')).render(<App />);

// The UI is up: confirm this bundle works so an over-the-air update is kept (otherwise the plugin rolls back).
setTimeout(markReady, 1200);
