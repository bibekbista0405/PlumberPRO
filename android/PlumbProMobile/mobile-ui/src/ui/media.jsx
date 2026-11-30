import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Icon from './Icon';
import { Button, Sheet } from './kit';
import { useBackHandler } from '../state/nav';
import { assetUrl } from '../lib/api';
import { haptic } from '../lib/native';
import { prepareImage } from '../lib/img';

export const MAX_VIDEO_MB = 30;
const host = () => (typeof document !== 'undefined' ? document.getElementById('overlay-root') : null);
const portal = (node) => (host() ? createPortal(node, host()) : node);
const fmtClock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// Returns an error string for videos the server would refuse, otherwise ''.
export function videoProblem(file) {
  if (!file) return 'No video selected.';
  if (!/^video\//i.test(file.type) && !/\.(mp4|mov|3gp|webm|m4v)$/i.test(file.name || '')) return 'Please choose a video file.';
  if (file.size > MAX_VIDEO_MB * 1048576) return `That video is ${(file.size / 1048576).toFixed(0)} MB. The limit is ${MAX_VIDEO_MB} MB, so record a shorter clip (about 30 seconds) or use the in-app recorder.`;
  return '';
}
export { prepareImage };

/* ---------- Live camera recorder (in-app, size-controlled) ---------- */
function pickMime() {
  const list = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
  return (window.MediaRecorder && list.find((m) => MediaRecorder.isTypeSupported(m))) || '';
}

export function VideoRecorder({ open, onClose, onDone, maxSeconds = 30 }) {
  const videoRef = useRef(null); const streamRef = useRef(null); const recRef = useRef(null); const chunks = useRef([]);
  const tick = useRef(null); const startedAt = useRef(0); const fallbackRef = useRef(null);
  const [facing, setFacing] = useState('environment');
  const [phase, setPhase] = useState('starting'); // starting | live | recording | review | error
  const [secs, setSecs] = useState(0); const [error, setError] = useState('');
  const [clip, setClip] = useState(null); const [clipUrl, setClipUrl] = useState('');

  const stopStream = () => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; };
  const reset = useCallback(() => { clearInterval(tick.current); stopStream(); setClip(null); setClipUrl((u) => { if (u) URL.revokeObjectURL(u); return ''; }); setSecs(0); }, []);
  const close = useCallback(() => { try { if (recRef.current?.state === 'recording') { recRef.current.onstop = null; recRef.current.stop(); } } catch { /* ignore */ } reset(); onClose(); }, [onClose, reset]);
  useBackHandler(open ? () => { if (phase === 'review') { startCamera(); } else close(); return true; } : null); // eslint-disable-line no-use-before-define

  const startCamera = useCallback(async (face = facing) => {
    setError(''); setPhase('starting'); setClip(null); setClipUrl((u) => { if (u) URL.revokeObjectURL(u); return ''; }); stopStream();
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('Live recording isn’t available on this device.'); setPhase('error'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: face }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => {}); }
      setPhase('live');
    } catch (e) {
      setError(e?.name === 'NotAllowedError' ? 'Camera or microphone access was denied. Allow it in Settings, or use your phone’s camera app instead.' : 'Couldn’t start the camera. You can use your phone’s camera app instead.');
      setPhase('error');
    }
  }, [facing]);

  useEffect(() => { if (open) startCamera(); else reset(); return reset; }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = useCallback(() => {
    clearInterval(tick.current);
    const rec = recRef.current; if (rec && rec.state === 'recording') rec.stop();
  }, []);
  const begin = () => {
    const stream = streamRef.current; if (!stream) return;
    chunks.current = [];
    const mimeType = pickMime();
    let rec;
    try { rec = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 1400000, audioBitsPerSecond: 64000 }); }
    catch { setError('This device can’t record video here. Use your phone’s camera app instead.'); setPhase('error'); return; }
    rec.ondataavailable = (e) => { if (e.data?.size) chunks.current.push(e.data); };
    rec.onstop = () => {
      const type = (rec.mimeType || mimeType || 'video/webm').split(';')[0];
      const blob = new Blob(chunks.current, { type });
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      const file = new File([blob], `plumbpro-${Date.now()}.${ext}`, { type });
      stopStream(); setClip(file); setClipUrl(URL.createObjectURL(blob)); setPhase('review');
    };
    recRef.current = rec; rec.start(1000); startedAt.current = Date.now(); setSecs(0); setPhase('recording'); haptic.tap();
    tick.current = setInterval(() => { const s = (Date.now() - startedAt.current) / 1000; setSecs(s); if (s >= maxSeconds) finish(); }, 250);
  };
  const flip = () => { const next = facing === 'environment' ? 'user' : 'environment'; setFacing(next); startCamera(next); };
  const use = () => { const f = clip; const problem = videoProblem(f); if (problem) { setError(problem); return; } reset(); onDone(f); };

  const view = (
    <AnimatePresence>
      {open && (
        <motion.div key="rec" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, background: '#000', zIndex: 5, pointerEvents: 'auto', display: 'flex', flexDirection: 'column' }}>
          <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
            <video ref={videoRef} muted playsInline autoPlay style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: phase === 'review' ? 'none' : 'block', transform: facing === 'user' ? 'scaleX(-1)' : 'none' }} />
            {phase === 'review' && clipUrl && <video src={clipUrl} controls playsInline autoPlay loop style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', background: '#000' }} />}
            <div style={{ position: 'absolute', top: 'calc(var(--sat) + 10px)', left: 12, right: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <button onClick={close} aria-label="Close" style={{ width: 44, height: 44, borderRadius: 22, background: 'rgba(0,0,0,.45)', color: '#fff', display: 'grid', placeItems: 'center' }}><Icon name="close" size={22} /></button>
              {phase === 'recording' && <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 20, background: 'rgba(0,0,0,.5)', color: '#fff', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}><motion.i animate={{ opacity: [1, .25, 1] }} transition={{ repeat: Infinity, duration: 1 }} style={{ width: 10, height: 10, borderRadius: 5, background: '#ff3b30' }} />{fmtClock(secs)} / {fmtClock(maxSeconds)}</div>}
              {phase === 'live' ? <button onClick={flip} aria-label="Switch camera" style={{ width: 44, height: 44, borderRadius: 22, background: 'rgba(0,0,0,.45)', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 20 }}>⟲</button> : <span style={{ width: 44 }} />}
            </div>
            {phase === 'starting' && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#fff' }}><span className="spin" /></div>}
            {phase === 'error' && (
              <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 28, textAlign: 'center', color: '#fff' }}>
                <div style={{ display: 'grid', gap: 14, maxWidth: 300 }}>
                  <p style={{ fontSize: 15, lineHeight: 1.45 }}>{error}</p>
                  <input ref={fallbackRef} type="file" accept="video/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { const p = videoProblem(f); if (p) setError(p); else { reset(); onDone(f); } } }} />
                  <Button onClick={() => fallbackRef.current?.click()}>Open phone camera app</Button>
                  <Button variant="ghost" onClick={() => startCamera()}><span style={{ color: '#fff' }}>Try again</span></Button>
                </div>
              </div>)}
          </div>
          <div style={{ padding: '18px 20px calc(var(--sab) + 22px)', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 22, minHeight: 130 }}>
            {phase === 'live' && <>
              <span className="sub" style={{ color: '#fff9', width: 90, textAlign: 'center', fontSize: 12.5 }}>Up to {maxSeconds}s</span>
              <button onClick={begin} aria-label="Start recording" style={{ width: 74, height: 74, borderRadius: 37, border: '5px solid #fff', display: 'grid', placeItems: 'center' }}><i style={{ width: 54, height: 54, borderRadius: 27, background: '#ff3b30', display: 'block' }} /></button>
              <span style={{ width: 90 }} />
            </>}
            {phase === 'recording' && <button onClick={finish} aria-label="Stop recording" style={{ width: 74, height: 74, borderRadius: 37, border: '5px solid #fff', display: 'grid', placeItems: 'center' }}><i style={{ width: 30, height: 30, borderRadius: 7, background: '#ff3b30', display: 'block' }} /></button>}
            {phase === 'review' && <div style={{ display: 'grid', gap: 10, width: '100%' }}>
              {error && <p style={{ color: '#ffb4ab', fontSize: 13.5, textAlign: 'center' }}>{error}</p>}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 12 }}>
                <button className="btn" onClick={() => startCamera()} style={{ background: "rgba(255,255,255,.16)", color: "#fff" }}>Retake</button>
                <Button onClick={use}>Use video · {(clip.size / 1048576).toFixed(1)} MB</Button>
              </div></div>}
          </div>
        </motion.div>)}
    </AnimatePresence>);
  return portal(view);
}

/* ---------- Attach sheet: camera photo, gallery photo, live video, gallery video ---------- */
export function MediaSheet({ open, onClose, onPick, photos = true, videos = true, title = 'Add to this message' }) {
  const photoCam = useRef(null); const photoLib = useRef(null); const videoLib = useRef(null);
  const [recording, setRecording] = useState(false);
  const choose = (kind) => (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; onClose(); onPick({ kind, file: f }); };
  const Opt = ({ icon, label, sub, onClick }) => (
    <button onClick={onClick} className="card press" style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', textAlign: 'left', padding: 14 }}>
      <span className="blob" style={{ width: 44, height: 44, flex: 'none' }}><Icon name={icon} size={21} /></span>
      <span><b style={{ display: 'block' }}>{label}</b><span className="sub" style={{ fontSize: 12.5 }}>{sub}</span></span>
    </button>);
  return (
    <>
      <Sheet open={open && !recording} onClose={onClose} title={title}>
        <input ref={photoCam} type="file" accept="image/*" capture="environment" hidden onChange={choose('image')} />
        <input ref={photoLib} type="file" accept="image/*" hidden onChange={choose('image')} />
        <input ref={videoLib} type="file" accept="video/*" hidden onChange={choose('video')} />
        <div style={{ display: 'grid', gap: 10 }}>
          {photos && <Opt icon="camera" label="Take a photo" sub="Use the camera" onClick={() => photoCam.current?.click()} />}
          {videos && <Opt icon="eye" label="Record a video" sub={`Live from the camera, up to 30 seconds`} onClick={() => setRecording(true)} />}
          {photos && <Opt icon="image" label="Photo from gallery" sub="Choose an existing picture" onClick={() => photoLib.current?.click()} />}
          {videos && <Opt icon="list" label="Video from gallery" sub={`Up to ${MAX_VIDEO_MB} MB`} onClick={() => videoLib.current?.click()} />}
        </div>
      </Sheet>
      <VideoRecorder open={open && recording} onClose={() => { setRecording(false); onClose(); }} onDone={(file) => { setRecording(false); onClose(); onPick({ kind: 'video', file }); }} />
    </>
  );
}

/* ---------- Showing media ---------- */
export function Lightbox({ src, onClose }) {
  useBackHandler(src ? () => { onClose(); return true; } : null);
  return portal(
    <AnimatePresence>
      {src && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} style={{ position: 'absolute', inset: 0, zIndex: 6, background: 'rgba(0,0,0,.94)', display: 'grid', placeItems: 'center', pointerEvents: 'auto' }}>
        <img src={src} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
        <button onClick={onClose} aria-label="Close" style={{ position: 'absolute', top: 'calc(var(--sat) + 10px)', right: 12, width: 44, height: 44, borderRadius: 22, background: 'rgba(255,255,255,.18)', color: '#fff', display: 'grid', placeItems: 'center' }}><Icon name="close" size={22} /></button>
      </motion.div>}
    </AnimatePresence>);
}

export function MediaView({ url, type, radius = 16, width = 230 }) {
  const [big, setBig] = useState('');
  const src = assetUrl(url);
  if (!url) return null;
  if (type === 'video') return <video src={`${src}#t=0.1`} controls playsInline preload="metadata" style={{ width, maxWidth: '100%', borderRadius: radius, display: 'block', background: '#000' }} />;
  return (<>
    <button onClick={() => setBig(src)} style={{ display: 'block', borderRadius: radius, overflow: 'hidden' }}><img src={src} alt="Attachment" loading="lazy" style={{ width, maxWidth: '100%', maxHeight: 280, objectFit: 'cover', display: 'block' }} /></button>
    <Lightbox src={big} onClose={() => setBig('')} />
  </>);
}

// Small "uploading 62%" pill.
export function UploadPill({ label, progress }) {
  return <div className="sub" style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13 }}><span className="spin" style={{ width: 14, height: 14 }} />{label}{progress != null ? ` ${Math.round(progress * 100)}%` : ''}</div>;
}
