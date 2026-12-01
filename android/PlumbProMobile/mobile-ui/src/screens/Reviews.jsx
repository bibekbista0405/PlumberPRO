import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Icon from '../ui/Icon';
import { Button, Field, Sheet } from '../ui/kit';
import { useToast } from '../state/app';
import { useNav } from '../state/nav';
import { useData } from '../state/data';
import { api } from '../lib/api';
import { haptic } from '../lib/native';
<<<<<<< HEAD
import { enqueue, isOfflineError } from '../lib/outbox';
import { useAuth } from '../state/app';
=======
>>>>>>> 0a06eefb27ca125543ced3c04b77f992ad4d6c19

const TAGS = {
  plumber: { good: ['On time', 'Professional', 'Clean work', 'Fair price', 'Explained clearly'], bad: ['Late', 'Messy', 'Unclear pricing', 'Rude', 'Incomplete work'] },
  customer: { good: ['Polite', 'Clear details', 'Easy access', 'Prompt payment', 'Friendly'], bad: ['Unclear address', 'Not available', 'Rude', 'Changed request', 'Unsafe site'] },
  platform: { good: ['Easy to book', 'Fast matching', 'Good support', 'Looks great'], bad: ['Slow to load', 'Hard to use', 'Had errors', 'Needs features'] },
};
const WORDS = ['', 'Poor', 'Could be better', 'Okay', 'Good', 'Excellent'];

function RateBlock({ who, rating, setRating, comment, setComment, tags, setTags, label }) {
  const set = rating >= 4 ? TAGS[who].good : TAGS[who].bad;
  const toggle = (t) => { haptic.select(); setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t]); };
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 6, margin: '8px 0 4px' }}>
        {[1, 2, 3, 4, 5].map((n) => <motion.button key={n} whileTap={{ scale: .8 }} animate={{ scale: n <= rating ? 1.08 : 1 }} onClick={() => { haptic.select(); setRating(n); setTags([]); }} aria-label={`${n} stars`}><Icon name="star" size={44} style={{ color: n <= rating ? 'var(--accent)' : 'var(--line)' }} /></motion.button>)}
      </div>
      <div style={{ textAlign: 'center', fontWeight: 800, minHeight: 22, marginBottom: 10 }}>{WORDS[rating]}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 14 }}>
        {set.map((t) => <button key={t} onClick={() => toggle(t)} className={`pill ${tags.includes(t) ? 'blue' : 'gray'}`} style={{ padding: '8px 13px', fontSize: 13.5, fontWeight: 700 }}>{t}</button>)}
      </div>
      <Field label={label} multiline value={comment} onChange={setComment} maxLength={450} />
    </div>
  );
}
const compose = (tags, comment) => [tags.length ? `[${tags.join(', ')}]` : '', comment.trim()].filter(Boolean).join(' ');

/**
 * Two-step flow: 1) rate the other party (customer ↔ plumber)  2) rate PlumbPro itself (skippable).
 * role = the reviewer's role. `skipFirst` jumps straight to the platform step when the booking was already rated.
 */
export function ReviewFlow({ open, onClose, booking, role, onDone, skipFirst = false, askPlatform = true }) {
<<<<<<< HEAD
  const toast = useToast(); const { user: me } = useAuth();
=======
  const toast = useToast();
>>>>>>> 0a06eefb27ca125543ced3c04b77f992ad4d6c19
  const isCustomer = role !== 'plumber';
  const otherName = (isCustomer ? booking?.plumber_name : booking?.customer_name) || (isCustomer ? 'your plumber' : 'the customer');
  const [step, setStep] = useState(0);
  const [r1, setR1] = useState(5); const [c1, setC1] = useState(''); const [t1, setT1] = useState([]);
  const [r2, setR2] = useState(5); const [c2, setC2] = useState(''); const [t2, setT2] = useState([]);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');

  useEffect(() => { if (open) { setStep(skipFirst ? 1 : 0); setR1(5); setC1(''); setT1([]); setR2(5); setC2(''); setT2([]); setErr(''); } }, [open, skipFirst]);
  const finishStep = (next) => { setErr(''); if (next >= 2 || (next === 1 && !askPlatform)) { onDone?.(); setStep(2); } else setStep(next); };

  const submitFirst = async () => {
    setBusy(true); setErr('');
    try {
      const body = { booking_id: booking.id, rating: r1, comment: compose(t1, c1) };
<<<<<<< HEAD
      try { await (isCustomer ? api.createReview(body) : api.createCustomerReview(body)); }
      catch (e) { if (!isOfflineError(e)) throw e; await enqueue({ type: 'review', role: isCustomer ? 'customer' : 'plumber', body }, me?.id); toast('Saved. It will be sent when you’re back online.'); }
=======
      await (isCustomer ? api.createReview(body) : api.createCustomerReview(body));
>>>>>>> 0a06eefb27ca125543ced3c04b77f992ad4d6c19
      haptic.success(); onDone?.(); finishStep(1);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const submitPlatform = async () => {
    setBusy(true); setErr('');
<<<<<<< HEAD
    const body = { rating: r2, comment: compose(t2, c2) };
    try {
      try { await api.submitFeedback(body); }
      catch (e) { if (!isOfflineError(e)) throw e; await enqueue({ type: 'feedback', body }, me?.id); }
      haptic.success(); finishStep(2);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
=======
    try { await api.submitFeedback({ rating: r2, comment: compose(t2, c2) }); haptic.success(); finishStep(2); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
>>>>>>> 0a06eefb27ca125543ced3c04b77f992ad4d6c19
  };

  const title = step === 0 ? (isCustomer ? `How was ${otherName}?` : `How was ${otherName}?`) : step === 1 ? 'How is PlumbPro?' : 'Thank you!';
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {step < 2 && <div className="sub" style={{ textAlign: 'center', marginTop: 2, marginBottom: 8, fontSize: 12.5, fontWeight: 700 }}>{skipFirst ? 'Step 1 of 1' : `Step ${step + 1} of ${askPlatform ? 2 : 1}`}</div>}
      {step === 0 && <>
        <p className="sub" style={{ textAlign: 'center', marginBottom: 6 }}>{isCustomer ? 'Your honest rating helps other customers pick the right plumber.' : 'Your rating helps plumbers know which jobs are a good fit.'}</p>
        <RateBlock who={isCustomer ? 'plumber' : 'customer'} rating={r1} setRating={setR1} comment={c1} setComment={setC1} tags={t1} setTags={setT1} label="Share a few words (optional)" />
        {err && <p style={{ color: 'var(--red)', fontWeight: 700, fontSize: 13.5, margin: '0 0 10px' }}>{err}</p>}
        <Button block busy={busy} onClick={submitFirst}>{askPlatform ? 'Next' : 'Submit review'}</Button>
      </>}
      {step === 1 && <>
        <p className="sub" style={{ textAlign: 'center', marginBottom: 6 }}>Tell us about the PlumbPro app and service itself. This goes straight to our team.</p>
        <RateBlock who="platform" rating={r2} setRating={setR2} comment={c2} setComment={setC2} tags={t2} setTags={setT2} label="What should we improve? (optional)" />
        {err && <p style={{ color: 'var(--red)', fontWeight: 700, fontSize: 13.5, margin: '0 0 10px' }}>{err}</p>}
        <div style={{ display: 'grid', gap: 8 }}>
          <Button block busy={busy} onClick={submitPlatform}>Send feedback</Button>
          <Button variant="ghost" onClick={() => { onClose(); }}>Skip for now</Button>
        </div>
      </>}
      {step === 2 && <div style={{ textAlign: 'center', padding: '10px 0 6px' }}>
        <div style={{ fontSize: 54 }}>🙌</div>
        <p className="sub" style={{ margin: '8px 0 18px' }}>Your feedback is in. It really helps keep PlumbPro trustworthy.</p>
        <Button block onClick={onClose}>Done</Button>
      </div>}
    </Sheet>
  );
}

// Home-screen reminder: lists finished bookings that still need this user's rating.
export function PendingReviewCard() {
  const { data } = useData('reviews:pending', api.pendingReviews, { interval: 90000 });
  const nav = useNav();
  const list = data?.pending || [];
  if (!list.length) return null;
  const first = list[0];
  return (
    <div style={{ padding: '8px 18px 0' }}>
      <button className="card press" onClick={() => nav.push('BookingDetail', { id: first.booking_id })} style={{ width: '100%', textAlign: 'left', padding: 14, display: 'flex', gap: 12, alignItems: 'center', borderColor: 'var(--accent)' }}>
        <span className="blob" style={{ width: 44, height: 44, flex: 'none' }}><Icon name="star" size={22} /></span>
        <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block' }}>Rate {first.other_name || 'your recent job'}</b><span className="sub" style={{ fontSize: 12.5 }}>{first.service_name}{list.length > 1 ? ` · +${list.length - 1} more waiting` : ''}</span></span>
        <Icon name="right" size={18} />
      </button>
    </div>
  );
}
