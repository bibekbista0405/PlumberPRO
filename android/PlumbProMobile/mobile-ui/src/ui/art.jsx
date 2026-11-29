import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import Icon from './Icon';

const WAVE = 'M0 44 Q150 4 300 44 T600 44 T900 44 T1200 44 V120 H0 Z';
export function Waves({ color = '#fff' }) {
  return (
    <div className="waves" aria-hidden="true">
      {['w1', 'w2', 'w3'].map((c) => <svg key={c} className={c} viewBox="0 0 1200 120" preserveAspectRatio="none"><path d={WAVE} style={{ fill: color }} /></svg>)}
    </div>
  );
}

export function Bubbles({ count = 9 }) {
  const items = useMemo(() => Array.from({ length: count }, (_, i) => {
    const r = (n) => { const x = Math.sin((i + 1) * 91.7 + n * 13.3) * 10000; return x - Math.floor(x); };
    return { left: `${6 + r(1) * 88}%`, size: 8 + r(2) * 22, dur: 7 + r(3) * 8, delay: -r(4) * 12, dx: (r(5) - .5) * 60 };
  }), [count]);
  return <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }} aria-hidden="true">
    {items.map((b, i) => <i key={i} className="bubble" style={{ left: b.left, width: b.size, height: b.size, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s`, '--dx': `${b.dx}px` }} />)}
  </div>;
}

export function Logo({ size = 88, animate = true, dark = true }) {
  const stroke = '#fff';
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-label="PlumbPro">
      <motion.rect width="40" height="40" rx="11" fill={dark ? 'rgba(255,255,255,.14)' : '#0f6659'} initial={animate ? { scale: .6, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 16 }} style={{ transformOrigin: '50% 50%' }} />
      <motion.path d="M12 28 V15.5 a5.5 5.5 0 0 1 5.5 -5.5 H24" fill="none" stroke={stroke} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" initial={animate ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: .8, delay: .25, ease: 'easeInOut' }} />
      <motion.path d="M24 10 V19 a4 4 0 0 1 -4 4 H16" fill="none" stroke={stroke} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" opacity=".55" initial={animate ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: .6, delay: .9, ease: 'easeInOut' }} />
      <motion.circle cx="27.5" cy="26.5" r="3.4" fill="#e2a06c" initial={animate ? { cy: -4, opacity: 0 } : false} animate={{ cy: 26.5, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 1.35 }} />
    </svg>
  );
}

export function EmptyArt({ icon = 'droplet' }) {
  return <div className="blob"><span className="pulse-ring" style={{ inset: 8 }} /><Icon name={icon} size={46} stroke={1.8} /></div>;
}

export function ProgressRing({ value = 0, size = 64, stroke = 7, children }) {
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface2)" strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--primary2)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value) }} transition={{ duration: 1.1, ease: [.22, 1, .36, 1] }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: size * .26 }}>{children}</div>
    </div>
  );
}

export function SuccessBurst({ size = 120 }) {
  const drops = Array.from({ length: 14 }, (_, i) => i);
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      {drops.map((i) => {
        const a = (i / drops.length) * Math.PI * 2; const d = size * (.75 + (i % 3) * .14);
        return <motion.i key={i} style={{ position: 'absolute', left: '50%', top: '50%', width: i % 2 ? 9 : 6, height: i % 2 ? 9 : 6, marginLeft: -4, marginTop: -4, borderRadius: '50%', background: i % 3 === 0 ? 'var(--accent)' : 'var(--primary2)' }}
          initial={{ x: 0, y: 0, opacity: 0, scale: .4 }} animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: [0, 1, 0], scale: 1 }} transition={{ duration: 1.1, delay: .35 + (i % 4) * .03, ease: 'easeOut' }} />;
      })}
      <motion.div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'linear-gradient(135deg,var(--primary),var(--primary2))', display: 'grid', placeItems: 'center', boxShadow: '0 16px 40px color-mix(in srgb,var(--primary) 45%,transparent)' }} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}>
        <svg width={size * .5} height={size * .5} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><motion.path d="m5 12.5 4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: .3, duration: .5 }} /></svg>
      </motion.div>
    </div>
  );
}

/* onboarding illustrations */
export function ArtNearby() {
  const pins = [{ a: -40, r: 78, d: 0 }, { a: 70, r: 100, d: .4 }, { a: 200, r: 64, d: .8 }, { a: 140, r: 112, d: 1.2 }];
  return (
    <div style={{ position: 'relative', width: 260, height: 260 }}>
      {[1, 2, 3].map((i) => <span key={i} className="pulse-ring" style={{ inset: 0, borderColor: '#fff', animationDelay: `${i * .8}s` }} />)}
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: .2 }} style={{ width: 84, height: 84, borderRadius: '50%', background: '#fff', display: 'grid', placeItems: 'center', color: '#0f6659', boxShadow: '0 20px 50px rgba(0,0,0,.3)' }}><Icon name="pin" size={40} /></motion.div>
      </div>
      {pins.map((p, i) => (
        <motion.div key={i} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', delay: .6 + p.d * .5 }}
          style={{ position: 'absolute', left: `calc(50% + ${Math.cos(p.a * Math.PI / 180) * p.r}px - 20px)`, top: `calc(50% + ${Math.sin(p.a * Math.PI / 180) * p.r}px - 20px)`, width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg,#e2874a,#f2b07c)', display: 'grid', placeItems: 'center', color: '#1d0f05', boxShadow: '0 8px 20px rgba(0,0,0,.28)', border: '3px solid #fff' }}>
          <Icon name="wrench" size={18} />
        </motion.div>
      ))}
    </div>
  );
}
export function ArtBook() {
  const slots = ['9:00', '11:30', '2:00', '4:30'];
  return (
    <div style={{ position: 'relative', width: 260, height: 260, display: 'grid', placeItems: 'center' }}>
      <motion.div initial={{ y: 30, opacity: 0, rotate: -6 }} animate={{ y: 0, opacity: 1, rotate: -3 }} transition={{ type: 'spring', stiffness: 160, damping: 14 }} style={{ width: 200, borderRadius: 26, background: '#fff', padding: 16, boxShadow: '0 24px 60px rgba(0,0,0,.32)', color: '#0c1d1a' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}><Icon name="calendar" size={20} stroke={2.2} /> Pick a time</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
          {slots.map((s, i) => <motion.div key={s} initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: .4 + i * .12, type: 'spring' }} style={{ height: 36, borderRadius: 12, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13, background: i === 1 ? '#0f6659' : '#eaf1ef', color: i === 1 ? '#fff' : '#0c1d1a' }}>{s}</motion.div>)}
        </div>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }} style={{ marginTop: 12, height: 40, borderRadius: 14, background: 'linear-gradient(135deg,#0f6659,#13897a)', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800 }}>Confirm</motion.div>
      </motion.div>
      <motion.div animate={{ rotate: [0, 18, -8, 0] }} transition={{ repeat: Infinity, duration: 3.2 }} style={{ position: 'absolute', right: 14, top: 18, width: 62, height: 62, borderRadius: 20, background: 'linear-gradient(135deg,#e2874a,#f2b07c)', display: 'grid', placeItems: 'center', color: '#1d0f05', boxShadow: '0 14px 30px rgba(0,0,0,.3)' }}><Icon name="wrench" size={30} /></motion.div>
    </div>
  );
}
export function ArtTrack() {
  const steps = ['check', 'user', 'pin', 'wrench', 'star'];
  return (
    <div style={{ position: 'relative', width: 280, height: 240 }}>
      <div style={{ position: 'absolute', left: 34, right: 34, top: 56, height: 10, borderRadius: 5, background: 'rgba(255,255,255,.22)', overflow: 'hidden' }}>
        <motion.div initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 2.4, delay: .3, ease: 'easeInOut' }} style={{ height: '100%', background: '#fff', borderRadius: 5 }} />
      </div>
      {steps.map((s, i) => (
        <motion.div key={s} initial={{ scale: 0 }} animate={{ scale: 1, background: '#ffffff', color: '#0f6659' }} transition={{ type: 'spring', delay: .3 + i * .5 }}
          style={{ position: 'absolute', left: 34 + i * ((280 - 68) / 4) - 20, top: 41, width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,.2)', color: '#fff', boxShadow: '0 6px 16px rgba(0,0,0,.25)' }}><Icon name={s} size={19} /></motion.div>
      ))}
      <motion.div initial={{ opacity: 0, y: 20, scale: .9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 1.6, type: 'spring' }} style={{ position: 'absolute', left: 20, right: 40, top: 112, padding: '12px 14px', borderRadius: '20px 20px 20px 6px', background: '#fff', color: '#0c1d1a', fontWeight: 600, fontSize: 14, boxShadow: '0 14px 30px rgba(0,0,0,.28)' }}>I’m 10 minutes away 🚗</motion.div>
      <motion.div initial={{ opacity: 0, y: 20, scale: .9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 2.3, type: 'spring' }} style={{ position: 'absolute', left: 70, right: 14, top: 172, padding: '12px 14px', borderRadius: '20px 20px 6px 20px', background: '#e2874a', color: '#1d0f05', fontWeight: 700, fontSize: 14, boxShadow: '0 14px 30px rgba(0,0,0,.28)' }}>Great, door is open!</motion.div>
    </div>
  );
}
