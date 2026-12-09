import React, { useMemo, useRef, useState } from 'react';
import { PendingReviewCard } from './Reviews';
import { motion } from 'framer-motion';
import Icon from '../ui/Icon';
import { Screen, Avatar, Button, Counter, Segmented, Field, CardSkeleton, Empty, Skeleton, StatusPill, stagger, rise, softSpring } from '../ui/kit';
import { Bubbles, EmptyArt, ProgressRing, Waves } from '../ui/art';
import { BellButton, BookingCard } from './Customer';
import { useAuth, useGeo, useToast } from '../state/app';
import { useNav } from '../state/nav';
import { useData, bump } from '../state/data';
import { api } from '../lib/api';
import { prepareImage } from '../lib/img';
import { haptic, getBestPosition, reverseGeocode } from '../lib/native';
import { greeting, fmtDate, fmtTime } from '../lib/format';

const profilePayload = (p, patch = {}) => ({
  profession: p.profession || 'Plumber', education: p.education || '', certifications: p.certifications || '',
  experience_years: Number(p.experience_years) || 0, work_mode: p.work_mode || 'solo', available: !!p.available,
  location_name: p.location_name || '', latitude: p.latitude ?? null, longitude: p.longitude ?? null,
  service_radius_km: Number(p.service_radius_km) || 15, can_travel: !!p.can_travel, bio: p.bio || '', ...patch,
});
const UPCOMING = ['confirmed', 'on_the_way', 'arrived', 'in_progress'];

import { EmergencyOffers } from './Live';
export function PlumberHome() {
  const { user } = useAuth(); const nav = useNav(); const toast = useToast();
  const prof = useData('myprofile', api.myProfile);
  const jobs = useData('bookings:plumber', api.plumberBookings, { interval: 25000 });
  const p = prof.data?.profile; const list = jobs.data?.bookings || [];
  const requests = list.filter((b) => b.status === 'assigned');
  const upcoming = list.filter((b) => UPCOMING.includes(b.status));
  const done = list.filter((b) => ['completed', 'reviewed'].includes(b.status)).length;
  const [busyId, setBusyId] = useState(null); const [toggling, setToggling] = useState(false);
  const refresh = () => Promise.all([prof.reload(), jobs.reload()]);

  const checklist = useMemo(() => p ? [
    ['Profile photo', !!p.photo_url], ['Short bio', !!(p.bio || '').trim()], ['Education or certificates', !!(p.education || p.certifications)],
    ['Map location saved', p.latitude != null && p.longitude != null], ['Experience added', Number(p.experience_years) > 0],
  ] : [], [p]);
  const pct = checklist.length ? checklist.filter((c) => c[1]).length / checklist.length : 0;

  const setAvailable = async (v) => {
    if (!p || toggling) return; setToggling(true); haptic.press();
    prof.setData({ profile: { ...p, available: v } });
    try { await api.updateMyProfile(profilePayload(p, { available: v })); toast(v ? 'You’re online. Customers can request you.' : 'You’re offline. No new requests.', v ? 'success' : 'info'); bump('search'); }
    catch (e) { prof.setData({ profile: p }); toast(e.message, 'error'); } finally { setToggling(false); }
  };
  const respond = async (b, status) => {
    setBusyId(b.id + status);
    try { await api.plumberUpdateBooking(b.id, status); haptic.success(); toast(status === 'confirmed' ? 'Job accepted' : 'Request declined', status === 'confirmed' ? 'success' : 'info'); bump('booking'); await jobs.reload(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusyId(null); }
  };
  const open = (b) => nav.push('BookingDetail', { id: b.id });
  const online = !!p?.available;

  return (
    <Screen tabbed onRefresh={refresh} right={<BellButton />}>
      <motion.div variants={stagger} initial="hidden" animate="show">
        <motion.div variants={rise}><PendingReviewCard /></motion.div>
        {online && <motion.div variants={rise}><EmergencyOffers /></motion.div>}
        <motion.div variants={rise} style={{ padding: '4px 18px 0' }}>
          <div className="sub" style={{ fontWeight: 700 }}>{greeting()}</div>
          <h1 style={{ fontSize: 31, fontWeight: 800, letterSpacing: '-.045em', lineHeight: 1.05, marginTop: 2 }}>{`${(user.name || '').split(' ')[0]}’s workday`}</h1>
        </motion.div>

        <motion.div variants={rise} style={{ padding: '16px 18px 0' }}>
          <motion.div animate={{ background: online ? 'linear-gradient(135deg,#0a3f37,#0f6659 60%,#13897a)' : 'linear-gradient(135deg,#2b3a38,#3b4b49)' }} transition={{ duration: .5 }} style={{ position: 'relative', overflow: 'hidden', borderRadius: 26, padding: '20px 20px 66px', color: '#fff', boxShadow: '0 18px 40px rgba(15,102,89,.28)' }}>
            {online && <Bubbles count={5} />}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 12.5, letterSpacing: '.06em', textTransform: 'uppercase', opacity: .9 }}>{online && <span className="live-dot" />}{online ? 'You’re online' : 'You’re offline'}</div>
                <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-.035em', marginTop: 6 }}>{online ? 'Taking new requests' : 'Go online to get jobs'}</div>
              </div>
              <button onClick={() => setAvailable(!online)} disabled={!p} aria-label="Toggle availability" style={{ width: 74, height: 42, borderRadius: 21, background: online ? '#3ccf8e' : 'rgba(255,255,255,.25)', padding: 4, display: 'flex', justifyContent: online ? 'flex-end' : 'flex-start', transition: 'background .3s' }}>
                <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 32 }} style={{ width: 34, height: 34, borderRadius: 17, background: '#fff', boxShadow: '0 4px 10px rgba(0,0,0,.25)', display: 'grid', placeItems: 'center', color: online ? '#0f6659' : '#6b7b79' }}><Icon name={online ? 'check' : 'close'} size={16} stroke={3} /></motion.span>
              </button>
            </div>
            <Waves color="rgba(255,255,255,.9)" />
          </motion.div>
        </motion.div>

        {p && !p.verified && <motion.div variants={rise} style={{ padding: '14px 18px 0' }}>
          <button className="card press" onClick={() => nav.push('EditProfile')} style={{ width: '100%', padding: 16, display: 'flex', gap: 14, alignItems: 'center', textAlign: 'left' }}>
            <ProgressRing value={pct}>{Math.round(pct * 100)}%</ProgressRing>
            <div style={{ flex: 1, minWidth: 0 }}><b style={{ letterSpacing: '-.02em' }}>Get verified faster</b><div className="sub" style={{ fontSize: 13 }}>{pct === 1 ? 'Profile complete. Waiting for platform review.' : `Next: ${(checklist.find((c) => !c[1]) || [''])[0]}`}</div></div>
            <Icon name="right" size={18} style={{ color: 'var(--muted)' }} />
          </button>
          {!p.verified && <p className="sub" style={{ fontSize: 12.5, margin: '8px 4px 0' }}>You’re visible to customers now. Verified plumbers get a badge and rank higher.</p>}
        </motion.div>}

        <motion.div variants={rise} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: '14px 18px 0' }}>
          {[['Requests', requests.length, 'bell', 'var(--accent)'], ['Upcoming', upcoming.length, 'clock', 'var(--blue)'], ['Completed', done, 'check', 'var(--green)'], ['Rating', Number(p?.rating) || 0, 'star', 'var(--accent)']].map(([l, v, ic, c], i) => (
            <div key={l} className="card" style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ width: 40, height: 40, borderRadius: 14, display: 'grid', placeItems: 'center', background: `color-mix(in srgb,${c} 15%,transparent)`, color: c }}><Icon name={ic} size={19} /></span>
              <div><div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-.04em', lineHeight: 1 }}>{l === 'Rating' && !v ? '—' : <Counter value={v} decimals={l === 'Rating' ? 1 : 0} />}</div><div className="sub" style={{ fontSize: 12, fontWeight: 700 }}>{l}</div></div>
            </div>))}
        </motion.div>

        <motion.div variants={rise} className="section"><h2>New requests</h2>{requests.length > 0 && <span className="pill amber">{`${requests.length} waiting`}</span>}</motion.div>
        <div style={{ padding: '0 18px' }}>
          {jobs.loading ? <CardSkeleton /> : requests.length ? requests.map((b) => (
            <motion.div key={b.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card" style={{ padding: 14, marginBottom: 12 }}>
              <button onClick={() => open(b)} style={{ display: 'flex', gap: 12, textAlign: 'left', width: '100%', alignItems: 'center' }}>
                <Avatar name={b.customer_name} src={b.customer_photo} size={46} />
                <div style={{ flex: 1, minWidth: 0 }}><b style={{ letterSpacing: '-.02em', fontSize: 16 }}>{b.service_icon || '🔧'} {b.service_name}</b><div className="sub">{b.customer_name} · {fmtDate(b.booking_date)} {fmtTime(b.booking_time)}</div><div className="sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{b.address}</div></div>
              </button>
              <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                <Button variant="danger" size="sm" busy={busyId === b.id + 'rejected'} onClick={() => respond(b, 'rejected')}>Decline</Button>
                <Button block size="sm" icon="check" busy={busyId === b.id + 'confirmed'} onClick={() => respond(b, 'confirmed')}>Accept</Button>
              </div>
            </motion.div>)) : <div className="card sub" style={{ padding: 18, textAlign: 'center' }}>{online ? 'No new requests right now. We’ll notify you.' : 'Go online to start receiving requests.'}</div>}
        </div>

        {upcoming.length > 0 && <>
          <motion.div variants={rise} className="section"><h2>In progress & upcoming</h2></motion.div>
          <div style={{ padding: '0 18px' }}>{upcoming.slice(0, 4).map((b) => <BookingCard key={b.id} b={b} role="plumber" onOpen={() => open(b)} />)}</div>
        </>}
      </motion.div>
    </Screen>
  );
}

export function PlumberJobs() {
  const nav = useNav(); const [seg, setSeg] = useState('requests');
  const { data, loading, reload } = useData('bookings:plumber', api.plumberBookings, { interval: 25000 });
  const all = data?.bookings || [];
  const groups = { requests: all.filter((b) => b.status === 'assigned'), active: all.filter((b) => UPCOMING.includes(b.status)), history: all.filter((b) => !['assigned', ...UPCOMING].includes(b.status)) };
  const list = groups[seg];
  return (
    <Screen tabbed large="My jobs" title="My jobs" onRefresh={reload} right={<BellButton />}>
      <div style={{ padding: '0 18px 14px' }}><Segmented value={seg} onChange={setSeg} options={[{ value: 'requests', label: `Requests${groups.requests.length ? ` (${groups.requests.length})` : ''}` }, { value: 'active', label: 'Active' }, { value: 'history', label: 'History' }]} /></div>
      <div style={{ padding: '0 18px' }}>
        {loading ? [0, 1, 2].map((i) => <CardSkeleton key={i} />) : list.length ? <motion.div variants={stagger} initial="hidden" animate="show" key={seg}>{list.map((b) => <motion.div key={b.id} variants={rise}><BookingCard b={b} role="plumber" onOpen={() => nav.push('BookingDetail', { id: b.id })} /></motion.div>)}</motion.div>
          : <Empty art={<EmptyArt icon="briefcase" />} title={seg === 'requests' ? 'No pending requests' : seg === 'active' ? 'No active jobs' : 'No history yet'} text="Jobs you accept will show up here." />}
      </div>
    </Screen>
  );
}

export function EditProfile({ pop }) {
  const toast = useToast(); const geo = useGeo();
  const { data, loading, reload } = useData('myprofile', api.myProfile);
  const p = data?.profile;
  const [f, setF] = useState(null); const [busy, setBusy] = useState(false); const [locBusy, setLocBusy] = useState(false); const [photoBusy, setPhotoBusy] = useState(false); const [live, setLive] = useState(null);
  const fileRef = useRef(null);
  React.useEffect(() => { if (p && !f) setF({ ...p, experience_years: String(p.experience_years ?? 0) }); }, [p, f]);
  if (loading || !f) return <Screen onBack={pop} large="Edit profile"><div style={{ padding: 18 }}><CardSkeleton /><CardSkeleton /></div></Screen>;
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const detect = async () => {
    setLocBusy(true); setLive(null);
    try { const fix = await getBestPosition({ goodAccuracy: 60, onProgress: (g) => setLive(g.accuracy) }); const place = await reverseGeocode(fix.lat, fix.lng); setF((x) => ({ ...x, latitude: fix.lat.toFixed(7), longitude: fix.lng.toFixed(7), location_name: place?.label || x.location_name })); haptic.success(); toast(`Coordinates captured (±${fix.accuracy} m). Save to apply.`, 'success'); }
    catch (e) { toast(e.message, 'error'); } finally { setLocBusy(false); }
  };
  const photo = async (file) => { if (!file) return; setPhotoBusy(true); try { const r = await api.uploadMyPhoto(await prepareImage(file)); setF((x) => ({ ...x, photo_url: r.photo_url || r.profile?.photo_url || x.photo_url })); await reload(); haptic.success(); toast('Photo updated', 'success'); } catch (e) { toast(e.message, 'error'); } finally { setPhotoBusy(false); } };
  const save = async () => {
    if (!f.profession?.trim() || !f.location_name?.trim()) return toast('Profession and service area are required.', 'error');
    setBusy(true);
    try { await api.updateMyProfile(profilePayload(f, { experience_years: Number(f.experience_years) || 0 })); bump('myprofile'); bump('search'); haptic.success(); toast('Profile saved', 'success'); pop(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const hasCoords = f.latitude != null && f.latitude !== '' && f.longitude != null && f.longitude !== '';
  return (
    <Screen onBack={pop} large="Edit profile" title="Edit profile" bottom={<div className="bottom-bar"><Button block busy={busy} onClick={save}>Save changes</Button></div>}>
      <div style={{ padding: '0 18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 18 }}>
          <Avatar name={f.name} src={f.photo_url} size={84} />
          <div><input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { photo(e.target.files?.[0]); e.target.value = ''; }} /><Button variant="soft" size="sm" icon="camera" busy={photoBusy} onClick={() => fileRef.current.click()}>Change photo</Button><div className="sub" style={{ fontSize: 12, marginTop: 6 }}>Any photo works; we resize it.</div></div>
        </div>
        <Field label="Profession" value={f.profession || ''} onChange={set('profession')} />
        <Field label="Years of experience" type="number" inputMode="numeric" value={f.experience_years} onChange={set('experience_years')} />
        <Field label="Education" value={f.education || ''} onChange={set('education')} />
        <Field label="Certifications" value={f.certifications || ''} onChange={set('certifications')} />
        <Field label="Bio" multiline value={f.bio || ''} onChange={set('bio')} maxLength={3000} />
        <div className="section" style={{ padding: '10px 2px' }}><h2>Service area</h2></div>
        <Field label="Area / city" value={f.location_name || ''} onChange={set('location_name')} />
        <Button variant="soft" block size="sm" icon="locate" busy={locBusy} onClick={detect}>Detect my service location</Button>
        <p className="sub" style={{ fontSize: 12.5, margin: '8px 2px 14px', textAlign: 'center' }}>{locBusy && live != null ? `Improving accuracy… ±${live} m` : hasCoords ? '✓ Map coordinates saved: customers near you can find you by distance.' : 'No map coordinates yet: you only appear in area-name searches.'}</p>
        <div className="sub" style={{ fontWeight: 800, margin: '4px 2px 8px' }}>Service radius</div>
        <Segmented value={Number(f.service_radius_km) || 15} onChange={set('service_radius_km')} options={[10, 15, 25, 50].map((n) => ({ value: n, label: `${n} km` }))} />
        <div className="card" style={{ margin: '16px 0' }}>
          {[['can_travel', 'I can travel to nearby areas'], ['available', 'I’m currently available']].map(([k, l]) => (
            <button key={k} className="kv" onClick={() => { haptic.select(); set(k)(!f[k]); }} style={{ width: '100%', alignItems: 'center', textAlign: 'left' }}>
              <div style={{ flex: 1 }}><span>{l}</span></div>
              <span style={{ width: 50, height: 30, borderRadius: 15, background: f[k] ? 'var(--primary2)' : 'var(--surface2)', padding: 3, display: 'flex', justifyContent: f[k] ? 'flex-end' : 'flex-start', transition: 'background .25s' }}><motion.i layout transition={{ type: 'spring', stiffness: 500, damping: 32 }} style={{ width: 24, height: 24, borderRadius: 12, background: '#fff', boxShadow: '0 2px 6px rgba(0,0,0,.25)' }} /></span>
            </button>))}
        </div>
        <div className="sub" style={{ fontWeight: 800, margin: '4px 2px 8px' }}>Work mode</div>
        <Segmented value={f.work_mode || 'solo'} onChange={set('work_mode')} options={[{ value: 'solo', label: 'Solo' }, { value: 'team', label: 'Team' }]} />
      </div>
    </Screen>
  );
}
