import React, { useEffect, useState } from 'react';
import { createEmergency } from '../api/liveApi';
import { getServices } from '../api/serviceApi';
import { getBestPosition, reverseGeocode } from '../utils/location';

export default function EmergencyModal({ onClose, onCreated }) {
  const [services, setServices] = useState([]);
  const [svc, setSvc] = useState(null);
  const [address, setAddress] = useState('');
  const [desc, setDesc] = useState('');
  const [fix, setFix] = useState(null);
  const [locBusy, setLocBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);

  useEffect(() => { getServices().then((d) => setServices(d.services || [])).catch(() => {}); }, []);
  const locate = async () => {
    setLocBusy(true); setErr('');
    try {
      const f = await getBestPosition({ goodAccuracy: 80 });
      setFix({ lat: f.lat, lng: f.lng });
      const place = await reverseGeocode(f.lat, f.lng).catch(() => null);
      setAddress((a) => (a.trim().length >= 5 ? a : place?.label || `${f.lat.toFixed(5)}, ${f.lng.toFixed(5)}`));
    } catch (e) { setErr(e.message || 'Could not get your location.'); } finally { setLocBusy(false); }
  };
  useEffect(() => { locate(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = !!svc && address.trim().length >= 5 && !!fix;
  const send = async () => {
    setBusy(true); setErr('');
    try { const r = await createEmergency({ service_id: svc, address: address.trim(), description: desc.trim(), latitude: fix.lat, longitude: fix.lng }); setDone(r); onCreated?.(r); }
    catch (e) { setErr(e.message || 'Could not send the request.'); } finally { setBusy(false); }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card emergency-modal" role="dialog" aria-modal="true" aria-labelledby="em-title" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        {done ? (
          <div className="em-done">
            <h2 id="em-title">{done.notified ? 'Plumbers alerted' : 'Request received'}</h2>
            <p>{done.notified
              ? `We alerted ${done.notified} nearby plumber${done.notified > 1 ? 's' : ''}. The first to accept is assigned and you will see them on your booking.`
              : `No plumber is available within ${done.radius_km} km right now. Our team has been told and will assign someone.`}</p>
            <button type="button" className="btn-primary" onClick={onClose}>Follow this request</button>
          </div>
        ) : (
          <>
            <span className="eyebrow em-eyebrow">EMERGENCY</span>
            <h2 id="em-title">Get the nearest plumber now</h2>
            <p className="em-lead">We alert the closest available plumbers at once. For gas leaks or flooding near electricity, call your local emergency number first.</p>
            <div className="em-label" id="em-what">What is wrong?</div>
            <div className="em-chips" role="radiogroup" aria-labelledby="em-what">
              {services.map((s) => <button key={s.id} type="button" role="radio" aria-checked={svc === s.id} className={`em-chip${svc === s.id ? ' on' : ''}`} onClick={() => setSvc(s.id)}>{s.icon || ''} {s.name}</button>)}
            </div>
            <label className="em-label" htmlFor="em-address">Your address or landmark</label>
            <textarea id="em-address" className="em-input" rows={2} maxLength={255} value={address} onChange={(e) => setAddress(e.target.value)} />
            <button type="button" className="btn-secondary em-loc" onClick={locate} disabled={locBusy}>{locBusy ? 'Finding you…' : fix ? 'Location found. Refresh' : 'Use my current location'}</button>
            <label className="em-label" htmlFor="em-desc">Describe it (optional)</label>
            <textarea id="em-desc" className="em-input" rows={2} maxLength={500} value={desc} onChange={(e) => setDesc(e.target.value)} />
            {err && <div className="form-error" role="alert">{err}</div>}
            <button type="button" className="btn-primary em-send" disabled={!ready || busy} onClick={send}>{busy ? 'Sending…' : 'Alert nearby plumbers'}</button>
          </>
        )}
      </div>
    </div>
  );
}
