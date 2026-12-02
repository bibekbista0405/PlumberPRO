import React, { createContext, useCallback, useContext, useState } from 'react';
import { motion } from 'framer-motion';
import Icon from './Icon';
import { Button, Screen, Sheet, Segmented, Empty } from './kit';
import { Bubbles, EmptyArt, Logo } from './art';
import { useAuth, useTheme } from '../state/app';
import { useNav } from '../state/nav';
import { useLang, setLang } from '../lib/i18n';
import { usePerf, setPerfMode } from '../lib/perf';

const REASONS = {
  book: ['Sign in to confirm your booking', 'Your details are saved, so you can pick up right where you left off.'],
  bookings: ['Sign in to see your bookings', 'Follow every job from “confirmed” to “done”.'],
  chat: ['Sign in to chat with plumbers', 'Message your plumber about access, timing and details.'],
  notifications: ['Sign in for alerts', 'Get notified when a plumber accepts or arrives.'],
  default: ['Sign in to continue', 'Create a free account in under a minute.'],
};

const GateCtx = createContext(() => true);
// gate('book') -> true when signed in; otherwise opens the sign-in sheet and returns false
export const useGate = () => useContext(GateCtx);

export function GateProvider({ children }) {
  const { user } = useAuth(); const nav = useNav();
  const [reason, setReason] = useState(null);
  const gate = useCallback((why = 'default') => { if (user) return true; setReason(why); return false; }, [user]);
  const [title, text] = REASONS[reason] || REASONS.default;
  const go = (mode) => { setReason(null); setTimeout(() => nav.push('Auth', { mode }), 120); };
  return (
    <GateCtx.Provider value={gate}>
      {children}
      <Sheet open={!!reason} onClose={() => setReason(null)}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '4px 4px 6px' }}>
          <div className="blob" style={{ width: 92, height: 92 }}><Icon name="lock" size={36} stroke={1.9} /></div>
          <h3 style={{ marginTop: 10 }}>{title}</h3>
          <p className="sub" style={{ marginBottom: 18, maxWidth: 290 }}>{text}</p>
          <div style={{ display: 'grid', gap: 10, width: '100%' }}>
            <Button onClick={() => go('login')}>Sign in</Button>
            <Button variant="soft" onClick={() => go('register')}>Create account</Button>
            <Button variant="ghost" onClick={() => setReason(null)}>Not now</Button>
          </div>
        </div>
      </Sheet>
    </GateCtx.Provider>
  );
}

export function SignInPill() {
  const nav = useNav();
  return <button onClick={() => nav.push('Auth', { mode: 'login' })} style={{ height: 38, padding: '0 16px', borderRadius: 19, background: 'var(--primary)', color: '#fff', fontWeight: 800, fontSize: 13.5, boxShadow: '0 6px 16px color-mix(in srgb,var(--primary) 35%,transparent)' }}>Sign in</button>;
}

export function LockedPanel({ kind }) {
  const gate = useGate(); const nav = useNav();
  const cfg = kind === 'chat'
    ? { large: 'Messages', icon: 'chat', title: 'Chat with your plumber', text: 'Sign in to message plumbers about your bookings.' }
    : { large: 'My bookings', icon: 'calendar', title: 'Track your jobs', text: 'Sign in to book a plumber and follow every job from request to done.' };
  return (
    <Screen tabbed large={cfg.large} title={cfg.large} right={<SignInPill />}>
      <Empty art={<EmptyArt icon={cfg.icon} />} title={cfg.title} text={cfg.text}
        action={<div style={{ display: 'grid', gap: 10, width: 260 }}><Button onClick={() => nav.push('Auth', { mode: 'login' })}>Sign in</Button><Button variant="soft" onClick={() => nav.push('Auth', { mode: 'register' })}>Create account</Button>
          <button className="link" style={{ padding: 8 }} onClick={() => nav.setTab('explore')}>Keep browsing plumbers</button></div>} />
    </Screen>
  );
}

export function GuestProfile() {
  const nav = useNav(); const theme = useTheme(); const lang = useLang(); const perf = usePerf();
  const perks = [['calendar', 'Book in under a minute', 'Pick the problem, a time, add a photo.'], ['chat', 'Chat & track every job', 'Live status and messages with your plumber.'], ['bell', 'Job alerts', 'Know the moment a plumber accepts or arrives.']];
  return (
    <Screen tabbed large="Profile" title="Profile">
      <div style={{ padding: '0 18px 24px' }}>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} style={{ position: 'relative', overflow: 'hidden', borderRadius: 28, padding: '26px 22px 22px', color: '#fff', background: 'linear-gradient(150deg,#0a3f37,#0f6659 60%,#13897a)', boxShadow: '0 18px 40px rgba(15,102,89,.3)', marginBottom: 16 }}>
          <Bubbles count={6} />
          <div style={{ position: 'relative' }}>
            <Logo size={52} animate={false} />
            <h2 style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-.04em', margin: '14px 0 4px' }}>Join PlumbPro</h2>
            <p style={{ opacity: .85, marginBottom: 18 }}>You’re browsing as a guest. Create a free account to book and chat.</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button onClick={() => nav.push('Auth', { mode: 'register' })} style={{ height: 50, borderRadius: 16, background: '#fff', color: '#0a3f37', fontWeight: 800 }}>Create account</button>
              <button onClick={() => nav.push('Auth', { mode: 'login' })} style={{ height: 50, borderRadius: 16, background: 'rgba(255,255,255,.16)', color: '#fff', fontWeight: 800, border: '1.5px solid rgba(255,255,255,.4)' }}>Sign in</button>
            </div>
          </div>
        </motion.div>
        <div className="card" style={{ marginBottom: 16 }}>
          {perks.map(([ic, t, s]) => <div key={t} className="kv" style={{ alignItems: 'center' }}><i className="ic"><Icon name={ic} size={18} /></i><div><span>{t}</span><div className="sub" style={{ fontSize: 12.5 }}>{s}</div></div></div>)}
        </div>
        <div className="card" style={{ padding: 16, marginBottom: 16 }}>
          <b style={{ display: 'block', marginBottom: 10 }}>Language</b>
          <Segmented value={lang} onChange={setLang} options={[{ value: 'ne', label: 'नेपाली' }, { value: 'en', label: 'English' }]} />
          <b style={{ display: 'block', margin: '16px 0 10px' }}>Animations</b>
          <Segmented value={perf.mode} onChange={setPerfMode} options={[{ value: 'full', label: 'Full' }, { value: 'balanced', label: 'Balanced' }, { value: 'light', label: 'Lighter' }]} />
          <p className="sub" style={{ fontSize: 12.5, marginTop: 8 }}>Light: for older phones, fewer effects</p>
        </div>
        <div className="card" style={{ padding: 16, marginBottom: 16 }}>
          <b style={{ display: 'block', marginBottom: 10, letterSpacing: '-.02em' }}>Appearance</b>
          <Segmented value={theme.mode} onChange={theme.set} options={[{ value: 'system', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
        </div>
        <p className="sub" style={{ textAlign: 'center', fontSize: 12.5 }}>PlumbPro · UI {typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev'}</p>
      </div>
    </Screen>
  );
}
