import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useMotionValue, animate } from 'framer-motion';
import { Waves, Bubbles, Logo, ArtNearby, ArtBook, ArtTrack } from '../ui/art';
import { Button } from '../ui/kit';
import { haptic, hideSplash } from '../lib/native';
import { setLang, getLang, LANGS } from '../lib/i18n';
import { usePerf, setPerfMode } from '../lib/perf';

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
const SPRING = { type: 'spring', stiffness: 170, damping: 24, mass: .9 };

// First screen of a fresh install: pick the language with two big buttons. Nepali is the default.
export function LanguageGate({ onDone }) {
  const perf = usePerf(); const cur = getLang();
  const choose = (code) => { haptic.select(); setLang(code); setTimeout(onDone, 260); };
  return (
    <motion.div className="layer" style={{ zIndex: 260, color: '#fff', background: heroBg }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.03 }} transition={{ duration: .5 }}>
      <Bubbles count={9} />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: 'calc(var(--sat) + 28px) 24px calc(var(--sab) + 22px)' }}>
        <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...SPRING, delay: .1 }} style={{ textAlign: 'center' }}>
          <Logo size={84} />
          <h1 style={{ fontSize: 30, fontWeight: 800, margin: '18px 0 4px' }}>भाषा छान्नुहोस्</h1>
          <p style={{ opacity: .85, fontSize: 16 }}>Choose your language</p>
        </motion.div>
        <div style={{ flex: 1, display: 'grid', alignContent: 'center', gap: 16 }}>
          {LANGS.map((l, n) => (
            <motion.button key={l.code} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...SPRING, delay: .25 + n * .1 }} whileTap={{ scale: .96 }} onClick={() => choose(l.code)}
              style={{ display: 'flex', alignItems: 'center', gap: 16, minHeight: 92, padding: '0 22px', borderRadius: 26, background: '#fff', color: '#0a3f37', textAlign: 'left', boxShadow: cur === l.code ? '0 0 0 4px rgba(242,176,124,.9), 0 16px 40px rgba(0,0,0,.28)' : '0 16px 40px rgba(0,0,0,.22)' }}>
              <span style={{ width: 54, height: 54, borderRadius: 18, background: l.code === 'ne' ? '#0f6659' : '#c8702f', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 26, fontWeight: 800 }}>{l.code === 'ne' ? 'ने' : 'En'}</span>
              <span style={{ flex: 1 }}><b style={{ display: 'block', fontSize: 27, fontWeight: 800 }}>{l.name}</b><span style={{ opacity: .6, fontSize: 14 }}>{l.hint}</span></span>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>
            </motion.button>
          ))}
        </div>
        <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .7 }} onClick={() => { haptic.select(); setPerfMode(perf.mode === 'light' ? 'full' : 'light'); }}
          style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 18, background: 'rgba(255,255,255,.12)', color: '#fff', textAlign: 'left' }}>
          <span style={{ width: 46, height: 28, borderRadius: 14, background: perf.mode === 'light' ? '#f2b07c' : 'rgba(255,255,255,.3)', position: 'relative', flex: 'none', transition: 'background .25s' }}>
            <span style={{ position: 'absolute', top: 3, left: perf.mode === 'light' ? 21 : 3, width: 22, height: 22, borderRadius: 11, background: '#fff', transition: 'left .25s' }} />
          </span>
          <span><b style={{ display: 'block', fontSize: 14.5 }}>Older phone? Use lighter animations</b><span style={{ opacity: .75, fontSize: 12.5 }}>You can change this any time in Profile.</span></span>
        </motion.button>
      </div>
    </motion.div>
  );
}

export function Onboarding({ onDone }) {
  const [i, setI] = useState(0);
  const last = i === SLIDES.length - 1;
  const go = (n) => { if (n < 0 || n >= SLIDES.length) return; haptic.select(); setI(n); };
  return (
    <motion.div className="layer" style={{ zIndex: 250, color: '#fff', background: SLIDES[0].bg }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .45 }}>
      {SLIDES.map((S, n) => <motion.div key={`bg${n}`} style={{ position: 'absolute', inset: 0, background: S.bg }} animate={{ opacity: n === i ? 1 : 0 }} transition={{ duration: .7 }} />)}
      <Bubbles count={8} />
      <div style={{ position: 'absolute', top: 'calc(var(--sat) + 12px)', right: 14, zIndex: 5, minHeight: 48 }}>{!last && <motion.button initial={{ opacity: 0 }} animate={{ opacity: .9 }} style={{ color: '#fff', fontWeight: 700, padding: '12px 14px', fontSize: 16 }} onClick={() => onDone(false)}>Skip</motion.button>}</div>
      <motion.div style={{ position: 'absolute', inset: 0 }} drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={.2} onDragEnd={(_, p) => { if (p.offset.x < -60 || p.velocity.x < -400) go(i + 1); else if (p.offset.x > 60 || p.velocity.x > 400) go(i - 1); }}>
        {SLIDES.map((S, n) => { const Art = S.art; const off = n - i; return (
          <motion.div key={n} initial={false} animate={{ x: `${off * 100}%`, opacity: off === 0 ? 1 : 0, scale: off === 0 ? 1 : .94 }} transition={SPRING} style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', pointerEvents: off === 0 ? 'auto' : 'none' }} aria-hidden={off !== 0}>
            <div style={{ flex: 1, display: 'grid', placeItems: 'center', paddingTop: 'var(--sat)' }}>
              <motion.div animate={{ y: off === 0 ? 0 : 16 }} transition={SPRING}><Art /></motion.div>
            </div>
            <div style={{ padding: '0 28px 150px', minHeight: 260 }}>
              <h1 style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-.04em', lineHeight: 1.1, margin: '0 0 12px' }}>{S.title}</h1>
              <p style={{ fontSize: 17, lineHeight: 1.5, opacity: .9 }}>{S.text}</p>
            </div>
          </motion.div>); })}
      </motion.div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '0 28px calc(var(--sab) + 26px)', zIndex: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="dots">{SLIDES.map((_, n) => <i key={n} className={n === i ? 'on' : ''} onClick={() => go(n)} />)}</div>
          <motion.button whileTap={{ scale: .94 }} onClick={() => (last ? onDone(false) : go(i + 1))} layout transition={SPRING} style={{ height: 60, minWidth: 60, padding: last ? '0 28px' : 0, borderRadius: 30, background: '#fff', color: '#0a3f37', fontWeight: 800, fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 12px 30px rgba(0,0,0,.25)' }}>
            {last ? 'Explore the app' : <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>}
          </motion.button>
        </div>
        <div style={{ minHeight: 50, marginTop: 8 }}>{last && <motion.button initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} onClick={() => onDone(true)} style={{ display: 'block', margin: '0 auto', color: '#fff', fontWeight: 700, opacity: .95, padding: 12, fontSize: 15.5 }}>I already have an account · Sign in</motion.button>}</div>
      </div>
    </motion.div>
  );
}
