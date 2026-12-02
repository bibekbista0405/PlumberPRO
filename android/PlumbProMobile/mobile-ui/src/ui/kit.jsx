import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, animate, useMotionValue, useTransform, useDragControls } from 'framer-motion';
import Icon from './Icon';
import { haptic } from '../lib/native';
import { assetUrl } from '../lib/api';
import { serviceArtSrc } from '../lib/serviceArt';
import { initials, STATUS } from '../lib/format';
import { useBackHandler } from '../state/nav';

export const spring = { type: 'spring', stiffness: 420, damping: 36, mass: .9 };
export const softSpring = { type: 'spring', stiffness: 260, damping: 26 };

export function Button({ children, onClick, busy, disabled, variant, size, block, icon, className = '', type = 'button', haptics = true }) {
  const ref = useRef(null);
  const press = (e) => {
    if (busy || disabled) return;
    const b = ref.current.getBoundingClientRect();
    const d = Math.max(b.width, b.height) * 2;
    const r = document.createElement('span');
    r.className = 'ripple';
    r.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - b.left - d / 2}px;top:${e.clientY - b.top - d / 2}px`;
    ref.current.appendChild(r); setTimeout(() => r.remove(), 650);
    if (haptics) haptic.tap();
  };
  return (
    <button ref={ref} type={type} disabled={disabled || busy} onPointerDown={press} onClick={onClick}
      className={`btn ${variant || ''} ${size || ''} ${block ? 'block' : ''} ${className}`}>
      {busy ? <span className="spin" /> : <>{icon && <Icon name={icon} size={size === 'sm' ? 17 : 20} />}{children}</>}
    </button>
  );
}

export function Avatar({ name, src, size = 44, online, style }) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [src]);
  return (
    <div className="avatar" style={{ width: size, height: size, fontSize: size * .38, ...style }}>
      {src && !bad ? <img src={assetUrl(src)} alt="" onError={() => setBad(true)} /> : initials(name)}
      {online && <i className="on-dot" />}
    </div>
  );
}

export function Stars({ value = 0, size = 14 }) {
  const v = Math.round(Number(value) || 0);
  return <span style={{ display: 'inline-flex', gap: 1, color: 'var(--accent)' }}>{[1, 2, 3, 4, 5].map((i) => <Icon key={i} name="star" size={size} style={{ opacity: i <= v ? 1 : .22 }} />)}</span>;
}

export const StatusPill = ({ status }) => { const s = STATUS[status] || { label: status, tone: 'gray' }; return <span className={`pill ${s.tone}`}>{s.label}</span>; };

export function ServiceArt({ s, h = 64 }) {
  const [bad, setBad] = React.useState(false);
  const src = bad ? serviceArtSrc({ name: s.name }) : serviceArtSrc(s);
  return <img src={src} alt="" loading="lazy" decoding="async" draggable="false" onError={() => { if (!bad) setBad(true); }}
    style={{ display: 'block', width: '100%', height: h, objectFit: 'cover', borderRadius: 14, background: 'var(--surface-2, #eef3f2)' }} />;
}
export function Skeleton({ w = '100%', h = 16, r = 12, style }) { return <div className="skel" style={{ width: w, height: h, borderRadius: r, ...style }} />; }
export function CardSkeleton() {
  return <div className="card" style={{ padding: 16, display: 'flex', gap: 12, marginBottom: 12 }}><Skeleton w={52} h={52} r={26} /><div style={{ flex: 1, display: 'grid', gap: 9 }}><Skeleton w="60%" h={16} /><Skeleton w="85%" h={12} /><Skeleton w="40%" h={12} /></div></div>;
}

export function Counter({ value, decimals = 0, suffix = '' }) {
  const [n, setN] = useState(0);
  useEffect(() => { const c = animate(0, Number(value) || 0, { duration: 1.1, ease: [.22, 1, .36, 1], onUpdate: (v) => setN(v) }); return () => c.stop(); }, [value]);
  return <>{n.toFixed(decimals)}{suffix}</>;
}

export function Field({ label, value, onChange, type = 'text', multiline, error, inputMode, autoComplete, right, maxLength, name }) {
  const [show, setShow] = useState(false);
  const isPw = type === 'password';
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <label className={`field ${error ? 'err' : ''}`}>
      <Tag name={name} value={value} onChange={(e) => onChange(e.target.value)} placeholder=" " type={isPw && show ? 'text' : type} inputMode={inputMode}
        autoComplete={autoComplete} maxLength={maxLength} spellCheck={false} />
      <span>{label}</span>
      {isPw && <button type="button" className="eye" onClick={() => setShow((s) => !s)} aria-label="Show password"><Icon name={show ? 'eyeoff' : 'eye'} size={20} /></button>}
      {right}
    </label>
  );
}

export function Segmented({ options, value, onChange }) {
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div className="seg">
      <motion.div className="seg-pill" animate={{ left: `calc(${(idx * 100) / options.length}% + 4px)`, width: `calc(${100 / options.length}% - 8px)` }} transition={spring} />
      {options.map((o) => <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => { haptic.select(); onChange(o.value); }}>{o.label}</button>)}
    </div>
  );
}

export function Empty({ art, title, text, action }) {
  return (
    <motion.div className="empty" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={softSpring}>
      {art}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </motion.div>
  );
}

export function Sheet({ open, onClose, children, title }) {
  const controls = useDragControls();
  useBackHandler(open ? () => { onClose(); return true; } : null);
  const host = typeof document !== 'undefined' ? document.getElementById('overlay-root') : null;
  const view = (
    <AnimatePresence>
      {open && <>
        <motion.div key="scrim" className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
        <motion.div key="sheet" className="sheet" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 38 }}
          drag="y" dragControls={controls} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: .6 }}
          onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 600) onClose(); }}>
          <div className="grab" onPointerDown={(e) => controls.start(e)} style={{ touchAction: 'none', padding: '6px 0', background: 'none', height: 'auto' }}><div style={{ width: 42, height: 5, borderRadius: 3, background: 'var(--line)', margin: '0 auto' }} /></div>
          {title && <h3>{title}</h3>}
          <div className="sheet-body">{children}</div>
        </motion.div>
      </>}
    </AnimatePresence>
  );
  return host ? createPortal(view, host) : view;
}

// Scroll screen: compact header that blurs in while a large title scrolls away, plus pull-to-refresh.
export function Screen({ title, large, onBack, right, children, onRefresh, tabbed, over, bottom, headerLeft, scrollRef: extRef }) {
  const ref = useRef(null);
  const [scrollEl, setScrollEl] = useState(null);
  const y = useMotionValue(0);
  const bg = useTransform(y, [4, 40], [0, 1]);
  const compact = useTransform(y, [large ? 40 : 0, large ? 80 : 1], [0, 1]);
  const pull = useMotionValue(0);
  const [refreshing, setRefreshing] = useState(false);
  const start = useRef(null);

  useLayoutEffect(() => { setScrollEl(ref.current); if (extRef) extRef.current = ref.current; }, [extRef]);
  useEffect(() => {
    const el = scrollEl; if (!el) return undefined;
    const on = () => y.set(el.scrollTop);
    el.addEventListener('scroll', on, { passive: true });
    return () => el.removeEventListener('scroll', on);
  }, [scrollEl, y]);

  const ts = (e) => { if (onRefresh && !refreshing && ref.current.scrollTop <= 0) start.current = e.touches[0].clientY; else start.current = null; };
  const tm = (e) => {
    if (start.current == null) return;
    const dy = e.touches[0].clientY - start.current;
    if (dy > 0 && ref.current.scrollTop <= 0) pull.set(Math.min(dy * .5, 96)); else if (dy <= 0) pull.set(0);
  };
  const te = async () => {
    if (start.current == null) return; start.current = null;
    if (pull.get() >= 64) {
      haptic.press(); setRefreshing(true); animate(pull, 56, spring);
      try { await onRefresh(); } finally { setRefreshing(false); animate(pull, 0, spring); }
    } else animate(pull, 0, spring);
  };
  const dropScale = useTransform(pull, [0, 64], [.4, 1]);
  const dropRot = useTransform(pull, [0, 96], [0, 180]);

  return (
    <>
      <div className={`hdr ${over ? 'over' : ''}`}>
        {!over && <motion.div className="hdr-bg" style={{ opacity: bg }} />}
        {onBack && <button className={`icon-btn ${over ? 'glass' : ''}`} onClick={() => { haptic.tap(); onBack(); }} aria-label="Back" style={{ position: 'relative' }}><Icon name="back" size={24} /></button>}
        {headerLeft}
        {title && !over && <motion.div className="hdr-title" style={{ opacity: compact, paddingLeft: onBack ? 0 : 10 }}>{title}</motion.div>}
        {(!title || over) && <div style={{ flex: 1 }} />}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>{right}</div>
      </div>
      {onRefresh && <motion.div className="ptr" style={{ height: pull }}>
        <motion.div style={{ scale: dropScale, rotate: refreshing ? undefined : dropRot, color: 'var(--pt)' }} animate={refreshing ? { rotate: 360 } : undefined} transition={refreshing ? { repeat: Infinity, duration: .9, ease: 'linear' } : undefined}><Icon name="droplet" size={26} /></motion.div>
      </motion.div>}
      <div ref={ref} className={`scroll ${tabbed ? 'tabbed' : 'plain'} ${over ? 'notop' : ''}`} style={bottom ? { paddingBottom: 110 } : undefined} onTouchStart={ts} onTouchMove={tm} onTouchEnd={te}>
        <motion.div style={{ y: onRefresh ? pull : 0 }}>
          {large && <div className="large-title">{large}</div>}
          {children}
        </motion.div>
      </div>
      {bottom}
    </>
  );
}

export const stagger = { hidden: {}, show: { transition: { staggerChildren: .05, delayChildren: .04 } } };
export const rise = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: softSpring } };
