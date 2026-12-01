<<<<<<< HEAD
import { startOutbox } from '../lib/outbox';
=======
>>>>>>> 0a06eefb27ca125543ced3c04b77f992ad4d6c19
import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { bump } from '../state/data';

// Keeps one broken screen from taking the whole app down with a white page.
export class Boundary extends React.Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err) { try { console.error('Screen crashed:', err); } catch { /* ignore */ } }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 28, background: 'var(--bg)', textAlign: 'center' }}>
        <div>
          <div style={{ fontSize: 44, marginBottom: 8 }}>💧</div>
          <h3 style={{ fontSize: 19, fontWeight: 800, letterSpacing: '-.02em' }}>That didn’t load right</h3>
          <p className="sub" style={{ margin: '6px auto 18px', maxWidth: 260 }}>Something went wrong on this screen. Your account and bookings are safe.</p>
          <div style={{ display: 'grid', gap: 10, maxWidth: 240, margin: '0 auto' }}>
            <button className="btn" onClick={() => this.setState({ err: null })}>Try again</button>
            {this.props.onBack && <button className="btn soft" onClick={this.props.onBack}>Go back</button>}
            <button className="link" style={{ padding: 8 }} onClick={() => window.location.reload()}>Restart the app</button>
          </div>
        </div>
      </div>
    );
  }
}

export function OfflineBanner() {
  const [off, setOff] = useState(typeof navigator !== 'undefined' && navigator.onLine === false);
<<<<<<< HEAD
  const [queued, setQueued] = useState(0); const [note, setNote] = useState('');
  useEffect(() => {
    startOutbox();
    const q = (e) => { setQueued(e.detail?.count || 0); if (e.detail?.sent) { bump('chat'); bump('convos'); bump('booking'); bump('reviews'); } };
    const f = (e) => { setNote(e.detail?.message || 'A queued item could not be sent.'); setTimeout(() => setNote(''), 6000); };
    window.addEventListener('pp:outbox', q); window.addEventListener('pp:outbox-fail', f);
    return () => { window.removeEventListener('pp:outbox', q); window.removeEventListener('pp:outbox-fail', f); };
  }, []);
=======
>>>>>>> 0a06eefb27ca125543ced3c04b77f992ad4d6c19
  useEffect(() => {
    const down = () => setOff(true);
    const up = () => { setOff(false); bump(''); }; // refresh everything that was showing saved data
    window.addEventListener('offline', down); window.addEventListener('online', up);
    return () => { window.removeEventListener('offline', down); window.removeEventListener('online', up); };
  }, []);
  return (
    <AnimatePresence>
<<<<<<< HEAD
      {(off || queued > 0 || note) && (
        <motion.div initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -60, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }}
          style={{ position: 'absolute', top: 'calc(var(--sat) + 8px)', left: 16, right: 16, zIndex: 900, padding: '10px 14px', borderRadius: 16, background: '#2b2f33', color: '#fff', fontWeight: 700, fontSize: 13.5, textAlign: 'center', boxShadow: '0 10px 28px rgba(0,0,0,.3)', pointerEvents: 'none' }}>
          {note || (off ? `You’re offline. Showing saved info until you’re back.${queued ? ` ${queued} waiting to send.` : ''}` : `Sending ${queued} saved item${queued > 1 ? 's' : ''}…`)}
=======
      {off && (
        <motion.div initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -60, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }}
          style={{ position: 'absolute', top: 'calc(var(--sat) + 8px)', left: 16, right: 16, zIndex: 900, padding: '10px 14px', borderRadius: 16, background: '#2b2f33', color: '#fff', fontWeight: 700, fontSize: 13.5, textAlign: 'center', boxShadow: '0 10px 28px rgba(0,0,0,.3)', pointerEvents: 'none' }}>
          You’re offline. Showing saved info until you’re back.
>>>>>>> 0a06eefb27ca125543ced3c04b77f992ad4d6c19
        </motion.div>
      )}
    </AnimatePresence>
  );
}
