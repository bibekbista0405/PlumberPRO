import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Icon from '../ui/Icon';
import { Screen, Avatar, Button, Stars, Counter, Field, Skeleton, Empty, stagger, rise, softSpring } from '../ui/kit';
import { Bubbles, EmptyArt, SuccessBurst } from '../ui/art';
import { useAuth, useGeo, useToast } from '../state/app';
import { useGate } from '../ui/guest';
import { useNav, useBackHandler } from '../state/nav';
import { useData, bump } from '../state/data';
import { api } from '../lib/api';
import { nearbyParams } from './Customer';
import { prepareImage } from '../lib/img';
<<<<<<< HEAD
import { enqueue, isOfflineError } from '../lib/outbox';
=======
>>>>>>> 0a06eefb27ca125543ced3c04b77f992ad4d6c19
import { MediaSheet, UploadPill, videoProblem } from '../ui/media';
import { haptic, getBestPosition, reverseGeocode } from '../lib/native';
import { fmtTime, toISODate, fmtDate, timeAgo } from '../lib/format';

export function PlumberDetail({ id, pop }) {
  const { user } = useAuth(); const nav = useNav();
  const { data, loading, error } = useData(`plumber:${id}`, () => api.plumber(id));
  const p = data?.profile; const reviews = data?.reviews || [];
  const canBook = !user || user.role === 'customer';
  if (loading && !p) return <Screen onBack={pop} over><div style={{ height: 300, background: 'linear-gradient(165deg,#0a3f37,#13897a)' }} /><div style={{ padding: 18 }}><Skeleton h={80} r={22} /></div></Screen>;
  if (!p) return <Screen onBack={pop} large="Plumber"><Empty art={<EmptyArt icon="alert" />} title="Profile unavailable" text={error?.message || 'This plumber is not available right now.'} /></Screen>;
  return (
    <Screen onBack={pop} over bottom={canBook ? (
      <div className="bottom-bar">
        <Button block icon="calendar" disabled={!p.available} onClick={() => nav.push('BookingFlow', { plumber: { id: p.id, name: p.name, photo_url: p.photo_url } })}>{p.available ? `Book ${p.name.split(' ')[0]}` : 'Currently unavailable'}</Button>
      </div>) : undefined}>
      <div style={{ position: 'relative', height: 'calc(var(--sat) + 270px)', background: 'linear-gradient(165deg,#0a3f37 0%,#0f6659 60%,#13897a 100%)', color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 46, overflow: 'hidden' }}>
        <Bubbles count={7} />
        <motion.div initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }} style={{ position: 'relative', padding: 4, borderRadius: '50%', background: 'rgba(255,255,255,.25)' }}><Avatar name={p.name} src={p.photo_url} size={104} online={!!p.available} /></motion.div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 12 }}><h1 style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-.04em' }}>{p.name}</h1>{!!p.verified && <Icon name="shield" size={22} style={{ color: '#f2b07c' }} />}</div>
        <div style={{ opacity: .85, fontWeight: 600 }}>{p.profession}</div>
      </div>
      <div style={{ padding: '0 18px', marginTop: -30, position: 'relative' }}>
        <motion.div variants={stagger} initial="hidden" animate="show">
          <motion.div variants={rise} className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', padding: '16px 4px', textAlign: 'center', marginBottom: 14 }}>
            {[[Number(p.rating) ? Number(p.rating) : 0, 1, 'Rating', true], [p.completed_jobs || 0, 0, 'Jobs done'], [p.experience_years || 0, 0, 'Years exp.']].map(([v, d, l, star], i) => (
              <div key={l} style={{ borderLeft: i ? '1px solid var(--line)' : 0 }}>
                <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-.04em', color: 'var(--pt)', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 4 }}>{star && <Icon name="star" size={18} style={{ color: 'var(--accent)' }} />}{star && !v ? 'New' : <Counter value={v} decimals={d} />}</div>
                <div className="sub" style={{ fontSize: 12, fontWeight: 700 }}>{l}{star && p.review_count ? ` (${p.review_count})` : ''}</div>
              </div>))}
          </motion.div>
          <motion.div variants={rise} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            <span className={`pill ${p.available ? 'green' : 'gray'}`}>{p.available ? 'Available now' : 'Unavailable'}</span>
            {p.location_name && <span className="pill teal"><Icon name="pin" size={12} />{p.location_name}</span>}
            <span className="pill blue">{p.work_mode === 'team' ? 'Team' : 'Solo'}</span>
            {p.service_radius_km && <span className="pill gray">{p.service_radius_km} km radius{p.can_travel ? ' + travels' : ''}</span>}
          </motion.div>
          {p.bio && <motion.div variants={rise} className="card" style={{ padding: 16, marginBottom: 14 }}><b style={{ letterSpacing: '-.02em' }}>About</b><p style={{ marginTop: 6, lineHeight: 1.55, color: 'var(--muted)', userSelect: 'text' }}>{p.bio}</p></motion.div>}
          {(p.education || p.certifications) && <motion.div variants={rise} className="card" style={{ marginBottom: 14 }}>
            {p.education && <div className="kv"><i className="ic"><Icon name="briefcase" size={18} /></i><div><b>Education</b><span>{p.education}</span></div></div>}
            {p.certifications && <div className="kv"><i className="ic"><Icon name="award" size={18} /></i><div><b>Certifications</b><span>{p.certifications}</span></div></div>}
          </motion.div>}
          <motion.div variants={rise} className="section" style={{ padding: '8px 2px 10px' }}><h2>Reviews</h2><span className="sub">{reviews.length}</span></motion.div>
          {reviews.length ? reviews.map((r, i) => (
            <motion.div variants={rise} key={i} className="card" style={{ padding: 14, marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><b>{r.customer_name}</b><Stars value={r.rating} /></div>
              {r.comment && <p style={{ marginTop: 6, color: 'var(--muted)', lineHeight: 1.45, userSelect: 'text' }}>{r.comment}</p>}
              <div className="sub" style={{ fontSize: 11.5, marginTop: 6 }}>{timeAgo(r.created_at)} ago</div>
            </motion.div>)) : <div className="card sub" style={{ padding: 16 }}>No reviews yet. Be the first after your job is done.</div>}
        </motion.div>
      </div>
    </Screen>
  );
}

/* ---------- Booking wizard ---------- */
const slots = (() => { const out = []; for (let h = 7; h <= 20; h++) { out.push(`${String(h).padStart(2, '0')}:00`); if (h < 20) out.push(`${String(h).padStart(2, '0')}:30`); } return out; })();
const STEPS = ['What’s the problem?', 'When should we come?', 'Where are you?', 'Who should come?', 'Final details'];
const LAST = STEPS.length - 1;

export function BookingFlow({ serviceId, plumber: preset, asap, pop, replace }) {
  const { settings, user } = useAuth(); const nav = useNav(); const toast = useToast(); const { geo } = useGeo();
  const gate = useGate(); const pending = useRef(false);
  const [plumber, setPlumber] = useState(preset || null);
  const nearby = useData(`pick:${geo?.lat ?? ''}|${geo?.lng ?? ''}`, () => api.searchPlumbers(nearbyParams(geo, 25)), { enabled: true });
  const choices = (nearby.data?.plumbers || []).slice(0, 8);
  const services = useData('services', api.services);
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d; }), []);
  const initial = useMemo(() => {
    const now = new Date(); const soon = new Date(now.getTime() + 45 * 60000);
    const hhmm = `${String(soon.getHours()).padStart(2, '0')}:${soon.getMinutes() < 30 ? '30' : '00'}`;
    const t = soon.getMinutes() >= 30 ? `${String((soon.getHours() + 1) % 24).padStart(2, '0')}:00` : hhmm;
    const ok = slots.includes(t) && soon.toDateString() === now.toDateString();
    return asap ? (ok ? { date: toISODate(now), time: t } : { date: toISODate(days[1]), time: '08:00' }) : { date: '', time: '' };
  }, [asap, days]);
  const [step, setStep] = useState(0); const [dir, setDir] = useState(1);
  const [f, setF] = useState({ service: serviceId || null, date: initial.date, time: initial.time, address: geo?.label && !geo.manual ? '' : (geo?.label || ''), desc: '' });
  const [video, setVideo] = useState(null); const [vidSheet, setVidSheet] = useState(false); const [vidProgress, setVidProgress] = useState(null);
  const vidPreview = useMemo(() => (video ? URL.createObjectURL(video) : null), [video]);
  useEffect(() => () => { if (vidPreview) URL.revokeObjectURL(vidPreview); }, [vidPreview]);
  const [photo, setPhoto] = useState(null); const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  const [busy, setBusy] = useState(false); const [locBusy, setLocBusy] = useState(false);
  const [done, setDone] = useState(null); const [err, setErr] = useState('');
  const fileRef = useRef(null);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const svc = (services.data?.services || []).find((s) => s.id === f.service);

  const go = (n) => { setDir(n > step ? 1 : -1); setStep(n); setErr(''); };
  const isTop = nav.stack[nav.stack.length - 1]?.name === 'BookingFlow';
  useBackHandler(isTop && !done && step > 0 ? () => { go(step - 1); return true; } : null);
  const back = () => (step > 0 && !done ? go(step - 1) : pop());

  const timePast = (t) => { if (f.date !== toISODate(new Date())) return false; const [h, m] = t.split(':').map(Number); const n = new Date(); return h * 60 + m <= n.getHours() * 60 + n.getMinutes() + 20; };
  const valid = [() => !!f.service, () => !!f.date && !!f.time && !timePast(f.time), () => f.address.trim().length >= 5, () => true, () => true][step]();
  const hint = [!f.service && 'Choose a service to continue', (!f.date || !f.time) ? 'Pick a day and a time' : timePast(f.time) ? 'That time has passed. Pick a later slot' : '', f.address.trim().length < 5 && 'Enter the full address', '', ''][step];

  const useMyLocation = async () => {
    setLocBusy(true);
    try { const fix = await getBestPosition({ goodAccuracy: 60 }); const place = await reverseGeocode(fix.lat, fix.lng); set('address')(place?.label || `${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)}`); haptic.success(); toast(`Location found (±${fix.accuracy} m). Add your house or landmark.`, 'success'); }
    catch (e) { toast(e.message, 'error'); } finally { setLocBusy(false); }
  };
  const pick = async (file) => { if (!file) return; try { setPhoto(await prepareImage(file)); } catch (e) { toast(e.message, 'error'); } };
  const submit = async () => {
    if (!gate('book')) { pending.current = true; return; }
    if (user.role !== 'customer') { setErr('Only customer accounts can book. Sign out and use a customer account.'); return; }
    pending.current = false;
    setBusy(true); setErr('');
    try {
      const { booking } = await api.createBooking({ service_id: f.service, plumber_id: plumber?.id ?? null, address: f.address.trim(), booking_date: f.date, booking_time: f.time, description: f.desc.trim() });
<<<<<<< HEAD
      const failed = {};
      const attach = async (kind, file) => {
        try {
          if (kind === 'photo') await api.uploadBookingPhotoSafe(booking.id, file);
          else { setVidProgress(0); const up = await api.uploadVideo(file, setVidProgress); await api.addBookingMedia(booking.id, up.url); }
        } catch (e) {
          if (isOfflineError(e)) { await enqueue({ type: 'bookingMedia', bookingId: booking.id, kind: kind === 'photo' ? 'image' : 'video', file }, user.id); failed[kind] = { queued: true }; }
          else failed[kind] = { message: e.message };
        } finally { if (kind === 'video') setVidProgress(null); }
      };
      if (photo) await attach('photo', photo);
      if (video) await attach('video', video);
      bump('bookings'); bump('convos'); haptic.success(); setDone({ id: booking.id, failed });
    } catch (e) { haptic.error(); setErr(e.message); } finally { setBusy(false); }
  };
  const [retrying, setRetrying] = useState(false);
  const retryUploads = async () => {
    setRetrying(true); const next = { ...done.failed };
    for (const k of ['photo', 'video']) {
      if (!next[k]?.message) continue;
      try {
        if (k === 'photo' && photo) await api.uploadBookingPhotoSafe(done.id, photo);
        else if (k === 'video' && video) { const up = await api.uploadVideo(video); await api.addBookingMedia(done.id, up.url); }
        delete next[k];
      } catch (e) { if (isOfflineError(e)) { await enqueue({ type: 'bookingMedia', bookingId: done.id, kind: k === 'photo' ? 'image' : 'video', file: k === 'photo' ? photo : video }, user.id); next[k] = { queued: true }; } else next[k] = { message: e.message }; }
    }
    bump('booking'); setDone((d) => ({ ...d, failed: next })); setRetrying(false);
  };
=======
      let photoFailed = false;
      if (photo) { try { await api.uploadBookingPhoto(booking.id, photo); } catch { photoFailed = true; } }
      let videoFailed = false;
      if (video) {
        try { setVidProgress(0); const up = await api.uploadVideo(video, setVidProgress); await api.addBookingMedia(booking.id, up.url); }
        catch { videoFailed = true; } finally { setVidProgress(null); }
      }
      bump('bookings'); bump('convos'); haptic.success(); setDone({ id: booking.id, photoFailed, videoFailed });
    } catch (e) { haptic.error(); setErr(e.message); } finally { setBusy(false); }
  };
>>>>>>> 0a06eefb27ca125543ced3c04b77f992ad4d6c19
  const submitRef = useRef(null); submitRef.current = submit;
  useEffect(() => { if (pending.current && user) { pending.current = false; if (user.role === 'customer') submitRef.current(); } }, [user]);

  if (done) return (
    <Screen onBack={null} large={null}>
      <div style={{ minHeight: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 28px' }}>
        <SuccessBurst />
        <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .7 }} style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-.04em', marginTop: 34 }}>Request sent!</motion.h1>
<<<<<<< HEAD
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .9 }} className="sub" style={{ marginTop: 8, maxWidth: 300, fontSize: 15 }}>{plumber ? `${plumber.name} has been notified and will confirm shortly.` : 'We’re finding the best available plumber for you. You’ll be notified when someone accepts.'}</motion.p>
        {(done.failed.photo || done.failed.video) && <div className="card" style={{ marginTop: 16, padding: 14, textAlign: 'left', width: '100%', borderColor: 'var(--accent)' }}>
          {['photo', 'video'].filter((k) => done.failed[k]).map((k) => <p key={k} style={{ fontSize: 14, margin: '0 0 6px' }}>{done.failed[k].queued ? `Your ${k} is saved and will upload when you’re back online.` : `Your ${k} didn’t upload: ${done.failed[k].message}`}</p>)}
          {['photo', 'video'].some((k) => done.failed[k]?.message) && <Button variant="soft" busy={retrying} onClick={retryUploads}>Retry upload</Button>}
        </div>}
=======
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .9 }} className="sub" style={{ marginTop: 8, maxWidth: 300, fontSize: 15 }}>{plumber ? `${plumber.name} has been notified and will confirm shortly.` : 'We’re finding the best available plumber for you. You’ll be notified when someone accepts.'}{done.photoFailed ? ' (Your photo couldn’t upload — add it from the booking page.)' : ''}{done.videoFailed ? ' (Your video couldn’t upload — add it again from the booking page.)' : ''}</motion.p>
>>>>>>> 0a06eefb27ca125543ced3c04b77f992ad4d6c19
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 }} style={{ display: 'grid', gap: 10, width: '100%', marginTop: 30 }}>
          <Button onClick={() => { nav.setTab('bookings'); nav.push('BookingDetail', { id: done.id }); }}>Track this booking</Button>
          <Button variant="ghost" onClick={() => nav.setTab('bookings')}>Done</Button>
        </motion.div>
      </div>
    </Screen>);

  return (
    <Screen onBack={back} title="New booking" headerLeft={null}
      bottom={<div className="bottom-bar" style={{ flexDirection: 'column', gap: 8 }}>
        {!valid && hint && <div className="sub" style={{ textAlign: 'center', fontWeight: 700, color: 'var(--amber)' }}>{hint}</div>}
        {err && <div className="err-msg" style={{ margin: 0 }}><Icon name="alert" size={18} /><span>{err}</span></div>}
        <Button block disabled={!valid} busy={busy} onClick={() => (step < LAST ? go(step + 1) : submit())}>{step < LAST ? 'Continue' : 'Confirm request'}</Button>
      </div>}>
      <div style={{ padding: '4px 18px 0' }}>
        <div className="flow" style={{ height: 6 }}><motion.i animate={{ scaleX: (step + 1) / STEPS.length }} transition={{ type: 'spring', stiffness: 160, damping: 22 }} /></div>
        <div className="sub" style={{ fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase', fontSize: 11.5, margin: '14px 0 4px' }}>Step {step + 1} of {STEPS.length}</div>
        <AnimatePresence mode="wait" initial={false}><motion.h1 key={step} initial={{ opacity: 0, x: 24 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 * dir }} transition={{ duration: .2 }} style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-.045em', lineHeight: 1.08 }}>{STEPS[step]}</motion.h1></AnimatePresence>
      </div>
      <div style={{ padding: '16px 18px', overflow: 'hidden' }}>
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div key={step} custom={dir} initial={{ opacity: 0, x: 60 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 * dir }} transition={{ duration: .24, ease: [.22, 1, .36, 1] }}>
            {step === 0 && (services.loading ? <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={110} r={22} />)}</div> :
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {(services.data?.services || []).map((s) => { const on = f.service === s.id; return (
                  <motion.button whileTap={{ scale: .96 }} key={s.id} onClick={() => { haptic.select(); set('service')(s.id); }} className="card" style={{ padding: 14, textAlign: 'left', borderColor: on ? 'var(--primary)' : undefined, boxShadow: on ? '0 0 0 3px color-mix(in srgb,var(--primary) 20%,transparent)' : undefined, position: 'relative', minHeight: 112 }}>
                    <span style={{ fontSize: 30 }}>{s.icon || '🔧'}</span>
                    <b style={{ display: 'block', marginTop: 6, fontSize: 14, lineHeight: 1.2 }}>{s.name}</b>
                    {settings.show_service_prices && !s.is_negotiable && Number(s.price) > 0 && <span className="sub" style={{ fontSize: 12 }}>from {Number(s.price).toLocaleString()}</span>}
                    {on && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ position: 'absolute', top: 10, right: 10, width: 24, height: 24, borderRadius: 12, background: 'var(--primary)', color: '#fff', display: 'grid', placeItems: 'center' }}><Icon name="check" size={14} stroke={3} /></motion.span>}
                  </motion.button>); })}
              </div>)}
            {step === 1 && <>
              <div className="hscroll" style={{ margin: '0 -18px', paddingBottom: 10 }}>
                {days.map((d) => { const iso = toISODate(d); const on = f.date === iso; return (
                  <button key={iso} onClick={() => { haptic.select(); set('date')(iso); }} style={{ width: 62, padding: '12px 0', borderRadius: 20, textAlign: 'center', background: on ? 'var(--primary)' : 'var(--surface)', color: on ? '#fff' : 'var(--text)', border: `1.5px solid ${on ? 'var(--primary)' : 'var(--line)'}`, transition: 'all .2s' }}>
                    <div style={{ fontSize: 11.5, fontWeight: 800, opacity: .8 }}>{d.toLocaleDateString(undefined, { weekday: 'short' })}</div><div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-.03em' }}>{d.getDate()}</div><div style={{ fontSize: 11, fontWeight: 700, opacity: .75 }}>{d.toLocaleDateString(undefined, { month: 'short' })}</div>
                  </button>); })}
              </div>
              <div className="sub" style={{ fontWeight: 800, margin: '12px 2px 8px' }}>Time</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
                {slots.map((t) => { const off = timePast(t); const on = f.time === t; return <button key={t} disabled={off} onClick={() => { haptic.select(); set('time')(t); }} className={`chip ${on ? 'on' : ''}`} style={{ justifyContent: 'center', opacity: off ? .35 : 1 }}>{fmtTime(t)}</button>; })}
              </div>
            </>}
            {step === 2 && <>
              <Field label="Full address" multiline value={f.address} onChange={set('address')} maxLength={500} />
              <Button variant="soft" block icon="locate" busy={locBusy} onClick={useMyLocation}>Use my current location</Button>
              <p className="sub" style={{ marginTop: 10, fontSize: 13 }}>Tip: add a landmark or house number so the plumber can find you fast.</p>
            </>}
            {step === 3 && <>
              <button className="card press" onClick={() => { haptic.select(); setPlumber(null); }} style={{ width: '100%', textAlign: 'left', padding: 14, display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12, borderColor: !plumber ? 'var(--primary)' : undefined, borderWidth: !plumber ? 2 : undefined }}>
                <span className="blob" style={{ width: 46, height: 46, flex: 'none' }}><Icon name="clock" size={22} /></span>
                <span style={{ flex: 1 }}><b style={{ display: 'block' }}>Any available plumber</b><span className="sub" style={{ fontSize: 13 }}>Fastest. We match you with someone suitable and notify you.</span></span>
                {!plumber && <Icon name="check" size={20} style={{ color: 'var(--primary)' }} />}
              </button>
              <div className="sub" style={{ fontWeight: 800, margin: '4px 2px 10px' }}>{geo?.lat != null ? 'Or pick someone near you' : 'Or pick a plumber'}</div>
              {nearby.loading ? [0, 1].map((i) => <Skeleton key={i} h={84} r={22} style={{ marginBottom: 12 }} />)
                : (() => { const list = [...choices]; if (plumber && !list.some((c) => c.id === plumber.id)) list.unshift(plumber); return list.length ? list.map((c) => { const on = plumber?.id === c.id; return (
                  <button key={c.id} className="card press" onClick={() => { haptic.select(); setPlumber({ id: c.id, name: c.name, photo_url: c.photo_url }); }} style={{ width: '100%', textAlign: 'left', padding: 12, display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10, borderColor: on ? 'var(--primary)' : undefined, borderWidth: on ? 2 : undefined }}>
                    <Avatar name={c.name} src={c.photo_url} size={46} />
                    <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}{c.verified ? ' ✓' : ''}</b><span className="sub" style={{ fontSize: 12.5 }}>{c.profession || 'Plumber'}{c.distance_km != null ? ` · ${c.distance_km} km` : ''}{Number(c.rating) ? ` · ★ ${Number(c.rating).toFixed(1)}` : ''}</span></span>
                    {on && <Icon name="check" size={20} style={{ color: 'var(--primary)' }} />}
                  </button>); }) : <p className="sub">No plumbers listed in your area yet. Choose “Any available plumber” and we’ll find someone.</p>; })()}
            </>}
            {step === 4 && <>
              <Field label="Describe the problem (optional)" multiline value={f.desc} onChange={set('desc')} maxLength={1000} />
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
              {preview ? <div style={{ position: 'relative', marginBottom: 14 }}><img src={preview} alt="" style={{ width: '100%', height: 170, objectFit: 'cover', borderRadius: 20 }} /><button onClick={() => setPhoto(null)} className="icon-btn glass" style={{ position: 'absolute', top: 8, right: 8 }} aria-label="Remove photo"><Icon name="close" size={18} /></button></div>
                : <Button variant="soft" block icon="camera" onClick={() => fileRef.current.click()}>Add a photo of the problem</Button>}
              <div style={{ height: 10 }} />
              {vidPreview ? <div style={{ position: 'relative', marginBottom: 6 }}><video src={`${vidPreview}#t=0.1`} controls playsInline preload="metadata" style={{ width: '100%', maxHeight: 220, borderRadius: 20, background: '#000' }} /><button onClick={() => setVideo(null)} className="icon-btn glass" style={{ position: 'absolute', top: 8, right: 8 }} aria-label="Remove video"><Icon name="close" size={18} /></button><div className="sub" style={{ fontSize: 12.5, marginTop: 4 }}>{(video.size / 1048576).toFixed(1)} MB · uploads when you confirm</div></div>
                : <Button variant="soft" block icon="eye" onClick={() => setVidSheet(true)}>Add a video (record live or choose)</Button>}
              {vidProgress != null && <div style={{ marginTop: 8 }}><UploadPill label="Uploading video" progress={vidProgress} /></div>}
              <MediaSheet open={vidSheet} onClose={() => setVidSheet(false)} photos={false} title="Add a video" onPick={({ file }) => { const bad = videoProblem(file); if (bad) toast(bad, 'error'); else setVideo(file); }} />
              <div className="card" style={{ marginTop: 16 }}>
                <div className="kv"><i className="ic"><Icon name="wrench" size={18} /></i><div><b>Service</b><span>{svc ? `${svc.icon || ''} ${svc.name}` : ''}</span></div></div>
                <div className="kv"><i className="ic"><Icon name="calendar" size={18} /></i><div><b>When</b><span>{fmtDate(f.date)} · {fmtTime(f.time)}</span></div></div>
                <div className="kv"><i className="ic"><Icon name="pin" size={18} /></i><div><b>Where</b><span>{f.address}</span></div></div>
                <div className="kv"><i className="ic"><Icon name="user" size={18} /></i><div><b>Plumber</b><span>{plumber ? plumber.name : 'Any available plumber'}</span></div></div>
              </div>
            </>}
          </motion.div>
        </AnimatePresence>
      </div>
    </Screen>
  );
}
