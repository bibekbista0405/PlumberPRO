import React, { useEffect, useRef, useState } from 'react';
import { acceptEmergency, getOpenEmergencies, postLiveLocation } from '../api/liveApi';

// Shares the plumber's position with the customer while a job is "on the way". Browser tab must stay open.
export function LocationBeacon({ bookings }) {
  const id = (bookings || []).find((b) => b.status === 'on_the_way')?.id;
  const [note, setNote] = useState('');
  const last = useRef(0);
  useEffect(() => {
    if (!id) { setNote(''); return undefined; }
    if (!navigator.geolocation) { setNote('This browser cannot share location, so the customer will not see you on the map.'); return undefined; }
    setNote('Your live location is shared with the customer while you are on the way. Keep this tab open.');
    const wid = navigator.geolocation.watchPosition((p) => {
      const now = Date.now(); if (now - last.current < 8000) return; last.current = now;
      postLiveLocation(id, { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy || 0), speed: p.coords.speed ?? undefined, heading: p.coords.heading ?? undefined }).catch(() => {});
    }, (e) => setNote(e.code === 1 ? 'Location is blocked, so the customer cannot see you. Allow it in your browser settings.' : 'Could not read your position right now.'), { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    return () => navigator.geolocation.clearWatch(wid);
  }, [id]);
  return note ? <div className="trk-beacon" role="status">{note}</div> : null;
}

export function EmergencyOffers({ onAccepted }) {
  const [items, setItems] = useState([]); const [busy, setBusy] = useState(null); const [msg, setMsg] = useState('');
  const pull = () => getOpenEmergencies().then((d) => setItems(d.emergencies || [])).catch(() => {});
  useEffect(() => { pull(); const t = setInterval(() => { if (!document.hidden) pull(); }, 10000); return () => clearInterval(t); }, []);
  const accept = async (e) => {
    setBusy(e.id); setMsg('');
    try { await acceptEmergency(e.id); onAccepted?.(); } catch (er) { setMsg(er.message || 'Could not accept.'); } finally { setBusy(null); pull(); }
  };
  if (!items.length) return msg ? <div className="form-error">{msg}</div> : null;
  return (
    <div className="em-offers" role="alert">
      {items.map((e) => (
        <div key={e.id} className="em-offer">
          <span className="em-tag">EMERGENCY</span><span className="em-dist">{e.distance_km != null ? `${e.distance_km} km away` : ''}</span>
          <b>{e.service_icon || '🔧'} {e.service_name}</b><div className="em-addr">{e.address}</div>
          <button type="button" className="btn-primary" disabled={busy === e.id} onClick={() => accept(e)}>{busy === e.id ? 'Accepting…' : 'Accept. I’ll go now'}</button>
        </div>))}
      {msg && <div className="form-error">{msg}</div>}
    </div>
  );
}
