import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useMotionValue, animate } from 'framer-motion';
import { Waves, Bubbles, Logo, ArtNearby, ArtBook, ArtTrack } from '../ui/art';
import { Button } from '../ui/kit';
import { haptic, hideSplash } from '../lib/native';

const heroBg = 'linear-gradient(165deg,#0a3f37 0%,#0f6659 55%,#13897a 100%)';

export function Splash({ onDone, ready }) {
  const [minDone, setMinDone] = useState(false);
  useEffect(() => { hideSplash(); const t = setTimeout(() => setMinDone(true), 2600); return () => clearTimeout(t); }, []);
  useEffect(() => { if (minDone && ready) onDone(); }, [minDone, ready, onDone]);
  const word = 'PlumbPro'.split('');
  return (
    <motion.div className="layer" style={{ background: heroBg, display: 'grid', placeItems: 'center', zIndex: 300 }} exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: .45 }}>
      <Bubbles count={12} />
      <div style={{ textAlign: 'center', color: '#fff', position: 'relative', zIndex: 2 }}>
        <Logo size={104} />
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 22, fontSize: 38, fontWeight: 800, letterSpacing: '-.05em' }}>
          {word.map((ch, i) => <motion.span key={i} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.2 + i * .05, type: 'spring', stiffness: 320, damping: 20 }} style={{ color: i >= 5 ? '#f2b07c' : '#fff' }}>{ch}</motion.span>)}
        </div>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: .8 }} transition={{ delay: 1.8 }} style={{ marginTop: 6, fontWeight: 600, letterSpacing: '.14em', fontSize: 11.5, textTransform: 'uppercase' }}>Service, made simpler</motion.p>
      </div>
      <motion.div initial={{ y: 90 }} animate={{ y: 0 }} transition={{ delay: .3, duration: 1.6, ease: [.22, 1, .36, 1] }} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 120 }}><Waves color="#e6f1ee" /></motion.div>
    </motion.div>
  );
}

const SLIDES = [
  { bg: 'linear-gradient(165deg,#0a3f37,#0f6659)', art: ArtNearby, title: 'Plumbers near you, verified', text: 'See trusted, reviewed professionals close to your location, with distance and availability up front.' },
  { bg: 'linear-gradient(165deg,#0f4a52,#13758a)', art: ArtBook, title: 'Book in under a minute', text: 'Pick the problem, choose a time, add a photo. Your plumber confirms right in the app.' },
  { bg: 'linear-gradient(165deg,#3a2f22,#c8702f)', art: ArtTrack, title: 'Follow every step & chat', text: 'Live job tracking from “confirmed” to “done”, with a built-in chat to the plumber.' },
];

export function Onboarding({ onDone }) {
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const last = i === SLIDES.length - 1;
  const go = (n) => { if (n < 0 || n >= SLIDES.length) return; haptic.select(); setDir(n > i ? 1 : -1); setI(n); };
  const S = SLIDES[i]; const Art = S.art;
  return (
    <motion.div className="layer" style={{ zIndex: 250, color: '#fff' }} exit={{ opacity: 0 }}>
      <motion.div style={{ position: 'absolute', inset: 0 }} animate={{ background: S.bg }} transition={{ duration: .6 }} />
      <Bubbles count={8} />
      <div style={{ position: 'absolute', top: 'calc(var(--sat) + 12px)', right: 14, zIndex: 5 }}>{!last && <button style={{ color: '#fff', fontWeight: 700, padding: 10, opacity: .85 }} onClick={() => onDone(false)}>Skip</button>}</div>
      <motion.div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }} drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={.25} onDragEnd={(_, p) => { if (p.offset.x < -60 || p.velocity.x < -400) go(i + 1); else if (p.offset.x > 60 || p.velocity.x > 400) go(i - 1); }}>
        <div style={{ flex: 1, display: 'grid', placeItems: 'center', paddingTop: 'var(--sat)' }}>
          <AnimatePresence mode="wait" custom={dir}>
            <motion.div key={i} custom={dir} initial={{ opacity: 0, x: dir * 80, scale: .92 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: dir * -80, scale: .92 }} transition={{ duration: .35 }}><Art /></motion.div>
          </AnimatePresence>
        </div>
        <div style={{ padding: '0 28px calc(var(--sab) + 28px)' }}>
          <AnimatePresence mode="wait">
            <motion.div key={i} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: .3 }} style={{ minHeight: 150 }}>
              <h1 style={{ fontSize: 33, fontWeight: 800, letterSpacing: '-.045em', lineHeight: 1.06, margin: '0 0 12px' }}>{S.title}</h1>
              <p style={{ fontSize: 16.5, lineHeight: 1.45, opacity: .86 }}>{S.text}</p>
            </motion.div>
          </AnimatePresence>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
            <div className="dots">{SLIDES.map((_, n) => <i key={n} className={n === i ? 'on' : ''} />)}</div>
            <motion.button whileTap={{ scale: .94 }} onClick={() => (last ? onDone(false) : go(i + 1))} layout style={{ height: 56, minWidth: 56, padding: last ? '0 26px' : 0, borderRadius: 28, background: '#fff', color: '#0a3f37', fontWeight: 800, fontSize: 16, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 14px 30px rgba(0,0,0,.28)' }}>
              {last ? 'Explore the app' : <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>}
            </motion.button>
          </div>
          {last && <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => onDone(true)} style={{ display: 'block', margin: '16px auto 0', color: '#fff', fontWeight: 700, opacity: .9, padding: 8 }}>I already have an account · Sign in</motion.button>}
        </div>
      </motion.div>
    </motion.div>
  );
}
