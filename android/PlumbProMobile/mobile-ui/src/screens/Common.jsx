import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Icon from '../ui/Icon';
import { Screen, Avatar, Button, Sheet, Segmented, Empty, CardSkeleton, Skeleton, StatusPill, Stars, Field, stagger, rise, softSpring, spring } from '../ui/kit';
import { EmptyArt } from '../ui/art';
import { BellButton } from './Customer';
import { useAuth, useGeo, useTheme, useToast } from '../state/app';
import { useNav } from '../state/nav';
import { useData, bump } from '../state/data';
import { api, assetUrl } from '../lib/api';
import { prepareImage } from '../lib/img';
import { ReviewFlow } from './Reviews';
import { enqueue, isOfflineError, queuedFor } from '../lib/outbox';
import { MediaSheet, MediaView, UploadPill, videoProblem } from '../ui/media';
import { haptic } from '../lib/native';
import { startRecording, micSupported, fmtVoice, MIN_VOICE_MS } from '../lib/voice';
import { usePerf, setPerfMode } from '../lib/perf';
import { useLang, setLang, LANGS } from '../lib/i18n';
import { checkForUpdate, getUpdateStatus, onUpdateStatus, otaEnabled, runningVersion } from '../lib/updates';
import { soundEnabled, setSoundEnabled, playChime } from '../lib/alerts';
import { pushStatus, enablePush, pushAvailable } from '../lib/push';
import { TrackingCard } from './Live';
import { STATUS, TRACK, fmtDate, fmtTime, timeAgo, isActive } from '../lib/format';

/* ---------- Inbox ---------- */
export function Inbox() {
  const nav = useNav(); const { user } = useAuth();
  const { data, loading, reload } = useData('convos', api.conversations, { interval: 20000 });
  const list = data?.conversations || [];
  return (
    <Screen tabbed large="Messages" title="Messages" onRefresh={reload} right={<BellButton />}>
      <div style={{ padding: '0 18px' }}>
        {loading ? [0, 1, 2, 3].map((i) => <CardSkeleton key={i} />) : list.length ? <motion.div variants={stagger} initial="hidden" animate="show">
          {list.map((c) => (
            <motion.button variants={rise} whileTap={{ scale: .98 }} key={c.booking_id} className="card" onClick={() => nav.push('Chat', { bookingId: c.booking_id, name: c.other_user_name, photo: c.other_user_photo, service: c.service_name })} style={{ width: '100%', display: 'flex', gap: 13, alignItems: 'center', padding: 14, marginBottom: 10, textAlign: 'left' }}>
              <Avatar name={c.other_user_name} src={c.other_user_photo} size={52} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ letterSpacing: '-.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.other_user_name}</b><span className="sub" style={{ fontSize: 12, flex: 'none' }}>{timeAgo(c.last_message_at)}</span></div>
                <div className="sub" style={{ fontSize: 12.5 }}>{c.service_name} · <StatusText s={c.booking_status} /></div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                  <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: Number(c.unread_count) ? 'var(--text)' : 'var(--muted)', fontWeight: Number(c.unread_count) ? 700 : 500 }}>{c.last_message ? `${c.last_sender_id === user.id ? 'You: ' : ''}${c.last_message}` : 'Say hello 👋'}</span>
                  {Number(c.unread_count) > 0 && <span className="tab-dot" style={{ position: 'static' }}>{c.unread_count}</span>}
                </div>
              </div>
            </motion.button>))}
        </motion.div> : <Empty art={<EmptyArt icon="chat" />} title="No conversations yet" text="Once a plumber is assigned to a booking, you can chat with them here." />}
      </div>
    </Screen>
  );
}
const StatusText = ({ s }) => <span style={{ fontWeight: 700 }}>{(STATUS[s] || {}).label || s}</span>;

/* ---------- Chat ---------- */
export function Chat({ bookingId, name, photo, service, pop }) {
  const { user } = useAuth(); const nav = useNav(); const toast = useToast();
  const { data, loading, setData, reload } = useData(`chat:${bookingId}`, () => api.messages(bookingId), { interval: 6000 });
  const [attachOpen, setAttachOpen] = useState(false); const [upload, setUpload] = useState(null);
  const [rec, setRec] = useState(null); const [recInfo, setRecInfo] = useState({ ms: 0, level: 0 });
  const [text, setText] = useState(''); const [sending, setSending] = useState(false);
  const scrollRef = useRef(null); const stick = useRef(true); const taRef = useRef(null);
  const [queued, setQueued] = useState([]);
  useEffect(() => { let on = true; const l = () => queuedFor(bookingId).then((q) => { if (on) setQueued(q); }).catch(() => {}); l(); window.addEventListener('pp:outbox', l); return () => { on = false; window.removeEventListener('pp:outbox', l); }; }, [bookingId]);
  const serverMsgs = data?.messages || [];
  const msgs = useMemo(() => [...serverMsgs.filter((m) => !m.pending), ...queued.map((q) => ({ id: `q${q.id}`, sender_id: user.id, message: q.type === 'message' ? q.message : '📎 Waiting to send…', created_at: new Date(q.createdAt).toISOString(), pending: true }))], [serverMsgs, queued, user.id]);
  useEffect(() => { bump('convos'); }, [msgs.length]);

  useEffect(() => {
    const el = scrollRef.current; if (!el) return undefined;
    const on = () => { stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140; };
    el.addEventListener('scroll', on, { passive: true }); return () => el.removeEventListener('scroll', on);
  });
  useEffect(() => { const el = scrollRef.current; if (el && stick.current) el.scrollTo({ top: el.scrollHeight, behavior: msgs.length < 3 ? 'auto' : 'smooth' }); }, [msgs.length]);
  useEffect(() => { const t = setTimeout(() => scrollRef.current?.scrollTo({ top: 1e6 }), 60); return () => clearTimeout(t); }, [loading]);

  const grow = (el) => { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 120)}px`; };
  const send = async () => {
    const t = text.trim(); if (!t || sending) return;
    haptic.tap(); stick.current = true;
    const temp = { id: `t${Date.now()}`, sender_id: user.id, message: t, created_at: new Date().toISOString(), pending: true };
    setData({ ...(data || {}), messages: [...msgs, temp] }); setText(''); if (taRef.current) taRef.current.style.height = 'auto';
    setSending(true);
    try { await api.sendMessage(bookingId, t); await reload(); }
    catch (e) {
      if (isOfflineError(e)) { await enqueue({ type: 'message', bookingId, message: t }, user.id); toast('You’re offline. Your message will send automatically.'); }
      else { toast(e.message, 'error'); setData({ ...(data || {}), messages: msgs }); setText(t); }
    }
    finally { setSending(false); }
  };

  const sendMedia = async ({ kind, file }) => {
    if (upload) return;
    let prepared0 = null;
    try {
      let prepared = file;
      if (kind === 'video') { const bad = videoProblem(file); if (bad) { toast(bad, 'error'); return; } }
      else { prepared = await prepareImage(file); prepared0 = prepared; }
      setUpload({ kind, progress: kind === 'video' ? 0 : null });
      const up = kind === 'video' ? await api.uploadVideo(prepared, (p) => setUpload({ kind, progress: p })) : await api.uploadChatImage(prepared);
      stick.current = true;
      await api.sendMessage(bookingId, '', up.url); await reload();
    } catch (e) {
      if (isOfflineError(e)) { await enqueue({ type: 'chatMedia', bookingId, kind, file: prepared0 || file }, user.id); toast('You’re offline. It will send when you’re back.'); }
      else toast(e.message || 'Couldn’t send that. Please try again.', 'error');
    }
    finally { setUpload(null); }
  };

  // ---- voice notes ----
  useEffect(() => {
    if (!rec) return undefined;
    const iv = setInterval(() => setRecInfo({ ms: rec.ms(), level: rec.level() }), 90);
    return () => clearInterval(iv);
  }, [rec]);
  useEffect(() => () => { if (rec) rec.cancel(); }, [rec]);
  const startVoice = async () => {
    if (upload || rec) return;
    try { haptic.tap(); const ctl = await startRecording(); ctl.onAutoStop = () => { setRec(null); }; setRecInfo({ ms: 0, level: 0 }); setRec(ctl); }
    catch (e) { toast(e.message || 'Could not start the recording.', 'error'); }
  };
  const cancelVoice = () => { if (rec) rec.cancel(); setRec(null); haptic.tap(); };
  const sendVoice = async () => {
    if (!rec) return; const ctl = rec; setRec(null);
    const { blob, ms } = await ctl.stop();
    if (!blob || ms < MIN_VOICE_MS) { toast('Too short. Tap the microphone and speak, then tap send.', 'error'); return; }
    try {
      setUpload({ kind: 'audio', progress: null });
      const up = await api.uploadAudio(blob); stick.current = true;
      await api.sendMessage(bookingId, '', up.url, ms); await reload(); haptic.success();
    } catch (e) {
      if (isOfflineError(e)) { await enqueue({ type: 'chatAudio', bookingId, file: blob, ms }, user.id); toast('You’re offline. Your voice message will send when you’re back.'); }
      else toast(e.message || 'Couldn’t send the voice message. Please try again.', 'error');
    } finally { setUpload(null); }
  };

  const rows = useMemo(() => {
    const out = []; let day = '';
    msgs.forEach((m, i) => {
      const d = new Date(m.created_at); const k = d.toDateString();
      if (k !== day) { day = k; out.push({ sep: true, k, label: fmtDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`) }); }
      const prev = msgs[i - 1]; const next = msgs[i + 1];
      out.push({ ...m, mine: m.sender_id === user.id, first: !prev || prev.sender_id !== m.sender_id, last: !next || next.sender_id !== m.sender_id });
    });
    return out;
  }, [msgs, user.id]);

  return (
    <Screen onBack={pop} scrollRef={scrollRef}
      headerLeft={<button onClick={() => nav.push('BookingDetail', { id: bookingId })} style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0, textAlign: 'left' }}><Avatar name={name} src={photo} size={38} /><span style={{ minWidth: 0 }}><b style={{ display: 'block', letterSpacing: '-.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</b><span className="sub" style={{ fontSize: 12, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{service}</span></span></button>}
      bottom={
        <div className="bottom-bar" style={{ alignItems: 'flex-end', flexWrap: 'wrap' }}>
          {upload && <div style={{ flexBasis: '100%', padding: '0 6px 2px' }}><UploadPill label={upload.kind === 'video' ? 'Sending video' : upload.kind === 'audio' ? 'Sending voice message' : 'Sending photo'} progress={upload.progress} /></div>}
          {rec ? (
            <>
              <motion.button whileTap={{ scale: .88 }} onClick={cancelVoice} aria-label="Cancel recording" style={{ width: 48, height: 48, borderRadius: 24, background: 'var(--surface)', border: '1.5px solid var(--line)', color: 'var(--red)', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name="trash" size={21} /></motion.button>
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, height: 48, padding: '0 14px', borderRadius: 24, background: 'color-mix(in srgb,var(--red) 10%,var(--surface))', border: '1.5px solid color-mix(in srgb,var(--red) 35%,transparent)' }} role="status" aria-live="polite">
                <motion.i animate={{ opacity: [1, .25, 1] }} transition={{ duration: 1, repeat: Infinity }} style={{ width: 11, height: 11, borderRadius: 6, background: 'var(--red)', flex: 'none' }} />
                <b style={{ fontVariantNumeric: 'tabular-nums', minWidth: 38 }}>{fmtVoice(recInfo.ms)}</b>
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 3, height: 26 }} aria-hidden="true">{Array.from({ length: 16 }).map((_, i) => <i key={i} style={{ flex: 1, borderRadius: 3, background: 'var(--red)', opacity: .75, height: `${Math.max(14, Math.min(100, 14 + recInfo.level * 100 * (0.5 + ((i * 7 + Math.floor(recInfo.ms / 90)) % 5) / 5)))}%`, transition: 'height .09s' }} />)}</div>
              </div>
              <motion.button whileTap={{ scale: .88 }} onClick={sendVoice} aria-label="Send voice message" style={{ width: 48, height: 48, borderRadius: 24, background: 'linear-gradient(135deg,var(--primary),var(--primary2))', color: '#fff', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name="send" size={21} /></motion.button>
            </>
          ) : (
            <>
              <motion.button whileTap={{ scale: .88 }} onClick={() => setAttachOpen(true)} disabled={!!upload} aria-label="Attach photo or video" style={{ width: 48, height: 48, borderRadius: 24, background: 'var(--surface)', border: '1.5px solid var(--line)', color: 'var(--primary)', display: 'grid', placeItems: 'center', flex: 'none', opacity: upload ? .5 : 1 }}><Icon name="plus" size={22} /></motion.button>
                        <textarea ref={taRef} rows={1} value={text} maxLength={1000} placeholder="Message…" onChange={(e) => { setText(e.target.value); grow(e.target); }}
            style={{ flex: 1, resize: 'none', border: '1.5px solid var(--line)', background: 'var(--surface)', borderRadius: 22, padding: '12px 16px', outline: 0, fontSize: 16, maxHeight: 120, lineHeight: 1.3 }} />
              {text.trim() || !micSupported()
                ? <motion.button whileTap={{ scale: .88 }} onClick={send} disabled={!text.trim()} animate={{ scale: text.trim() ? 1 : .9, opacity: text.trim() ? 1 : .45 }} style={{ width: 48, height: 48, borderRadius: 24, background: 'linear-gradient(135deg,var(--primary),var(--primary2))', color: '#fff', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name="send" size={21} /></motion.button>
                : <motion.button whileTap={{ scale: .88 }} onClick={startVoice} disabled={!!upload} aria-label="Record a voice message" style={{ width: 48, height: 48, borderRadius: 24, background: 'linear-gradient(135deg,var(--primary),var(--primary2))', color: '#fff', display: 'grid', placeItems: 'center', flex: 'none', opacity: upload ? .5 : 1 }}><Icon name="mic" size={22} /></motion.button>}
            </>
          )}
        </div>}>
      <MediaSheet open={attachOpen} onClose={() => setAttachOpen(false)} onPick={sendMedia} />
      <div style={{ padding: '8px 14px 130px', display: 'flex', flexDirection: 'column' }}>
        {loading && [0, 1, 2].map((i) => <Skeleton key={i} w={i % 2 ? '55%' : '65%'} h={44} r={20} style={{ marginBottom: 10, alignSelf: i % 2 ? 'flex-end' : 'flex-start' }} />)}
        {!loading && !msgs.length && <Empty art={<EmptyArt icon="chat" />} title="Start the conversation" text="Share the access details, gate codes or anything the plumber should know." />}
        <AnimatePresence initial={false}>
          {rows.map((m) => m.sep ? <div key={m.k} className="sub" style={{ textAlign: 'center', fontWeight: 700, fontSize: 12, margin: '14px 0 8px' }}>{m.label}</div> : (
            <motion.div key={m.id} layout="position" initial={{ opacity: 0, y: 14, scale: .96 }} animate={{ opacity: m.pending ? .6 : 1, y: 0, scale: 1 }} transition={softSpring}
              style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: m.mine ? '80%' : 'calc(80% + 34px)', marginTop: m.first ? 8 : 2, position: 'relative', paddingLeft: m.mine ? 0 : 34 }}>
              {!m.mine && m.last && <Avatar name={m.sender_name || name} src={m.sender_photo || photo} size={26} style={{ position: 'absolute', left: 0, bottom: 22 }} />}
              <div style={{ padding: '10px 14px', borderRadius: 20, borderBottomRightRadius: m.mine && m.last ? 6 : 20, borderBottomLeftRadius: !m.mine && m.last ? 6 : 20, background: m.mine ? 'linear-gradient(135deg,var(--primary),var(--primary2))' : 'var(--surface)', color: m.mine ? '#fff' : 'var(--text)', boxShadow: m.mine ? 'none' : 'var(--shadow-s)', border: m.mine ? 0 : '1px solid var(--line)', whiteSpace: 'pre-wrap', wordBreak: 'break-word', userSelect: 'text', ...(m.attachment_url ? { padding: m.attachment_type === 'audio' ? '8px 12px' : 4, ...(m.message || m.attachment_type === 'audio' ? {} : { background: 'transparent', border: 0, boxShadow: 'none' }) } : {}) }}>
                {m.attachment_url && <MediaView url={m.attachment_url} type={m.attachment_type} ms={m.attachment_ms} mine={m.mine} />}
                {m.message && <div style={m.attachment_url ? { padding: '8px 10px 4px' } : undefined}>{m.message}</div>}
              </div>
              {m.last && <div className="sub" style={{ fontSize: 11, margin: '3px 6px 0', textAlign: m.mine ? 'right' : 'left' }}>{new Date(m.created_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</div>}
            </motion.div>))}
        </AnimatePresence>
      </div>
    </Screen>
  );
}

/* ---------- Notifications ---------- */
export function Notifications({ pop }) {
  const { data, loading, reload, setData } = useData('notifs', api.notifications);
  const list = data?.notifications || [];
  const readAll = async () => { setData({ ...data, unread: 0, notifications: list.map((n) => ({ ...n, is_read: 1 })) }); try { await api.readAllNotifications(); } catch { reload(); } };
  const read = async (n) => { if (Number(n.is_read)) return; setData({ ...data, unread: Math.max(0, (data.unread || 1) - 1), notifications: list.map((x) => (x.id === n.id ? { ...x, is_read: 1 } : x)) }); try { await api.readNotification(n.id); } catch { reload(); } };
  return (
    <Screen onBack={pop} large="Notifications" title="Notifications" onRefresh={reload} right={data?.unread > 0 ? <button className="link" style={{ padding: 10 }} onClick={readAll}>Mark all read</button> : null}>
      <div style={{ padding: '0 18px' }}>
        {loading ? [0, 1, 2].map((i) => <CardSkeleton key={i} />) : list.length ? <motion.div variants={stagger} initial="hidden" animate="show">
          {list.map((n) => (
            <motion.button variants={rise} key={n.id} className="card" onClick={() => read(n)} style={{ width: '100%', textAlign: 'left', padding: 14, display: 'flex', gap: 12, marginBottom: 10, opacity: Number(n.is_read) ? .7 : 1 }}>
              <span style={{ width: 40, height: 40, borderRadius: 14, background: 'color-mix(in srgb,var(--primary) 12%,transparent)', color: 'var(--pt)', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name="bell" size={19} /></span>
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', letterSpacing: '-.01em' }}>{n.title}</b><span className="sub" style={{ display: 'block' }}>{n.message}</span><span className="sub" style={{ fontSize: 11.5 }}>{timeAgo(n.created_at)}</span></span>
              {!Number(n.is_read) && <i style={{ width: 9, height: 9, borderRadius: 5, background: 'var(--accent)', marginTop: 6 }} />}
            </motion.button>))}
        </motion.div> : <Empty art={<EmptyArt icon="bell" />} title="You’re all caught up" text="Booking updates and messages will appear here." />}
      </div>
    </Screen>
  );
}

/* ---------- Booking detail ---------- */
const CANCEL_OK = ['pending', 'assigned', 'confirmed', 'on_the_way', 'arrived'];
const NEXT = {
  assigned: { primary: ['confirmed', 'Accept job', 'check'], secondary: ['rejected', 'Decline'] },
  confirmed: { primary: ['on_the_way', 'Start journey', 'pin'], secondary: ['rejected', 'Can’t make it'] },
  on_the_way: { primary: ['arrived', 'I’ve arrived', 'pin'] },
  arrived: { primary: ['in_progress', 'Start work', 'wrench'] },
  in_progress: { primary: ['completed', 'Mark completed', 'check'] },
};

export function BookingDetail({ id, pop }) {
  const { user } = useAuth(); const nav = useNav(); const toast = useToast();
  const isPlumber = user.role === 'plumber';
  const { data, loading, error, reload } = useData(`booking:${id}`, () => api.booking(id), { interval: 20000 });
  const b = data?.booking; const history = data?.history || [];
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [review, setReview] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const rv = useData(`reviews:${id}`, () => api.bookingReviews(id), { enabled: !!data?.booking && ['completed', 'reviewed'].includes(data.booking.status) });
  const pend = useData('reviews:pending', api.pendingReviews, { enabled: !!data?.booking && ['completed', 'reviewed'].includes(data.booking.status) });
  const gaveReview = isPlumber ? rv.data?.customer_review : rv.data?.plumber_review;
  const alreadyRated = !!gaveReview;
  const [mediaOpen, setMediaOpen] = useState(false); const [mediaUp, setMediaUp] = useState(null);
  const fileRef = useRef(null); const doneFileRef = useRef(null);
  const [doneFile, setDoneFile] = useState(null);

  const refreshAll = () => { bump('booking'); bump('bookings'); bump('convos'); return reload(); };
  const act = async (fn, okMsg) => {
    setBusy(true);
    try { await fn(); haptic.success(); if (okMsg) toast(okMsg, 'success'); await refreshAll(); setConfirm(null); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const addPhoto = async (file, completion) => {
    if (!file) return; setPhotoBusy(true);
    try { const f = await prepareImage(file); await (completion ? api.uploadCompletionPhoto(id, f) : api.uploadBookingPhoto(id, f)); toast('Photo added', 'success'); await refreshAll(); }
    catch (e) { toast(e.message, 'error'); } finally { setPhotoBusy(false); }
  };

  if (loading && !b) return <Screen onBack={pop} large="Booking"><div style={{ padding: 18 }}><CardSkeleton /><CardSkeleton /></div></Screen>;
  if (!b) return <Screen onBack={pop} large="Booking"><Empty art={<EmptyArt icon="alert" />} title="Couldn’t open this booking" text={error?.message} action={<button className="btn sm" onClick={reload}>Try again</button>} /></Screen>;

  const s = STATUS[b.status] || { label: b.status, tone: 'gray', step: 0 };
  const dead = s.step === -1;
  const next = isPlumber ? NEXT[b.status] : null;
  const other = isPlumber ? { name: b.customer_name, phone: b.customer_phone, photo: b.customer_photo } : { name: b.plumber_name, phone: b.plumber_phone, photo: b.plumber_photo };
  const canChat = !!b.plumber_id && b.status !== 'expired';
  const canCancel = !isPlumber && CANCEL_OK.includes(b.status);
  const settled = ['completed', 'reviewed'].includes(b.status);
  const canReview = settled && !alreadyRated && (isPlumber || b.status === 'completed');
  const mediaList = data?.media || [];
  const canAddMedia = isPlumber ? ['in_progress', 'completed', 'reviewed'].includes(b.status) : ['pending', 'assigned', 'confirmed'].includes(b.status);
  const showBar = !!next || canCancel || canReview;

  return (
    <Screen onBack={pop} large={b.service_name} title={b.service_name} bottom={showBar ? (
      <div className="bottom-bar">
        {next?.secondary && <Button variant="danger" onClick={() => setConfirm({ title: next.secondary[1], text: 'Are you sure?', action: () => act(() => api.plumberUpdateBooking(id, next.secondary[0]), 'Updated'), tone: 'danger', label: next.secondary[1] })}>{next.secondary[1]}</Button>}
        {next && <Button block icon={next.primary[2]} busy={busy} onClick={() => (next.primary[0] === 'completed' ? setConfirm({ complete: true }) : act(() => api.plumberUpdateBooking(id, next.primary[0]), 'Status updated'))}>{next.primary[1]}</Button>}
        {canReview && <Button block icon="star" onClick={() => setReview(true)}>{isPlumber ? 'Rate this customer' : 'Rate your plumber'}</Button>}
        {canCancel && <Button block variant="danger" onClick={() => setConfirm({ title: 'Cancel this booking?', text: 'The plumber will be notified.', label: 'Yes, cancel booking', tone: 'danger', action: () => act(() => api.cancelBooking(id), 'Booking cancelled') })}>Cancel booking</Button>}
      </div>) : undefined}>
      <div style={{ padding: '0 18px' }}>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={softSpring} className="card" style={{ padding: 18, marginBottom: 14, overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 34 }}>{b.service_icon || '🔧'}</span>
            <div style={{ flex: 1 }}><StatusPill status={b.status} /><div className="sub" style={{ marginTop: 4 }}>#{b.id} · {fmtDate(b.booking_date)} at {fmtTime(b.booking_time)}</div></div>
            {isActive(b.status) && <span className="live-dot" />}
          </div>
          {!dead ? <Tracker step={s.step} /> : <div style={{ marginTop: 14, padding: 12, borderRadius: 14, background: 'color-mix(in srgb,var(--red) 10%,transparent)', color: 'var(--red)', fontWeight: 700 }}>This booking was {s.label.toLowerCase()}.</div>}
        </motion.div>

        {!isPlumber && <TrackingCard bookingId={b.id} status={b.status} />}
        {isPlumber && b.status === 'on_the_way' && <div className="card sub" style={{ padding: 12, marginBottom: 14, fontSize: 13 }}>Your live location is shared with the customer while you are on the way. Keep the app open.</div>}

        {(other.name || !isPlumber) && <div className="card" style={{ padding: 14, display: 'flex', gap: 12, alignItems: 'center', marginBottom: 14 }}>
          {other.name ? <>
            <Avatar name={other.name} src={other.photo} size={50} />
            <div style={{ flex: 1, minWidth: 0 }}><div className="sub" style={{ fontSize: 12, fontWeight: 700 }}>{isPlumber ? 'CUSTOMER' : 'YOUR PLUMBER'}</div><b style={{ fontSize: 16.5, letterSpacing: '-.02em' }}>{other.name}</b></div>
            {other.phone && <a className="icon-btn solid" href={`tel:${other.phone}`} aria-label="Call"><Icon name="phone" size={20} /></a>}
            {canChat && <button className="icon-btn solid" onClick={() => nav.push('Chat', { bookingId: b.id, name: other.name, photo: other.photo, service: b.service_name })} aria-label="Message"><Icon name="chat" size={20} /></button>}
          </> : <div className="sub" style={{ padding: 4 }}>We’re matching you with an available plumber. You’ll be notified as soon as someone accepts.</div>}
        </div>}

        <div className="card" style={{ marginBottom: 14 }}>
          <div className="kv"><i className="ic"><Icon name="calendar" size={18} /></i><div><b>When</b><span>{fmtDate(b.booking_date)} · {fmtTime(b.booking_time)}</span></div></div>
          <div className="kv"><i className="ic"><Icon name="pin" size={18} /></i><div><b>Where</b><span>{b.address}</span></div></div>
          {b.description && <div className="kv"><i className="ic"><Icon name="list" size={18} /></i><div><b>Problem</b><span>{b.description}</span></div></div>}
        </div>

        {(b.photo_url || b.completion_photo_url || (!isPlumber && ['pending', 'assigned', 'confirmed'].includes(b.status))) && <div className="card" style={{ padding: 14, marginBottom: 14 }}>
          <div style={{ display: 'grid', gap: 12 }}>
            {b.photo_url && <figure style={{ margin: 0 }}><div className="sub" style={{ fontWeight: 700, marginBottom: 6 }}>Problem photo</div><img src={assetUrl(b.photo_url)} alt="" style={{ width: '100%', maxHeight: 260, objectFit: 'cover', borderRadius: 16 }} /></figure>}
            {b.completion_photo_url && <figure style={{ margin: 0 }}><div className="sub" style={{ fontWeight: 700, marginBottom: 6 }}>Finished work</div><img src={assetUrl(b.completion_photo_url)} alt="" style={{ width: '100%', maxHeight: 260, objectFit: 'cover', borderRadius: 16 }} /></figure>}
            {!isPlumber && !b.photo_url && ['pending', 'assigned', 'confirmed'].includes(b.status) && <>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { addPhoto(e.target.files?.[0]); e.target.value = ''; }} />
              <Button variant="soft" icon="camera" busy={photoBusy} onClick={() => fileRef.current.click()}>Add a photo of the problem</Button>
            </>}
          </div>
        </div>}

        {(mediaList.length > 0 || canAddMedia) && <div className="card" style={{ padding: 14, marginBottom: 14 }}>
          <b style={{ letterSpacing: '-.02em' }}>Photos & videos</b>
          {mediaList.length > 0 && <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>{mediaList.map((m) => <MediaView key={m.id || m.url} url={m.url} type={m.kind} width="100%" />)}</div>}
          {mediaUp && <div style={{ marginTop: 10 }}><UploadPill label="Uploading" progress={mediaUp.progress} /></div>}
          {canAddMedia && <div style={{ marginTop: 10 }}><Button variant="soft" icon="camera" disabled={!!mediaUp} onClick={() => setMediaOpen(true)}>Add photo or video</Button></div>}
        </div>}
        {settled && <div className="card" style={{ padding: 14, marginBottom: 14 }}>
          <b style={{ letterSpacing: '-.02em' }}>Reviews</b>
          {[['plumber_review', 'Customer’s review of the plumber'], ['customer_review', 'Plumber’s review of the customer']].map(([k, label]) => { const r = rv.data?.[k]; return (
            <div key={k} style={{ marginTop: 10 }}><div className="sub" style={{ fontSize: 12, fontWeight: 700 }}>{label}</div>{r ? <><Stars value={r.rating} size={16} />{r.comment && <div style={{ fontSize: 14, marginTop: 2 }}>{r.comment}</div>}</> : <div className="sub" style={{ fontSize: 13.5 }}>Not reviewed yet</div>}</div>); })}
        </div>}

        {history.length > 0 && <div className="card" style={{ padding: '16px 16px 6px', marginBottom: 14 }}>
          <b style={{ letterSpacing: '-.02em' }}>Activity</b>
          <div style={{ marginTop: 12 }}>
            {[...history].reverse().map((h, i) => (
              <div key={i} style={{ display: 'flex', gap: 12, paddingBottom: 14, position: 'relative' }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}><i style={{ width: 11, height: 11, borderRadius: 6, background: i === 0 ? 'var(--primary2)' : 'var(--line)', marginTop: 4 }} />{i < history.length - 1 && <i style={{ flex: 1, width: 2, background: 'var(--line)', marginTop: 3 }} />}</div>
                <div><b style={{ fontSize: 14 }}>{(STATUS[h.status] || {}).label || h.status}</b>{h.note && <div className="sub" style={{ fontSize: 13 }}>{h.note}</div>}<div className="sub" style={{ fontSize: 11.5 }}>{new Date(h.created_at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</div></div>
              </div>))}
          </div>
        </div>}
      </div>

      <Sheet open={!!confirm && !confirm.complete} onClose={() => setConfirm(null)} title={confirm?.title}>
        <p className="sub" style={{ marginBottom: 16 }}>{confirm?.text}</p>
        <div style={{ display: 'grid', gap: 10 }}><Button variant={confirm?.tone === 'danger' ? 'danger' : undefined} busy={busy} onClick={confirm?.action}>{confirm?.label || 'Confirm'}</Button><Button variant="ghost" onClick={() => setConfirm(null)}>Keep it</Button></div>
      </Sheet>
      <Sheet open={!!confirm?.complete} onClose={() => { setConfirm(null); setDoneFile(null); }} title="Complete this job">
        <p className="sub" style={{ marginBottom: 14 }}>Add a photo of the finished work (optional). The customer will be asked to review you.</p>
        <input ref={doneFileRef} type="file" accept="image/*" hidden onChange={(e) => { setDoneFile(e.target.files?.[0] || null); e.target.value = ''; }} />
        <Button variant="soft" block icon="camera" onClick={() => doneFileRef.current.click()}>{doneFile ? `Selected: ${doneFile.name.slice(0, 22)}` : 'Add completion photo'}</Button>
        <div style={{ height: 10 }} />
        <Button block busy={busy} icon="check" onClick={() => act(async () => { await api.plumberUpdateBooking(id, 'completed'); if (doneFile) { try { await api.uploadCompletionPhoto(id, await prepareImage(doneFile)); } catch (e) { toast(`Job completed, but the photo failed: ${e.message}`, 'error'); } } setDoneFile(null); }, 'Job completed')}>Complete job</Button>
      </Sheet>
      <MediaSheet open={mediaOpen} onClose={() => setMediaOpen(false)} onPick={async ({ kind, file }) => {
        try {
          if (kind === 'video') { const bad = videoProblem(file); if (bad) { toast(bad, 'error'); return; } }
          setMediaUp({ progress: kind === 'video' ? 0 : null });
          const up = kind === 'video' ? await api.uploadVideo(file, (p) => setMediaUp({ progress: p })) : await api.uploadChatImage(await prepareImage(file));
          await api.addBookingMedia(id, up.url); toast('Added', 'success'); await refreshAll();
        } catch (e) { toast(e.message, 'error'); } finally { setMediaUp(null); }
      }} />
      <ReviewFlow open={review} onClose={() => { setReview(false); refreshAll(); }} booking={b} role={user.role} skipFirst={alreadyRated} askPlatform={!(pend.data?.platform_feedback_done)} onDone={() => { bump('reviews'); bump('booking'); bump('bookings'); }} />
    </Screen>
  );
}

function Tracker({ step }) {
  const icons = ['list', 'check', 'pin', 'wrench', 'star'];
  return (
    <div style={{ position: 'relative', margin: '22px 4px 4px' }}>
      <div className="flow" style={{ position: 'absolute', left: 18, right: 18, top: 15, height: 8 }}><motion.i initial={{ scaleX: 0 }} animate={{ scaleX: step / 4 }} transition={{ duration: .9, ease: [.22, 1, .36, 1] }} /></div>
      <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between' }}>
        {TRACK.map((t, i) => {
          const done = i <= step; const cur = i === step;
          return (
            <div key={t.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 52, gap: 6 }}>
              <motion.span initial={false} animate={{ scale: cur ? 1.12 : 1, background: done ? 'var(--primary2)' : 'var(--surface2)', color: done ? '#fff' : 'var(--muted)' }} style={{ width: 38, height: 38, borderRadius: 19, display: 'grid', placeItems: 'center', boxShadow: cur ? '0 0 0 6px color-mix(in srgb,var(--primary2) 22%,transparent)' : 'none', border: '3px solid var(--surface)' }}><Icon name={done && !cur && i < 4 ? 'check' : icons[i]} size={17} stroke={2.4} /></motion.span>
              <span style={{ fontSize: 10.5, fontWeight: 800, color: done ? 'var(--text)' : 'var(--muted)', textAlign: 'center', lineHeight: 1.1 }}>{t.label}</span>
            </div>);
        })}
      </div>
    </div>
  );
}

/* ---------- Profile tab ---------- */
export function ProfileTab() {
  const { user, logout, updateUser } = useAuth(); const theme = useTheme(); const nav = useNav(); const geo = useGeo(); const toast = useToast();
  const isPlumber = user.role === 'plumber';
  const prof = useData(isPlumber ? 'myprofile' : null, api.myProfile, { enabled: isPlumber });
  const [out, setOut] = useState(false); const [about, setAbout] = useState(false); const [busy, setBusy] = useState(false);
  const fileRef = useRef(null); const camRef = useRef(null); const [photoSheet, setPhotoSheet] = useState(false);
  const [push, setPush] = useState('unavailable'); const [snd, setSnd] = useState(soundEnabled()); const perf = usePerf(); const lang = useLang(); const [pick, setPick] = useState(null); const [upd, setUpd] = useState(getUpdateStatus()); useEffect(() => onUpdateStatus(setUpd), []);
  useEffect(() => { pushStatus().then(setPush); }, []);
  const photo = isPlumber ? prof.data?.profile?.photo_url : user.photo_url;
  const changePhoto = async (file) => {
    if (!file) return; setBusy(true); setPhotoSheet(false);
    try {
      const img = await prepareImage(file);
      if (isPlumber) { await api.uploadMyPhoto(img); await prof.reload(); }
      else { const r = await api.uploadMyAvatar(img); updateUser({ photo_url: r.photo_url }); }
      haptic.success(); toast('Profile photo updated', 'success');
    } catch (e) { haptic.error(); toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const removePhoto = async () => {
    setBusy(true); setPhotoSheet(false);
    try { await api.removeMyAvatar(); updateUser({ photo_url: null }); toast('Photo removed', 'success'); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const Row = ({ icon, label, sub, onClick, danger, right }) => (
    <button className="kv" onClick={onClick} style={{ width: '100%', alignItems: 'center', textAlign: 'left' }}>
      <i className="ic" style={danger ? { background: 'color-mix(in srgb,var(--red) 12%,transparent)', color: 'var(--red)' } : undefined}><Icon name={icon} size={18} /></i>
      <div style={{ flex: 1, minWidth: 0 }}><span style={{ color: danger ? 'var(--red)' : undefined }}>{label}</span>{sub && <div className="sub" style={{ fontSize: 12.5 }}>{sub}</div>}</div>{right || <Icon name="right" size={17} style={{ color: 'var(--muted)' }} />}
    </button>);
  return (
    <Screen tabbed large="Profile" title="Profile" right={<BellButton />}>
      <motion.div variants={stagger} initial="hidden" animate="show" style={{ padding: '0 18px' }}>
        <motion.div variants={rise} className="card" style={{ padding: 18, display: 'flex', gap: 16, alignItems: 'center', marginBottom: 16 }}>
          <div style={{ position: 'relative' }}>
            <button onClick={() => setPhotoSheet(true)} aria-label="Change profile photo" style={{ display: 'block', borderRadius: '50%' }}><Avatar name={user.name} src={photo} size={72} /></button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { changePhoto(e.target.files?.[0]); e.target.value = ''; }} />
            <input ref={camRef} type="file" accept="image/*" capture="user" hidden onChange={(e) => { changePhoto(e.target.files?.[0]); e.target.value = ''; }} />
            <button onClick={() => setPhotoSheet(true)} aria-label="Change photo" style={{ position: 'absolute', right: -4, bottom: -4, width: 30, height: 30, borderRadius: 15, background: 'var(--primary)', color: '#fff', display: 'grid', placeItems: 'center', border: '3px solid var(--surface)' }}>{busy ? <span className="spin" style={{ width: 13, height: 13 }} /> : <Icon name="camera" size={14} />}</button>
          </div>
          <div style={{ minWidth: 0 }}><b style={{ fontSize: 20, letterSpacing: '-.03em', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name}</b><div className="sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div><span className="pill teal" style={{ marginTop: 6 }}>{isPlumber ? (prof.data?.profile?.verified ? 'Verified plumber' : 'Plumber') : 'Customer'}</span></div>
        </motion.div>

        <motion.div variants={rise} className="card" style={{ marginBottom: 16 }}>
          {isPlumber && <Row icon="edit" label="Edit profile & service area" sub="Photo, bio, experience, radius" onClick={() => nav.push('EditProfile')} />}
          <Row icon="bell" label="Notifications" onClick={() => nav.push('Notifications')} />
          {pushAvailable && <Row icon="bell" label="Push alerts" sub={push === 'granted' ? 'On: you’ll be alerted about jobs and messages' : push === 'denied' ? 'Blocked. Enable in Android Settings > Apps > PlumbPro' : 'Tap to turn on'} right={<span className={`pill ${push === 'granted' ? 'green' : 'gray'}`}>{push === 'granted' ? 'On' : 'Off'}</span>} onClick={async () => { if (push === 'granted') return; const r = await enablePush(); setPush(r); toast(r === 'granted' ? 'Push alerts are on' : 'Turn them on in Android Settings', r === 'granted' ? 'success' : 'info'); }} />}
          <Row icon="info" label="App version" sub={`${typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : ''}${runningVersion().version.includes('-ota.') ? ` · patch ${runningVersion().version.split('-ota.')[1]}` : ''} · ${upd.message || (otaEnabled() ? 'Tap to check for updates' : 'Updates through the installed app')}`} right={<span className={`pill ${upd.state === 'ready' || upd.apk ? 'green' : 'gray'}`}>{upd.state === 'checking' || upd.state === 'downloading' ? '…' : upd.state === 'ready' ? 'Ready' : upd.apk ? 'New' : 'Check'}</span>} onClick={() => checkForUpdate({ force: true }).then((s) => toast(s.message || 'Checked.'))} />
          <Row icon="globe" label="Language" sub={lang === 'ne' ? 'नेपाली' : 'English'} right={<span className="pill gray">{lang === 'ne' ? 'नेपाली' : 'English'}</span>} onClick={() => setPick('lang')} />
          <Row icon="clock" label="Animations" sub={perf.mode === 'full' ? 'Full: every animation and effect' : perf.mode === 'balanced' ? 'Balanced: slightly lighter effects' : 'Light: for older phones, fewer effects'} right={<span className="pill gray">{perf.mode === 'full' ? 'Full' : perf.mode === 'balanced' ? 'Balanced' : 'Lighter'}</span>} onClick={() => setPick('anim')} />
          <Row icon="bell" label="Alert sound" sub="Chime and vibration for new jobs and messages" right={<span className={`pill ${snd ? 'green' : 'gray'}`}>{snd ? 'On' : 'Off'}</span>} onClick={() => { const n = !snd; setSnd(n); setSoundEnabled(n); if (n) playChime(); }} />
          {!isPlumber && <Row icon="calendar" label="My bookings" onClick={() => nav.setTab('bookings')} />}
          {!isPlumber && <Row icon="pin" label="Saved location" sub={geo.geo ? geo.geo.label : 'Not set'} onClick={() => { geo.detect().then(() => toast('Location updated', 'success')).catch((e) => toast(e.message, 'error')); }} />}
        </motion.div>

        <motion.div variants={rise} className="card" style={{ padding: 16, marginBottom: 16 }}>
          <b style={{ display: 'block', marginBottom: 10, letterSpacing: '-.02em' }}>Appearance</b>
          <Segmented value={theme.mode} onChange={theme.set} options={[{ value: 'system', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
        </motion.div>

        <motion.div variants={rise} className="card" style={{ marginBottom: 16 }}>
          <Row icon="info" label="About PlumbPro" onClick={() => setAbout(true)} />
          <Row icon="logout" label="Sign out" danger onClick={() => setOut(true)} right={<span />} />
        </motion.div>
      </motion.div>
      <Sheet open={pick === 'lang'} onClose={() => setPick(null)} title="Language">
        <div style={{ display: 'grid', gap: 10 }}>{LANGS.map((l) => <button key={l.code} className="card press choice" data-on={lang === l.code} onClick={() => { setLang(l.code); haptic.select(); setPick(null); }}><b>{l.name}</b><span className="sub">{l.hint}</span>{lang === l.code && <Icon name="check" size={22} stroke={2.6} />}</button>)}</div>
      </Sheet>
      <Sheet open={pick === 'anim'} onClose={() => setPick(null)} title="Animations">
        <div style={{ display: 'grid', gap: 10 }}>{[['full', 'Full', 'Full: every animation and effect'], ['balanced', 'Balanced', 'Balanced: slightly lighter effects'], ['light', 'Lighter', 'Light: for older phones, fewer effects']].map(([m, name, sub]) => <button key={m} className="card press choice" data-on={perf.mode === m} onClick={() => { setPerfMode(m); haptic.select(); setPick(null); }}><b>{name}</b><span className="sub">{sub}</span>{perf.mode === m && <Icon name="check" size={22} stroke={2.6} />}</button>)}</div>
      </Sheet>
      <Sheet open={out} onClose={() => setOut(false)} title="Sign out?"><p className="sub" style={{ marginBottom: 16 }}>You can sign back in anytime.</p><div style={{ display: 'grid', gap: 10 }}><Button variant="danger" onClick={() => { haptic.warn(); logout(); }}>Sign out</Button><Button variant="ghost" onClick={() => setOut(false)}>Stay signed in</Button></div></Sheet>
      <Sheet open={photoSheet} onClose={() => setPhotoSheet(false)} title="Profile photo">
        <div style={{ display: 'grid', gap: 10 }}>
          <Button icon="camera" onClick={() => camRef.current?.click()}>Take a photo</Button>
          <Button variant="soft" icon="image" onClick={() => fileRef.current?.click()}>Choose from gallery</Button>
          {!isPlumber && photo && <Button variant="ghost" onClick={removePhoto}>Remove photo</Button>}
        </div>
      </Sheet>
      <Sheet open={about} onClose={() => setAbout(false)} title="PlumbPro"><p className="sub" style={{ lineHeight: 1.55, marginBottom: 12 }}>Find verified plumbers near you, book a visit, chat and follow the job until it’s done.</p><p className="sub">App version {typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : ''} · UI build {typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev'}</p></Sheet>
    </Screen>
  );
}
