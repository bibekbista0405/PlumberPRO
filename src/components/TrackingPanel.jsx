import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getTracking } from '../api/liveApi';

function Route({ plumber, dest }) {
  const g = useMemo(() => {
    const k = Math.cos((dest.lat * Math.PI) / 180);
    const dx = (plumber.lng - dest.lng) * 111320 * k; const dy = (plumber.lat - dest.lat) * 110540;
    const s = Math.min(120 / (Math.abs(dx) || 1e-9), 44 / (Math.abs(dy) || 1e-9));
    const f = Number.isFinite(s) ? Math.min(s, 1e6) : 0;
    return { x: 140 + dx * f, y: 60 - dy * f };
  }, [plumber.lat, plumber.lng, dest.lat, dest.lng]);
  return (
    <svg className="trk-svg" viewBox="0 0 280 120" role="img" aria-label="Plumber position relative to your address">
      <line x1={g.x} y1={g.y} x2="140" y2="60" className="trk-line" />
      <circle cx="140" cy="60" r="9" className="trk-dest" /><circle cx="140" cy="60" r="3.2" fill="#fff" />
      <circle cx={g.x} cy={g.y} r="11" className="trk-plumber" style={{ transition: 'cx 1.2s ease, cy 1.2s ease' }} /><circle cx={g.x} cy={g.y} r="4" fill="#fff" style={{ transition: 'cx 1.2s ease, cy 1.2s ease' }} />
    </svg>
  );
}

export default function TrackingPanel({ bookingId, status }) {
  const live = ['on_the_way', 'arrived'].includes(status);
  const [t, setT] = useState(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true; if (!live) return undefined;
    const pull = () => getTracking(bookingId).then((d) => { if (alive.current) setT(d); }).catch(() => {});
    pull(); const id = setInterval(() => { if (!document.hidden) pull(); }, 8000);
    return () => { alive.current = false; clearInterval(id); };
  }, [bookingId, live]);
  if (!live) return null;
  const p = t?.plumber; const d = t?.destination;
  return (
    <section className="trk-panel" aria-label="Live plumber tracking" aria-live="polite">
      <div className="trk-head">
        <b>{status === 'arrived' ? 'Your plumber has arrived' : 'Your plumber is on the way'}</b>
        {status === 'on_the_way' && t?.eta_min != null && <span className="trk-eta">~{t.eta_min} min</span>}
      </div>
      {p && d ? <Route plumber={p} dest={d} /> : <p className="trk-note">{t?.reason || 'Waiting for your plumber’s location…'}</p>}
      {p && <p className="trk-note">
        {t.distance_km != null && <>About <b>{t.distance_km} km</b> away. </>}
        {t.eta_is_estimate && status === 'on_the_way' && 'The ETA is an estimate and changes with traffic. '}
        {p.stale && <span className="trk-stale">Last update {p.age_s}s ago. The plumber may have lost signal.</span>}
      </p>}
      {p && <a className="btn-secondary trk-maps" href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`} target="_blank" rel="noreferrer">See plumber in Maps</a>}
    </section>
  );
}
