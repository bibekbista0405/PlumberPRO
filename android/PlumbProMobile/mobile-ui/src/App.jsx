import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { ThemeProvider, ToastProvider, AuthProvider, GeoProvider, useAuth } from './state/app';
import { NavProvider } from './state/nav';
import { Splash, Onboarding } from './screens/Intro';
import Auth from './screens/Auth';
import Shell from './screens/Shell';
import { watchKeyboard } from './lib/native';

const seen = () => { try { return localStorage.getItem('pp_onboarded') === '1'; } catch { return true; } };

function Root() {
  const { user, ready } = useAuth();
  const [splash, setSplash] = useState(true);
  const [onboard, setOnboard] = useState(!seen());
  const doneSplash = useCallback(() => setSplash(false), []);
  const doneOnboard = () => { try { localStorage.setItem('pp_onboarded', '1'); } catch { /* ignore */ } setOnboard(false); };
  useEffect(() => { watchKeyboard(); }, []);
  const view = splash ? 'splash' : user ? `app-${user.id}` : onboard ? 'onboard' : 'auth';
  return (
    <div className="app">
      {!splash && user && <NavProvider key={user.id}><Shell /></NavProvider>}
      <AnimatePresence>
        {view === 'splash' && <Splash key="splash" ready={ready} onDone={doneSplash} />}
        {view === 'onboard' && <Onboarding key="onboard" onDone={doneOnboard} />}
        {view === 'auth' && <Auth key="auth" />}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return <ThemeProvider><ToastProvider><AuthProvider><GeoProvider><Root /></GeoProvider></AuthProvider></ToastProvider></ThemeProvider>;
}
