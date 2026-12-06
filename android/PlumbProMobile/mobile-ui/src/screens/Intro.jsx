import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useMotionValue, useTransform, animate } from 'framer-motion';
import { Waves, Bubbles, Logo, ArtNearby, ArtBook, ArtTrack } from '../ui/art';
import { Button } from '../ui/kit';
import Icon from '../ui/Icon';
import { haptic, hideSplash, askLocationPermission } from '../lib/native';
import { enablePush, pushAvailable } from '../lib/push';
import { setLang, getLang, LANGS } from '../lib/i18n';
import { usePerf, setPerfMode } from '../lib/perf';

const heroBg = 'linear-gradient(165deg,#0a3f37 0%,#0f6659 55%,#13897a 100%)';

export function Splash({ onDone, ready }) {
  const [minDone, setMinDone] = useState(false);
  useEffect(() => { hideSplash(); const t = setTimeout(() => setMinDone(true), 2400); return () => clearTimeout(t); }, []);
  useEffect(() => { if (minDone && ready) onDone(); }, [minDone, ready, onDone]);
  const word = 'PlumbPro'.split('');
  return (
    <motion.div className="layer" style={{ background: heroBg, display: 'grid', placeItems: 'center', zIndex: 300, overflow: 'hidden' }} exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: .45 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 45%, rgba(255,255,255,.16), rgba(255,255,255,0) 58%)' }} />
      <Bubbles count={14} />
      <div style={{ textAlign: 'center', color: '#fff', position: 'relative', zIndex: 2, marginTop: -30 }}>
        {/* The mark is drawn fully from frame 1 so it lines up with the native launch screen (no pop or jump). */}
        <div style={{ position: 'relative', width: 104, height: 104, margin: '0 auto' }}>
          {[0, 1].map(i => <motion.span key={i} style={{ position: 'absolute', inset: 0, borderRadius: 30, border: '2px solid rgba(255,255,255,.5)' }} initial={{ scale: 1, opacity: 0 }} animate={{ scale: 1.9, opacity: [0, .55, 0] }} transition={{ delay: .35 + i * .5, duration: 1.5, ease: 'easeOut', repeat: 1 }} />)}
          <motion.div initial={{ scale: 1 }} animate={{ scale: [1, 1.07, 1] }} transition={{ delay: .3, duration: .9, ease: 'easeInOut' }} style={{ filter: 'drop-shadow(0 14px 26px rgba(0,0,0,.28))' }}>
            <Logo size={104} animate={false} />
          </motion.div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 26, fontSize: 40, fontWeight: 800, letterSpacing: '-.05em' }}>
          {word.map((ch, i) => <motion.span key={i} initial={{ y: 26, opacity: 0, filter: 'blur(6px)' }} animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }} transition={{ delay: .45 + i * .06, type: 'spring', stiffness: 260, damping: 20 }} style={{ color: i >= 5 ? '#f0b98a' : '#fff' }}>{ch}</motion.span>)}
        </div>
        <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: .85, y: 0 }} transition={{ delay: 1.1, duration: .6 }} style={{ marginTop: 8, fontWeight: 600, letterSpacing: '.14em', fontSize: 11.5, textTransform: 'uppercase' }}>Service, made simpler</motion.p>
        <div style={{ width: 120, height: 4, borderRadius: 4, background: 'rgba(255,255,255,.2)', margin: '34px auto 0', overflow: 'hidden' }}>
          <motion.div initial={{ x: '-100%' }} animate={{ x: '0%' }} transition={{ delay: .3, duration: 2, ease: [.22, 1, .36, 1] }} style={{ width: '100%', height: '100%', borderRadius: 4, background: 'linear-gradient(90deg,#f0b98a,#fff)' }} />
        </div>
      </div>
      <motion.div initial={{ y: 90 }} animate={{ y: 0 }} transition={{ delay: .2, duration: 1.4, ease: [.22, 1, .36, 1] }} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 120 }}><Waves color="#e6f1ee" /></motion.div>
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

const CHIPS = [['Verified', 'check'], ['Reviewed', 'star'], ['Nearby', 'pin']];
const CHIPS2 = [['1 minute', 'clock'], ['Add photo', 'camera'], ['Pick time', 'calendar']];
const CHIPS3 = [['Live status', 'wrench'], ['Chat', 'chat'], ['Rate', 'star']];
const CHIP_SETS = [CHIPS, CHIPS2, CHIPS3];
const ORB = ['#3fd0b6', '#5fc3e8', '#f0a45f', '#5fc3e8', '#3fd0b6'];
const BGS = [...SLIDES.map((S) => S.bg), 'linear-gradient(165deg,#0a3f37,#11708a)', 'linear-gradient(165deg,#103f4a,#0f6659)'];
const TOTAL = 5; // 3 info slides, who-are-you, permissions

function Burst({ at }) {
  const n = 14;
  return (
    <div style={{ position: 'absolute', left: at.x, top: at.y, zIndex: 50, pointerEvents: 'none' }}>
      {Array.from({ length: n }).map((_, k) => { const ang = (k / n) * Math.PI * 2, d = 90 + (k % 3) * 38;
        return <motion.span key={k} initial={{ x: 0, y: 0, scale: .4, opacity: 1 }} animate={{ x: Math.cos(ang) * d, y: Math.sin(ang) * d + 26, scale: 1, opacity: 0 }} transition={{ duration: .85, ease: [.2, .8, .3, 1] }}
          style={{ position: 'absolute', width: 10, height: 14, marginLeft: -5, marginTop: -7, background: k % 2 ? '#f0b98a' : '#fff', borderRadius: '50% 50% 50% 50% / 62% 62% 38% 38%' }} />; })}
    </div>
  );
}


const ROLES = [
  { id: 'customer', icon: 'pin', title: 'I need a plumber', text: 'Find, book and track a repair.' },
  { id: 'plumber', icon: 'wrench', title: 'I am a plumber', text: 'Get job requests and grow my work.' },
];
const stagger = (on, k) => ({ initial: false, animate: on ? { y: 0, opacity: 1 } : { y: 26, opacity: 0 }, transition: { ...SPRING, delay: on ? .15 + k * .09 : 0 } });

function PermCard({ icon, title, text, state, onAllow, k, on }) {
  const done = state === 'granted', denied = state === 'denied', busy = state === 'busy';
  return (
    <motion.div {...stagger(on, k)} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22, background: 'rgba(255,255,255,.14)', border: '1px solid rgba(255,255,255,.22)' }}>
      <span style={{ width: 50, height: 50, borderRadius: 16, background: done ? '#3fd0b6' : 'rgba(255,255,255,.2)', display: 'grid', placeItems: 'center', flex: 'none', transition: 'background .3s' }}><Icon name={done ? 'check' : icon} size={24} stroke={2.4} /></span>
      <span style={{ flex: 1 }}><b style={{ display: 'block', fontSize: 17 }}>{title}</b><span style={{ fontSize: 13.5, opacity: .85, lineHeight: 1.35, display: 'block' }}>{denied ? 'Not allowed. You can turn it on later in Settings.' : text}</span></span>
      <motion.button whileTap={{ scale: .94 }} disabled={done || busy} onClick={onAllow} style={{ minWidth: 76, height: 44, borderRadius: 14, background: done ? 'transparent' : '#fff', color: done ? '#fff' : '#0a3f37', fontWeight: 800, fontSize: 15, opacity: busy ? .7 : 1 }}>{done ? 'On' : busy ? '…' : 'Allow'}</motion.button>
    </motion.div>
  );
}

// Steps 4 and 5 of the intro: choose a role, then switch on location and alerts.
function ExtraStep({ n, on, off, role, setRole, perm, setPerm }) {
  const wrap = { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: 'calc(var(--sat) + 78px) 24px 170px', pointerEvents: on ? 'auto' : 'none' };
  const ask = async (key, fn) => { setPerm((p) => ({ ...p, [key]: 'busy' })); haptic.select(); const r = await fn(); setPerm((p) => ({ ...p, [key]: r === 'granted' ? 'granted' : 'denied' })); if (r === 'granted') haptic.success && haptic.success(); };
  return (
    <motion.div initial={false} animate={{ x: `${off * 100}%`, opacity: on ? 1 : 0, scale: on ? 1 : .92 }} transition={SPRING} style={wrap}>
      <motion.h1 {...stagger(on, 0)} style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-.04em', lineHeight: 1.1, margin: '0 0 10px' }}>{n === 3 ? 'How will you use PlumbPro?' : 'Two quick things that help'}</motion.h1>
      <motion.p {...stagger(on, 1)} style={{ fontSize: 17, lineHeight: 1.45, opacity: .9, margin: '0 0 22px' }}>{n === 3 ? 'Pick one. You can look around first without an account.' : 'Both are optional. You can change them any time in Settings.'}</motion.p>
      <div style={{ display: 'grid', gap: 14 }}>
        {n === 3 ? ROLES.map((r, k) => { const sel = role === r.id; return (
          <motion.button key={r.id} {...stagger(on, k + 2)} whileTap={{ scale: .97 }} onClick={() => { haptic.select(); setRole(r.id); }} style={{ display: 'flex', alignItems: 'center', gap: 16, minHeight: 104, padding: '0 20px', borderRadius: 26, textAlign: 'left', color: sel ? '#0a3f37' : '#fff', background: sel ? '#fff' : 'rgba(255,255,255,.14)', border: sel ? '2px solid #f0b98a' : '1px solid rgba(255,255,255,.25)', boxShadow: sel ? '0 14px 32px rgba(0,0,0,.25)' : 'none', transition: 'background .3s, color .3s, box-shadow .3s' }}>
            <span style={{ width: 58, height: 58, borderRadius: 19, display: 'grid', placeItems: 'center', background: sel ? '#0f6659' : 'rgba(255,255,255,.2)', color: '#fff', flex: 'none', transition: 'background .3s' }}><Icon name={r.icon} size={28} stroke={2.2} /></span>
            <span style={{ flex: 1 }}><b style={{ display: 'block', fontSize: 21 }}>{r.title}</b><span style={{ fontSize: 14.5, opacity: .8 }}>{r.text}</span></span>
            <motion.span animate={{ scale: sel ? 1 : 0, opacity: sel ? 1 : 0 }} transition={SPRING} style={{ width: 28, height: 28, borderRadius: 14, background: '#0f6659', color: '#fff', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name="check" size={16} stroke={3} /></motion.span>
          </motion.button>); })
          : <>
            <PermCard k={2} on={on} icon="pin" title="Find plumbers near you" text="Uses your location to show who is close." state={perm.loc} onAllow={() => ask('loc', askLocationPermission)} />
            <PermCard k={3} on={on} icon="bell" title="Job and chat alerts" text="A sound and a notification when a plumber answers." state={perm.push} onAllow={() => ask('push', async () => (pushAvailable ? enablePush() : 'denied'))} />
          </>}
      </div>
    </motion.div>
  );
}

export function Onboarding({ onDone }) {
  const [i, setI] = useState(0);
  const [burst, setBurst] = useState(null);
  const [role, setRole] = useState('customer');
  const [perm, setPerm] = useState({ loc: 'idle', push: 'idle' });
  const dragX = useMotionValue(0);
  const artX = useTransform(dragX, (v) => v * .35);
  const txtX = useTransform(dragX, (v) => v * .12);
  const last = i === TOTAL - 1;
  const go = (n) => { if (n < 0 || n >= TOTAL) return; haptic.select(); setI(n); };
  const finish = (signIn, e) => {
    if (signIn) return onDone(true);
    haptic.select();
    if (e && e.currentTarget) { const r = e.currentTarget.getBoundingClientRect(); setBurst({ x: r.left + r.width / 2, y: r.top + r.height / 2, k: Date.now() }); }
    const opts = role === 'plumber' ? { auth: { mode: 'register', role: 'plumber' } } : null;
    setTimeout(() => onDone(false, opts), 520);
  };
  return (
    <motion.div className="layer" style={{ zIndex: 250, color: '#fff', background: SLIDES[0].bg, overflow: 'hidden' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.03 }} transition={{ duration: .45 }}>
      {BGS.map((bg, n) => <motion.div key={`bg${n}`} style={{ position: 'absolute', inset: 0, background: bg }} animate={{ opacity: n === i ? 1 : 0 }} transition={{ duration: .8 }} />)}
      {/* ambient light: two slow drifting orbs that change colour per slide */}
      <motion.div style={{ position: 'absolute', width: 340, height: 340, borderRadius: '50%', filter: 'blur(60px)', top: -80, left: -90, opacity: .45 }} animate={{ background: ORB[i], x: [0, 40, 0], y: [0, 30, 0] }} transition={{ background: { duration: .8 }, x: { duration: 9, repeat: Infinity, ease: 'easeInOut' }, y: { duration: 9, repeat: Infinity, ease: 'easeInOut' } }} />
      <motion.div style={{ position: 'absolute', width: 300, height: 300, borderRadius: '50%', filter: 'blur(70px)', bottom: 40, right: -100, opacity: .3 }} animate={{ background: ORB[(i + 1) % ORB.length], x: [0, -36, 0], y: [0, -28, 0] }} transition={{ background: { duration: .8 }, x: { duration: 11, repeat: Infinity, ease: 'easeInOut' }, y: { duration: 11, repeat: Infinity, ease: 'easeInOut' } }} />
      <Bubbles count={10} />
      <div style={{ position: 'absolute', top: 'calc(var(--sat) + 12px)', left: 20, right: 14, zIndex: 5, minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .3 }} style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 17, letterSpacing: '-.03em' }}><Logo size={30} animate={false} />PlumbPro</motion.div>
        <div style={{ minWidth: 70, textAlign: 'right' }}>{!last && <motion.button initial={{ opacity: 0 }} animate={{ opacity: .9 }} whileTap={{ scale: .94 }} style={{ color: '#fff', fontWeight: 700, padding: '12px 14px', fontSize: 16 }} onClick={() => finish(false)}>Skip</motion.button>}</div>
      </div>
      <motion.div style={{ position: 'absolute', inset: 0, x: dragX }} drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={.2} onDragEnd={(_, p) => { if (p.offset.x < -60 || p.velocity.x < -400) go(i + 1); else if (p.offset.x > 60 || p.velocity.x > 400) go(i - 1); }}>
        {BGS.map((_, n) => { const S = SLIDES[n]; const Art = S && S.art; const off = n - i; const on = off === 0; if (!S) return <ExtraStep key={n} n={n} on={on} off={off} role={role} setRole={setRole} perm={perm} setPerm={setPerm} />; return (
          <motion.div key={n} initial={false} animate={{ x: `${off * 100}%`, opacity: on ? 1 : 0, scale: on ? 1 : .92 }} transition={SPRING} style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', pointerEvents: on ? 'auto' : 'none' }}>
            <div style={{ flex: 1, display: 'grid', placeItems: 'center', paddingTop: 'calc(var(--sat) + 40px)' }}>
              <motion.div style={{ x: artX }}>
                <motion.div initial={false} animate={on ? { y: 0, scale: 1, opacity: 1, rotate: 0 } : { y: 30, scale: .85, opacity: 0, rotate: -4 }} transition={{ ...SPRING, delay: on ? .12 : 0 }}>
                  <motion.div animate={on ? { y: [0, -9, 0] } : { y: 0 }} transition={on ? { duration: 4.2, repeat: Infinity, ease: 'easeInOut', delay: .8 } : { duration: .2 }}><Art /></motion.div>
                </motion.div>
              </motion.div>
            </div>
            <motion.div style={{ padding: '0 28px 168px', minHeight: 290, x: txtX }}>
              <motion.h1 initial={false} animate={on ? { y: 0, opacity: 1, filter: 'blur(0px)' } : { y: 22, opacity: 0, filter: 'blur(6px)' }} transition={{ ...SPRING, delay: on ? .2 : 0 }} style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-.04em', lineHeight: 1.1, margin: '0 0 12px' }}>{S.title}</motion.h1>
              <motion.p initial={false} animate={on ? { y: 0, opacity: .92 } : { y: 16, opacity: 0 }} transition={{ ...SPRING, delay: on ? .3 : 0 }} style={{ fontSize: 17, lineHeight: 1.5 }}>{S.text}</motion.p>
              <div style={{ display: 'flex', gap: 8, marginTop: 18, flexWrap: 'wrap' }}>
                {CHIP_SETS[n].map(([t, ic], k) => (
                  <motion.span key={t} initial={false} animate={on ? { y: 0, opacity: 1, scale: 1 } : { y: 14, opacity: 0, scale: .9 }} transition={{ ...SPRING, delay: on ? .42 + k * .08 : 0 }} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 13px', borderRadius: 99, background: 'rgba(255,255,255,.16)', border: '1px solid rgba(255,255,255,.22)', fontWeight: 700, fontSize: 14 }}><Icon name={ic} size={16} stroke={2.2} />{t}</motion.span>
                ))}
              </div>
            </motion.div>
          </motion.div>); })}
      </motion.div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '0 28px calc(var(--sab) + 26px)', zIndex: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>{BGS.map((_, n) => <motion.i key={n} onClick={() => go(n)} animate={{ width: n === i ? 30 : 9, opacity: n === i ? 1 : .5 }} transition={SPRING} style={{ display: 'block', height: 9, borderRadius: 9, background: '#fff', cursor: 'pointer' }} />)}</div>
          <motion.button whileTap={{ scale: .93 }} onClick={(e) => (last ? finish(false, e) : go(i + 1))} layout transition={SPRING} style={{ position: 'relative', overflow: 'hidden', height: 60, minWidth: 60, padding: last ? '0 28px' : 0, borderRadius: 30, background: '#fff', color: '#0a3f37', fontWeight: 800, fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 12px 30px rgba(0,0,0,.25)' }}>
            {last && <motion.span initial={{ x: '-120%' }} animate={{ x: '220%' }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }} style={{ position: 'absolute', top: 0, bottom: 0, width: 50, background: 'linear-gradient(90deg,transparent,rgba(15,102,89,.22),transparent)', transform: 'skewX(-20deg)' }} />}
            <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
              {last ? (role === 'plumber' ? 'Create my account' : 'Let\'s go') : <motion.svg animate={{ x: [0, 5, 0] }} transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }} width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></motion.svg>}
            </span>
          </motion.button>
        </div>
        <div style={{ minHeight: 50, marginTop: 8 }}>{last && <motion.button initial={{ opacity: 0, y: 8 }} animate={{ opacity: .95, y: 0 }} transition={{ delay: .3 }} onClick={() => finish(true)} style={{ display: 'block', margin: '0 auto', color: '#fff', fontWeight: 700, padding: 12, fontSize: 15.5 }}>I already have an account · Sign in</motion.button>}</div>
      </div>
      {burst && <Burst key={burst.k} at={burst} />}
    </motion.div>
  );
}
