import React, { useState } from 'react';
import { motion } from 'framer-motion';
import Icon from './Icon';
import { Avatar, Stars, Button, Sheet, spring } from './kit';
import { useGeo, useToast } from '../state/app';
import { formatDistance } from '../lib/format';
import { haptic } from '../lib/native';

export function PlumberRow({ p, onOpen, compact }) {
  const near = p.distance_km != null;
  if (compact) {
    return (
      <motion.button whileTap={{ scale: .97 }} className="card" onClick={() => onOpen(p)} style={{ width: 168, padding: 14, textAlign: 'left', display: 'block' }}>
        <Avatar name={p.name} src={p.photo_url} size={56} online={!!p.available} />
        <div style={{ fontWeight: 800, marginTop: 10, letterSpacing: '-.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
        <div className="sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.profession}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 8, fontSize: 12.5, fontWeight: 700 }}>
          <Icon name="star" size={13} style={{ color: 'var(--accent)' }} />{Number(p.rating) ? Number(p.rating).toFixed(1) : 'New'}
          {near && <span style={{ color: 'var(--muted)', fontWeight: 600 }}>· {formatDistance(p.distance_km)}</span>}
        </div>
      </motion.button>
    );
  }
  return (
    <motion.button whileTap={{ scale: .98 }} className="card" onClick={() => onOpen(p)} style={{ width: '100%', padding: 14, display: 'flex', gap: 14, textAlign: 'left', alignItems: 'center', marginBottom: 12 }}>
      <Avatar name={p.name} src={p.photo_url} size={60} online={!!p.available} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <b style={{ fontSize: 16.5, letterSpacing: '-.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</b>
          {!!p.verified && <Icon name="shield" size={16} style={{ color: 'var(--pt)', flex: 'none' }} />}
        </div>
        <div className="sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.profession}{Number(p.experience_years) ? ` · ${p.experience_years} yrs` : ''}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 7, fontSize: 12.5, fontWeight: 700, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="star" size={13} style={{ color: 'var(--accent)' }} />{Number(p.rating) ? `${Number(p.rating).toFixed(1)} (${p.review_count})` : 'New'}</span>
          {near && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--pt)' }}><Icon name="pin" size={13} />{formatDistance(p.distance_km)}</span>}
          {!near && p.area_match && <span style={{ color: 'var(--pt)' }}>Serves your area</span>}
          <span className={`pill ${p.available ? 'green' : 'gray'}`} style={{ height: 20, fontSize: 10.5 }}>{p.available ? 'Available' : 'Busy'}</span>
        </div>
      </div>
      <Icon name="right" size={18} style={{ color: 'var(--muted)' }} />
    </motion.button>
  );
}

export function LocationSheet({ open, onClose }) {
  const geo = useGeo(); const toast = useToast();
  const [manual, setManual] = useState('');
  const [err, setErr] = useState('');
  const g = geo.geo;
  const run = async () => { setErr(''); try { await geo.detect(); haptic.success(); onClose(); } catch (e) { setErr(e.message); } };
  const save = () => { const v = manual.trim(); if (v.length < 2) return; geo.setManual(v); toast(`Showing plumbers in ${v}`); setManual(''); onClose(); };
  return (
    <Sheet open={open} onClose={onClose} title="Your location">
      <p className="sub" style={{ marginBottom: 14 }}>We use it only to find plumbers who can reach you.</p>
      {g && <div className="card" style={{ padding: 14, display: 'flex', gap: 12, alignItems: 'center', marginBottom: 14 }}>
        <span className="kv" style={{ padding: 0 }}><i className="ic"><Icon name="pin" size={19} /></i></span>
        <div style={{ flex: 1, minWidth: 0 }}><b>{g.label}</b><div className="sub">{g.lat != null ? (g.accuracy ? `Accuracy ±${g.accuracy} m` : 'Saved location') : 'Area search (no GPS)'}</div></div>
        <button className="link" onClick={() => { geo.clear(); }}>Clear</button>
      </div>}
      {err && <div className="err-msg"><Icon name="alert" size={18} /><span>{err}</span></div>}
      <Button block icon="locate" busy={geo.busy} onClick={run}>{g ? 'Update from GPS' : 'Use my current location'}</Button>
      {geo.busy && geo.live != null && <p className="sub" style={{ textAlign: 'center', marginTop: 8 }}>Improving accuracy… ±{geo.live} m</p>}
      <div className="sub" style={{ textAlign: 'center', margin: '16px 0 10px', fontWeight: 700 }}>or type an area</div>
      <div style={{ display: 'flex', gap: 10 }}>
        <label className="field" style={{ flex: 1, margin: 0 }}><input value={manual} onChange={(e) => setManual(e.target.value)} placeholder=" " /><span>City or neighbourhood</span></label>
        <Button variant="soft" onClick={save} disabled={manual.trim().length < 2}>Set</Button>
      </div>
    </Sheet>
  );
}
