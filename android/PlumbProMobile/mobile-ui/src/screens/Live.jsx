import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import Icon from '../ui/Icon';
import { Screen, Button, Field, Skeleton } from '../ui/kit';
import { SuccessBurst } from '../ui/art';
import { useAuth, useGeo, useToast } from '../state/app';
import { useGate } from '../ui/guest';
import { useNav } from '../state/nav';
import { useData, bump } from '../state/data';
import { api } from '../lib/api';
import { haptic, getBestPosition, reverseGeocode, watchPositionStream } from '../lib/native';

const FRESH_MS = 10 * 60 * 1000;

/* ---------- Emergency request (customer) ---------- */
export function EmergencyFlow({ pop }) {
  const { user } = useAuth(); const nav = useNav(); const toast = useToast(); const { geo } = useGeo(); const gate = useGate();
  const services = useData('services', api.services);
  const [svc, setSvc] = useState(null);
  const [address, setAddress] = useState(geo?.label && !geo.manual ? geo.label : '');
  const [desc, setDesc] = useState('');
  const [fix, setFix] = useState(geo?.lat != null && Date.now() - (geo.at || 0) < FRESH_MS ? { lat: geo.lat, lng: geo.lng } : null);
  const [locBusy, setLocBusy] = useState(false); const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(''); const [done, setDone] = useState(null);
  const list = services.data?.services || [];

  const locate = async () => {
    setLocBusy(true); setErr('');
    try {
      const f = await getBestPosition({ goodAccuracy: 80 });
      setFix({ lat: f.lat, lng: f.lng });
      const place = await reverseGeocode(f.lat, f.lng);
      setAddress((a) => (a.trim().length >= 5 ? a : place?.label || `${f.lat.toFixed(5)}, ${f.lng.toFixed(5)}`));
      haptic.success();
    } catch (e) { setErr(e.message); } finally { setLocBusy(false); }
  };
  useEffect(() => { if (!fix) locate(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    if (!gate('book')) return;
    if (user.role !== 'customer') { setErr('Only customer accounts can send an emergency request.'); return; }
    if (!fix) { setErr('We need your location to find the nearest plumber. Tap “Use my current location”.'); return; }
    setBusy(true); setErr('');
    try {
      const r = await api.emergency({ service_id: svc, address: address.trim(), description: desc.trim(), latitude: fix.lat, longitude: fix.lng });
      bump('bookings'); haptic.success(); setDone(r);
    } catch (e) {
      if (e.status === 409 && /already/i.test(e.message)) { bump('bookings'); toast(e.message, 'info'); pop(); return; }
      haptic.error(); setErr(e.message);
    } finally { setBusy(false); }
  };

  if (done) return (
    <Screen onBack={null} large={null}>
      <div style={{ minHeight: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 28px' }}>
        <SuccessBurst />
        <h1 style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-.04em', marginTop: 34 }}>{done.notified ? 'Plumbers alerted' : 'Request received'}</h1>
        <p className="sub" style={{ marginTop: 8, maxWidth: 310, fontSize: 15 }}>
          {done.notified
            ? `We alerted ${done.notified} nearby plumber${done.notified > 1 ? 's' : ''}. The first one to accept is assigned, and you’ll be notified straight away.`
            : `No plumber is available within ${done.radius_km} km right now. Our team has been told and will assign someone.`}
        </p>
        <div style={{ display: 'grid', gap: 10, width: '100%', marginTop: 30 }}>
          <Button onClick={() => { nav.setTab('bookings'); nav.push('BookingDetail', { id: done.booking.id }); }}>Follow this request</Button>
          <Button variant="ghost" onClick={() => nav.setTab('bookings')}>Done</Button>
        </div>
      </div>
    </Screen>);

  const ready = !!svc && address.trim().length >= 5 && !!fix;
  return (
    <Screen onBack={pop} title="Emergency" large="Emergency help"
      bottom={<div className="bottom-bar" style={{ flexDirection: 'column', gap: 8 }}>
        {err && <div className="err-msg" style={{ margin: 0 }}><Icon name="alert" size={18} /><span>{err}</span></div>}
        <Button block disabled={!ready} busy={busy} icon="alert" onClick={send}>Alert nearby plumbers</Button>
      </div>}>
      <div style={{ padding: '4px 18px 16px' }}>
        <p className="sub" style={{ marginBottom: 14 }}>We alert the closest available plumbers at once. The first to accept is on the way. For gas leaks or flooding near electricity, call your local emergency number first.</p>
        <div className="sub" style={{ fontWeight: 800, margin: '4px 2px 8px' }}>What is wrong?</div>
        {services.loading ? <Skeleton h={90} r={20} /> : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {list.map((s) => <button key={s.id} className={`chip ${svc === s.id ? 'on' : ''}`} onClick={() => { haptic.select(); setSvc(s.id); }} style={{ padding: '10px 14px' }}>{s.icon || ''} {s.name}</button>)}
          </div>)}
        <div style={{ height: 14 }} />
        <Field label="Your address or landmark" multiline value={address} onChange={setAddress} maxLength={255} />
        <Button variant="soft" block icon="locate" busy={locBusy} onClick={locate}>{fix ? 'Location found. Refresh' : 'Use my current location'}</Button>
        <div style={{ height: 14 }} />
        <Field label="Describe it (optional)" multiline value={desc} onChange={setDesc} maxLength={500} />
      </div>
    </Screen>
  );
}

/* ---------- Tracking card (customer sees the plumber coming) ---------- */
const mapsUrl = (lat, lng) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

function RouteGraphic({ plumber, dest }) {
  // Equirectangular offsets in metres, scaled to fit a 280x120 box. Orientation: north is up.
  const g = useMemo(() => {
    const k = Math.cos((dest.lat * Math.PI) / 180);
    const dx = (plumber.lng - dest.lng) * 111320 * k; const dy = (plumber.lat - dest.lat) * 110540;
    const s = Math.min(120 / (Math.abs(dx) || 1e-9), 44 / (Math.abs(dy) || 1e-9));
    const f = Number.isFinite(s) ? Math.min(s, 1e6) : 0;
    return { x: 140 + dx * f, y: 60 - dy * f };
  }, [plumber.lat, plumber.lng, dest.lat, dest.lng]);
  return (
    <svg viewBox="0 0 280 120" role="img" aria-label="Plumber position relative to your address" style={{ width: '100%', height: 120, borderRadius: 18, background: 'color-mix(in srgb,var(--primary) 7%,var(--surface))' }}>
      <line x1={g.x} y1={g.y} x2="140" y2="60" stroke="var(--primary)" strokeWidth="3" strokeDasharray="2 7" strokeLinecap="round" opacity=".7" />
      <circle cx="140" cy="60" r="9" fill="var(--red, #d64545)" /><circle cx="140" cy="60" r="3.2" fill="#fff" />
      <motion.circle animate={{ cx: g.x, cy: g.y }} transition={{ type: 'spring', stiffness: 60, damping: 18 }} r="11" fill="var(--primary)" />
      <motion.circle animate={{ cx: g.x, cy: g.y }} transition={{ type: 'spring', stiffness: 60, damping: 18 }} r="4" fill="#fff" />
    </svg>
  );
}

export function TrackingCard({ bookingId, status }) {
  const live = ['on_the_way', 'arrived'].includes(status);
  const { data } = useData(`tracking:${bookingId}:${status}`, () => api.tracking(bookingId), { interval: 8000, enabled: live });
  if (!live) return null;
  const t = data;
  const d = t?.destination; const p = t?.plumber;
  return (
    <div className="card" style={{ padding: 16, marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <span className="live-dot" />
        <b style={{ flex: 1, letterSpacing: '-.02em' }}>{status === 'arrived' ? 'Your plumber has arrived' : 'Your plumber is on the way'}</b>
        {status === 'on_the_way' && t?.eta_min != null && <span className="pill teal" style={{ fontWeight: 800 }}>~{t.eta_min} min</span>}
      </div>
      {!t ? <Skeleton h={120} r={18} /> : (p && d) ? <RouteGraphic plumber={p} dest={d} /> : (
        <div className="sub" style={{ padding: '10px 2px' }}>{t.reason || 'Waiting for your plumber’s location…'}</div>)}
      {p && <div className="sub" style={{ marginTop: 10, fontSize: 13 }}>
        {t.distance_km != null && <>About <b>{t.distance_km} km</b> away. </>}
        {t.eta_is_estimate && status === 'on_the_way' && 'ETA is an estimate and changes with traffic. '}
        {p.stale && <span style={{ color: 'var(--amber)', fontWeight: 700 }}>Last update {p.age_s}s ago. The plumber may have lost signal.</span>}
      </div>}
      {p && <a className="btn soft sm" style={{ marginTop: 10, display: 'inline-flex', gap: 6, alignItems: 'center' }} href={mapsUrl(p.lat, p.lng)} target="_blank" rel="noreferrer"><Icon name="pin" size={16} />See plumber in Maps</a>}
    </div>
  );
}

/* ---------- Plumber shares position while on the way (mounted for plumbers only) ---------- */
export function ShareBeacon() {
  const jobs = useData('bookings:plumber', api.plumberBookings, { interval: 20000 });
  const active = (jobs.data?.bookings || []).find((b) => b.status === 'on_the_way');
  const id = active?.id;
  const toast = useToast();
  const last = useRef({ at: 0, failed: 0 }); const warned = useRef(false);
  useEffect(() => {
    if (!id) return undefined;
    warned.current = false;
    const stop = watchPositionStream((f) => {
      const now = Date.now();
      if (now - last.current.at < 8000) return; // at most one update per 8 s
      last.current.at = now;
      api.postLocation(id, { lat: f.lat, lng: f.lng, accuracy: f.accuracy, speed: f.speed ?? undefined, heading: f.heading ?? undefined })
        .then(() => { last.current.failed = 0; })
        .catch((e) => { if (e.status === 409) bump('bookings'); else last.current.failed += 1; });
    }, (e) => { if (!warned.current) { warned.current = true; toast(`Customer can’t see your position. ${e.message}`, 'error'); } });
    return stop;
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/* ---------- Emergency offers (plumber home) ---------- */
export function EmergencyOffers() {
  const toast = useToast(); const nav = useNav();
  const { data, reload } = useData('emergency:open', api.openEmergencies, { interval: 10000 });
  const [busy, setBusy] = useState(null);
  const items = data?.emergencies || [];
  if (!items.length) return null;
  const accept = async (e) => {
    setBusy(e.id);
    try { await api.acceptEmergency(e.id); haptic.success(); toast('You got the job. Head to the customer.', 'success'); bump('booking'); bump('bookings'); await reload(); nav.push('BookingDetail', { id: e.id }); }
    catch (er) { haptic.warn(); toast(er.message, er.status === 409 ? 'info' : 'error'); await reload(); } finally { setBusy(null); }
  };
  return (
    <div style={{ padding: '14px 18px 0', display: 'grid', gap: 10 }}>
      {items.map((e) => (
        <div key={e.id} className="card" style={{ padding: 14, borderColor: 'var(--red, #d64545)' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span className="pill" style={{ background: 'color-mix(in srgb,var(--red,#d64545) 14%,transparent)', color: 'var(--red,#d64545)', fontWeight: 800 }}>EMERGENCY</span><span className="sub" style={{ fontSize: 12.5 }}>{e.distance_km != null ? `${e.distance_km} km away` : ''}</span></div>
          <b style={{ display: 'block', marginTop: 8, fontSize: 16 }}>{e.service_icon || '🔧'} {e.service_name}</b>
          <div className="sub" style={{ margin: '2px 0 10px' }}>{e.address}</div>
          <Button block busy={busy === e.id} onClick={() => accept(e)}>Accept. I’ll go now</Button>
        </div>))}
    </div>
  );
}
