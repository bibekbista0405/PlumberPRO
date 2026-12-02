import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { usePerf } from './lib/perf';
import { ThemeProvider, ToastProvider, AuthProvider, GeoProvider, useAuth } from './state/app';
import { NavProvider } from './state/nav';
import { Splash, Onboarding } from './screens/Intro';
import Shell from './screens/Shell';
import { watchKeyboard } from './lib/native';
import { Boundary, OfflineBanner } from './ui/guard';

const seen = () => { try { return localStorage.getItem('pp_onboarded') === '1'; } catch { return true; } };

function Root() {
  const { user, ready } = useAuth();
  const [splash, setSplash] = useState(true);
  const [onboard, setOnboard] = useState(!seen());
  const doneSplash = useCallback(() => setSplash(false), []);
  const [wantAuth, setWantAuth] = useState(false);
  const doneOnboard = (openAuth) => { try { localStorage.setItem('pp_onboarded', '1'); } catch { /* ignore */ } setWantAuth(!!openAuth); setOnboard(false); };
  useEffect(() => { watchKeyboard(); }, []);
  const view = splash ? 'splash' : onboard && !user ? 'onboard' : 'app';
  return (
    <div className="app">
      {!splash && <NavProvider><Shell openAuth={wantAuth} /></NavProvider>}
      <OfflineBanner />
      <AnimatePresence>
        {view === 'splash' && <Splash key="splash" ready={ready} onDone={doneSplash} />}
        {view === 'onboard' && <Onboarding key="onboard" onDone={doneOnboard} />}
      </AnimatePresence>
    </div>
  );
}

function PerfMotion({ children }) { const p = usePerf(); return <MotionConfig reducedMotion={p.effective === 'low' ? 'always' : 'user'}>{children}</MotionConfig>; }

export default function App() {
  return <PerfMotion><Boundary><ThemeProvider><ToastProvider><AuthProvider><GeoProvider><Root /></GeoProvider></AuthProvider></ToastProvider></ThemeProvider></Boundary></PerfMotion>;
}
