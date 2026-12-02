import React, { useEffect, useMemo, useState } from 'react';
import { PendingReviewCard } from './Reviews';
import { motion } from 'framer-motion';
import Icon from '../ui/Icon';
import { Screen, Avatar, Counter, CardSkeleton, Skeleton, ServiceArt, Segmented, Empty, Button, StatusPill, stagger, rise, softSpring } from '../ui/kit';
import { Waves, EmptyArt } from '../ui/art';
import { PlumberRow, LocationSheet } from '../ui/shared';
import { useAuth, useGeo } from '../state/app';
import { SignInPill } from '../ui/guest';
import { useNav } from '../state/nav';
import { useData } from '../state/data';
import { api } from '../lib/api';
import { greeting, fmtDate, fmtTime, isActive, STATUS } from '../lib/format';

export const BellButton = () => {
  const nav = useNav(); const { user } = useAuth();
  const { data } = useData('notifs', api.notifications, { interval: 60000, enabled: !!user });
  if (!user) return <SignInPill />;
  const n = data?.unread || 0;
  return <button className="icon-btn" aria-label="Notifications" onClick={() => nav.push('Notifications')}><Icon name="bell" size={23} />{n > 0 && <span className="badge">{n > 9 ? '9+' : n}</span>}</button>;
};

export const LocationChip = ({ onClick }) => {
  const { geo } = useGeo();
  return (
    <button onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px 8px 10px', borderRadius: 20, background: 'var(--surface)', boxShadow: 'var(--shadow-s)', maxWidth: 220, marginLeft: 6 }}>
      <Icon name="pin" size={17} style={{ color: 'var(--pt)', flex: 'none' }} />
      <b style={{ fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{geo ? geo.label : 'Set location'}</b>
      <Icon name="down" size={15} style={{ color: 'var(--muted)', flex: 'none' }} />
    </button>
  );
};

function nearbyKey(geo, radius, q = '', service = '') {
  return `search:${q}|${service}|${geo?.lat ?? ''}|${geo?.lng ?? ''}|${geo?.manual ? geo.label : ''}|${radius}`;
}
export function nearbyParams(geo, radius, q = '', service = '') {
  const p = { q: q || (geo?.manual ? geo.label : ''), service };
  if (geo?.lat != null && geo?.lng != null) { p.lat = geo.lat; p.lng = geo.lng; p.radius = radius; if (geo.areas?.length) p.area = geo.areas.slice(0, 5).join(','); }
  return p;
}

// Explains an empty or widened search honestly and always leaves the customer a way forward.
function SearchNotice({ meta, hasGps, radius, count }) {
  const nav = useNav();
  if (meta?.widened && count) return (
    <div className="card" style={{ padding: 14, marginBottom: 14, display: 'flex', gap: 10, alignItems: 'center', background: 'var(--accent-soft)' }}>
      <Icon name="info" size={20} style={{ color: 'var(--accent)', flex: 'none' }} />
      <span style={{ fontSize: 13.5, lineHeight: 1.35 }}><b>Nobody within {radius} km.</b> Showing the nearest plumbers instead. You can also book “any available plumber” and we’ll match you.</span>
    </div>);
  return null;
}
function NoPlumbers({ meta, hasGps, onReload }) {
  const nav = useNav();
  const none = meta?.platform && meta.platform.available === 0;
  return (
    <Empty art={<EmptyArt icon="search" />} title={none ? 'No plumbers have joined yet' : 'No plumbers match this search'}
      text={none ? 'You can still send a request. Our team will assign a plumber and notify you.' : hasGps ? 'Try a wider distance, another trade, or let us match you with an available plumber.' : 'Try another search, enable location, or let us match you with an available plumber.'}
      action={<div style={{ display: 'grid', gap: 10, width: 260 }}><Button onClick={() => nav.push('BookingFlow', {})}>Book without choosing</Button>{onReload && <button className="link" onClick={onReload}>Search again</button>}</div>} />
  );
}

export function Home() {
  const { user, settings } = useAuth();
  const nav = useNav(); const { geo } = useGeo();
  const [locOpen, setLocOpen] = useState(false);
  const services = useData('services', api.services);
  const bookings = useData('bookings:my', api.myBookings, { interval: 30000, enabled: !!user });
  const stats = useData('stats', api.stats);
  const near = useData(nearbyKey(geo, 25), () => api.searchPlumbers(nearbyParams(geo, 25)));
  const active = useMemo(() => (bookings.data?.bookings || []).filter((b) => isActive(b.status)), [bookings.data]);
  const refresh = () => Promise.all([services.reload(), bookings.reload(), stats.reload(), near.reload()]);
  const first = (user?.name || '').split(' ')[0];
  const list = near.data?.plumbers || [];
  const open = (p) => nav.push('PlumberDetail', { id: p.id });

  return (
    <>
      <Screen tabbed onRefresh={refresh} headerLeft={<LocationChip onClick={() => setLocOpen(true)} />} right={<BellButton />}>
        <motion.div variants={stagger} initial="hidden" animate="show">
          <motion.div variants={rise}><PendingReviewCard /></motion.div>
          <motion.div variants={rise} style={{ padding: '10px 18px 4px' }}>
            <div className="sub" style={{ fontWeight: 700 }}>{greeting()}{first ? `, ${first}` : ''}</div>
            <h1 style={{ fontSize: 31, fontWeight: 800, letterSpacing: '-.045em', lineHeight: 1.05, marginTop: 4 }}>What needs fixing today?</h1>
          </motion.div>

          <motion.div variants={rise} style={{ padding: '14px 18px 0' }}>
            <button onClick={() => nav.setTab('explore')} className="card press" style={{ width: '100%', height: 56, display: 'flex', alignItems: 'center', gap: 12, padding: '0 18px', color: 'var(--muted)', fontWeight: 600 }}>
              <Icon name="search" size={21} /> Search plumbers, trades or areas
            </button>
          </motion.div>

          {active[0] && <motion.div variants={rise} style={{ padding: '16px 18px 0' }}>
            <ActiveCard b={active[0]} more={active.length - 1} onOpen={() => nav.push('BookingDetail', { id: active[0].id })} />
          </motion.div>}

          <motion.div variants={rise} style={{ padding: '16px 18px 0' }}>
            <button className="press" onClick={() => nav.push('BookingFlow', { asap: true })} style={{ position: 'relative', overflow: 'hidden', width: '100%', textAlign: 'left', borderRadius: 24, padding: '20px 20px 66px', background: 'linear-gradient(135deg,#0a3f37,#0f6659 60%,#13897a)', color: '#fff', boxShadow: '0 18px 40px rgba(15,102,89,.35)' }}>
              <span className="pill" style={{ '--c': '#f2b07c', background: 'rgba(255,255,255,.14)' }}>Emergency?</span>
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-.035em', margin: '10px 0 4px' }}>Burst pipe or bad leak</div>
              <div style={{ opacity: .85, fontSize: 14, maxWidth: 230 }}>Request a plumber right now. The first available one confirms.</div>
              <span style={{ position: 'absolute', right: 18, top: 18, width: 46, height: 46, borderRadius: 16, background: '#fff', color: '#0f6659', display: 'grid', placeItems: 'center' }}><Icon name="right" size={22} stroke={2.6} /></span>
              <Waves color="rgba(255,255,255,.9)" />
            </button>
          </motion.div>

          <motion.div variants={rise} className="section"><h2>Services</h2></motion.div>
          <motion.div variants={rise} style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, padding: '0 18px' }}>
            {services.loading ? [0, 1, 2, 3].map((i) => <Skeleton key={i} w="100%" h={130} r={22} />) : (services.data?.services || []).map((s) => (
              <motion.button whileTap={{ scale: .95 }} key={s.id} className="card" onClick={() => nav.push('BookingFlow', { serviceId: s.id })} style={{ width: '100%', padding: '8px 8px 12px', textAlign: 'left' }}>
                <ServiceArt s={s} h={84} />
                <b style={{ display: 'block', marginTop: 8, fontSize: 15, lineHeight: 1.25, minHeight: 36, padding: '0 4px' }}>{s.name}</b>
                {settings.show_service_prices && !s.is_negotiable && Number(s.price) > 0 && <span className="sub" style={{ fontSize: 12 }}>from {Number(s.price).toLocaleString()}</span>}
              </motion.button>))}
          </motion.div>

          <motion.div variants={rise} className="section"><h2>{geo?.lat != null && !near.data?.meta?.widened ? 'Plumbers near you' : geo?.lat != null ? 'Nearest plumbers' : 'Top plumbers'}</h2><button className="link" onClick={() => nav.setTab('explore')}>See all</button></motion.div>
          <motion.div variants={rise} className="hscroll">
            {near.loading ? [0, 1, 2].map((i) => <Skeleton key={i} w={168} h={150} r={22} />) : list.length ? list.slice(0, 8).map((p) => <PlumberRow key={p.id} p={p} compact onOpen={open} />) :
              <div className="card" style={{ padding: 18, width: 'calc(100vw - 36px)' }}><span className="sub">{geo ? 'No plumbers listed here yet.' : 'Set your location to see plumbers close to you.'}</span><div style={{ marginTop: 10 }}><Button size="sm" onClick={() => nav.push('BookingFlow', {})}>Book without choosing</Button></div></div>}
          </motion.div>

          {stats.data && <motion.div variants={rise} style={{ padding: '22px 18px 0' }}>
            <div className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', padding: '16px 6px', textAlign: 'center' }}>
              {[['Verified pros', stats.data.verifiedPlumbers, 0, ''], ['Jobs done', stats.data.completedBookings, 0, ''], ['Avg rating', stats.data.averageRating ?? 0, 1, '']].map(([l, v, d], i) => (
                <div key={l} style={{ borderLeft: i ? '1px solid var(--line)' : 0 }}><div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-.04em', color: 'var(--pt)' }}><Counter value={v} decimals={d} /></div><div className="sub" style={{ fontSize: 12, fontWeight: 700 }}>{l}</div></div>))}
            </div>
          </motion.div>}
        </motion.div>
      </Screen>
      <LocationSheet open={locOpen} onClose={() => setLocOpen(false)} />
    </>
  );
}

function ActiveCard({ b, more, onOpen }) {
  const s = STATUS[b.status] || {};
  const pct = Math.max(.08, Math.min(1, (s.step ?? 0) / 4));
  return (
    <button className="card press" onClick={onOpen} style={{ width: '100%', textAlign: 'left', padding: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className="live-dot" /><b style={{ fontSize: 12.5, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--pt)' }}>Active job{more > 0 ? ` · +${more} more` : ''}</b><span style={{ flex: 1 }} /><StatusPill status={b.status} /></div>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', margin: '12px 0' }}>
        {b.plumber_name ? <Avatar name={b.plumber_name} src={b.plumber_photo} size={46} /> : <span style={{ fontSize: 30 }}>{b.service_icon || '🔧'}</span>}
        <div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 16.5, letterSpacing: '-.02em' }}>{b.service_name}</b><div className="sub">{fmtDate(b.booking_date)} · {fmtTime(b.booking_time)}{b.plumber_name ? ` · ${b.plumber_name}` : ''}</div></div>
        <Icon name="right" size={18} style={{ color: 'var(--muted)' }} />
      </div>
      <div className="flow"><motion.i initial={{ scaleX: 0 }} animate={{ scaleX: pct }} transition={{ duration: 1, ease: [.22, 1, .36, 1] }} /></div>
    </button>
  );
}

const TRADES = ['All', 'Plumber', 'Pipe fitter', 'Drain', 'Water heater', 'Bathroom', 'Leak'];
export function Explore() {
  const nav = useNav(); const { geo } = useGeo();
  const [q, setQ] = useState(''); const [dq, setDq] = useState('');
  const [trade, setTrade] = useState('All'); const [radius, setRadius] = useState(25);
  const [locOpen, setLocOpen] = useState(false);
  useEffect(() => { const t = setTimeout(() => setDq(q.trim()), 350); return () => clearTimeout(t); }, [q]);
  const service = trade === 'All' ? '' : trade;
  const res = useData(nearbyKey(geo, radius, dq, service), () => api.searchPlumbers(nearbyParams(geo, radius, dq, service)));
  const list = res.data?.plumbers || [];
  const hasGps = geo?.lat != null;
  return (
    <>
      <Screen tabbed large="Find a plumber" onRefresh={res.reload} title="Find a plumber" right={<BellButton />}>
        <div style={{ padding: '0 18px' }}>
          <label className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, height: 54, padding: '0 16px' }}>
            <Icon name="search" size={20} style={{ color: 'var(--muted)' }} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, trade or area" style={{ flex: 1, border: 0, outline: 0, background: 'none', fontSize: 16, minWidth: 0 }} />
            {q && <button onClick={() => setQ('')} aria-label="Clear"><Icon name="close" size={18} style={{ color: 'var(--muted)' }} /></button>}
          </label>
          <button onClick={() => setLocOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', margin: '12px 0 4px', padding: '12px 14px', borderRadius: 18, background: hasGps ? 'color-mix(in srgb,var(--primary) 11%,transparent)' : 'var(--accent-soft)', textAlign: 'left' }}>
            <Icon name={hasGps ? 'pin' : 'locate'} size={20} style={{ color: hasGps ? 'var(--pt)' : 'var(--accent)' }} />
            <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', fontSize: 14 }}>{geo ? geo.label : 'Turn on location'}</b><span className="sub" style={{ fontSize: 12.5 }}>{hasGps ? `Sorted by distance · ±${geo.accuracy || '?'} m` : geo ? 'Area search' : 'See who is closest to you'}</span></span>
            <span className="link">{geo ? 'Change' : 'Enable'}</span>
          </button>
        </div>
        <div className="hscroll" style={{ paddingTop: 8 }}>{TRADES.map((t) => <button key={t} className={`chip ${trade === t ? 'on' : ''}`} onClick={() => setTrade(t)}>{t}</button>)}</div>
        {hasGps && <div style={{ padding: '8px 18px 0' }}><Segmented value={radius} onChange={setRadius} options={[5, 10, 25, 50].map((n) => ({ value: n, label: `${n} km` }))} /></div>}
        <div style={{ padding: '16px 18px 0' }}>
          {res.loading ? [0, 1, 2, 3].map((i) => <CardSkeleton key={i} />) : res.error && !list.length ? <Empty art={<EmptyArt icon="alert" />} title="Couldn’t load plumbers" text={res.error.message} action={<button className="btn sm" onClick={res.reload}>Try again</button>} /> :
            list.length ? <motion.div variants={stagger} initial="hidden" animate="show" key={nearbyKey(geo, radius, dq, service)}>
              <SearchNotice meta={res.data?.meta} hasGps={hasGps} radius={radius} count={list.length} />
              <div className="sub" style={{ fontWeight: 700, marginBottom: 10 }}>{list.length} {list.length === 1 ? 'plumber' : 'plumbers'}{hasGps && !res.data?.meta?.widened ? ` within ${radius} km` : hasGps ? ' nearest to you' : ''}</div>
              {list.map((p) => <motion.div key={p.id} variants={rise}><PlumberRow p={p} onOpen={() => nav.push('PlumberDetail', { id: p.id })} /></motion.div>)}
            </motion.div> : <NoPlumbers meta={res.data?.meta} hasGps={hasGps} onReload={res.reload} />}
        </div>
      </Screen>
      <LocationSheet open={locOpen} onClose={() => setLocOpen(false)} />
    </>
  );
}

export function Bookings() {
  const nav = useNav();
  const [seg, setSeg] = useState('active');
  const { data, loading, reload } = useData('bookings:my', api.myBookings, { interval: 30000 });
  const all = data?.bookings || [];
  const list = all.filter((b) => (seg === 'active' ? isActive(b.status) : !isActive(b.status)));
  return (
    <Screen tabbed large="My bookings" title="My bookings" onRefresh={reload} right={<button className="icon-btn solid" onClick={() => nav.push('BookingFlow', {})} aria-label="New booking"><Icon name="plus" size={22} /></button>}>
      <div style={{ padding: '0 18px 14px' }}><Segmented value={seg} onChange={setSeg} options={[{ value: 'active', label: `Active${all.filter((b) => isActive(b.status)).length ? ` (${all.filter((b) => isActive(b.status)).length})` : ''}` }, { value: 'past', label: 'History' }]} /></div>
      <div style={{ padding: '0 18px' }}>
        {loading ? [0, 1, 2].map((i) => <CardSkeleton key={i} />) : list.length ? <motion.div variants={stagger} initial="hidden" animate="show" key={seg}>
          {list.map((b) => <motion.div key={b.id} variants={rise}><BookingCard b={b} onOpen={() => nav.push('BookingDetail', { id: b.id })} /></motion.div>)}
        </motion.div> : <Empty art={<EmptyArt icon="calendar" />} title={seg === 'active' ? 'No active bookings' : 'Nothing here yet'} text={seg === 'active' ? 'Book a plumber and you’ll follow the job here, step by step.' : 'Finished and cancelled jobs show up here.'}
          action={seg === 'active' ? <button className="btn sm" onClick={() => nav.push('BookingFlow', {})}>Book a plumber</button> : null} />}
      </div>
    </Screen>
  );
}

export function BookingCard({ b, onOpen, role = 'customer' }) {
  return (
    <motion.button whileTap={{ scale: .98 }} className="card" onClick={onOpen} style={{ width: '100%', textAlign: 'left', padding: 14, display: 'flex', gap: 13, alignItems: 'center', marginBottom: 12 }}>
      <span style={{ position: 'relative', width: 52, height: 52, borderRadius: 18, background: 'color-mix(in srgb,var(--primary) 11%,transparent)', display: 'grid', placeItems: 'center', fontSize: 27, flex: 'none' }}>{b.service_icon || '🔧'}{(role === 'plumber' ? b.customer_name : b.plumber_name) && <Avatar name={role === 'plumber' ? b.customer_name : b.plumber_name} src={role === 'plumber' ? b.customer_photo : b.plumber_photo} size={26} style={{ position: 'absolute', right: -6, bottom: -6, border: '2px solid var(--surface)' }} />}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ letterSpacing: '-.02em', fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{b.service_name}</b><StatusPill status={b.status} /></div>
        <div className="sub" style={{ marginTop: 3 }}>{fmtDate(b.booking_date)} · {fmtTime(b.booking_time)}</div>
        <div className="sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{role === 'plumber' ? b.customer_name : (b.plumber_name ? `with ${b.plumber_name}` : 'Finding a plumber…')}</div>
      </div>
    </motion.button>
  );
}
