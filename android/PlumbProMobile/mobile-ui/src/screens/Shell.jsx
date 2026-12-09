import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useDragControls, useMotionValue, animate } from 'framer-motion';
import Icon from '../ui/Icon';
import { Button, Screen } from '../ui/kit';
import { EmptyArt } from '../ui/art';
import { useAuth } from '../state/app';
import { useNav, useBackHandler } from '../state/nav';
import { Boundary } from '../ui/guard';
import { useData, bump } from '../state/data';
import { useToast } from '../state/app';
import { api } from '../lib/api';
import { Home, Explore, Bookings } from './Customer';
import { Inbox, Chat, Notifications, BookingDetail, ProfileTab } from './Common';
// Heavier screens load on demand so the app starts faster on older phones.
const lazyNamed = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));
const PlumberDetail = lazyNamed(() => import('./Detail'), 'PlumberDetail');
const BookingFlow = lazyNamed(() => import('./Detail'), 'BookingFlow');
const EmergencyFlow = lazyNamed(() => import('./Live'), 'EmergencyFlow');
const ShareBeacon = lazyNamed(() => import('./Live'), 'ShareBeacon');
const PlumberHome = lazyNamed(() => import('./PlumberApp'), 'PlumberHome');
const PlumberJobs = lazyNamed(() => import('./PlumberApp'), 'PlumberJobs');
const EditProfile = lazyNamed(() => import('./PlumberApp'), 'EditProfile');
const Wait = () => <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><span className="spin" style={{ borderColor: 'var(--line)', borderTopColor: 'var(--primary)' }} /></div>;
import Auth from './Auth';
import { ReviewFlow } from './Reviews';
import { startUpdates, onUpdateStatus, getUpdateStatus, applyNow } from '../lib/updates';
import { alertUser, installAudioUnlock, localPermission, wireLocalTaps, playChime } from '../lib/alerts';
import { pushStatus } from '../lib/push';
import { GateProvider, LockedPanel, GuestProfile } from '../ui/guest';

const TABS = {
  customer: [['home', 'Home', 'home', Home], ['explore', 'Explore', 'search', Explore], ['bookings', 'Bookings', 'calendar', Bookings], ['inbox', 'Chat', 'chat', Inbox], ['profile', 'Profile', 'user', ProfileTab]],
  plumber: [['home', 'Today', 'home', PlumberHome], ['jobs', 'Jobs', 'briefcase', PlumberJobs], ['inbox', 'Chat', 'chat', Inbox], ['profile', 'Profile', 'user', ProfileTab]],
};
const GuestBookings = () => <LockedPanel kind="bookings" />;
const GuestInbox = () => <LockedPanel kind="chat" />;
const GUEST_TABS = TABS.customer.map((t) => (t[0] === 'bookings' ? [...t.slice(0, 3), GuestBookings] : t[0] === 'inbox' ? [...t.slice(0, 3), GuestInbox] : t[0] === 'profile' ? [...t.slice(0, 3), GuestProfile] : t));
const SCREENS = { Auth, PlumberDetail, BookingFlow, EmergencyFlow, BookingDetail, Chat, Notifications, EditProfile };

function AdminNotice() {
  const { logout, user } = useAuth();
  return <Screen><div className="empty" style={{ paddingTop: 80 }}><EmptyArt icon="shield" /><h3>Admin tools live on the web</h3><p>Hi {user.name}. Managing users, plumbers and bookings is available in the PlumbPro web dashboard. This app is for customers and plumbers.</p><Button onClick={logout}>Sign out</Button></div></Screen>;
}

const PUBLIC = new Set(['Auth', 'PlumberDetail', 'BookingFlow', 'EmergencyFlow']);
function StackLayer({ item, index, top, count, onPop }) {
  const { user } = useAuth();
  const Comp = SCREENS[item.name];
  const nav = useNav();
  const controls = useDragControls();
  const x = useMotionValue(0);
  return (
    <motion.div className="layer pushed" key={item.key}
      initial={{ x: '100%' }} animate={{ x: top ? 0 : '-26%' }} exit={{ x: '100%', transition: { type: 'spring', stiffness: 380, damping: 40 } }} transition={{ type: 'spring', stiffness: 380, damping: 40 }}
      style={{ zIndex: 50 + index }} drag={top ? 'x' : false} dragControls={controls} dragListener={false} dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0, right: 1 }} dragSnapToOrigin
      onDragEnd={(_, i) => { if (i.offset.x > 110 || i.velocity.x > 520) onPop(); }}>
      {top && <div className="edge" onPointerDown={(e) => controls.start(e)} />}
      {(user || PUBLIC.has(item.name)) && <Boundary onBack={onPop}><Suspense fallback={<Wait />}><Comp {...item.props} pop={onPop} replace={nav.replace} /></Suspense></Boundary>}
      {!top && <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.18)', pointerEvents: 'none' }} />}
    </motion.div>
  );
}

// Watches for new notifications while the app is open: chime + vibration + a tappable banner, and a system
// notification when the app is in the background. (Firebase push covers a fully closed app.)
function AlertsWatcher({ user }) {
  const nav = useNav();
  const { data } = useData('notifs:watch', api.notifications, { interval: 20000, enabled: !!user });
  const [banner, setBanner] = useState(null);
  const baseKey = `pp:lastnotif:${user.id}`;
  const hiddenAt = useRef(0); const quietNext = useRef(false); const fcmOn = useRef(false);
  useEffect(() => { installAudioUnlock(); wireLocalTaps(); pushStatus().then((s) => { fcmOn.current = s === 'granted'; }); const t = setTimeout(() => localPermission({ ask: true }), 6000); return () => clearTimeout(t); }, []);
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'hidden') hiddenAt.current = Date.now(); else if (hiddenAt.current && Date.now() - hiddenAt.current > 20000) { quietNext.current = true; bump('notifs'); } };
    document.addEventListener('visibilitychange', onVis); return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  useEffect(() => {
    const list = data?.notifications; if (!list) return;
    let last = null; try { last = localStorage.getItem(baseKey); } catch { /* ignore */ }
    const maxId = list.reduce((m, n) => Math.max(m, Number(n.id) || 0), 0);
    const save = () => { try { localStorage.setItem(baseKey, String(maxId)); } catch { /* ignore */ } };
    if (last === null) { save(); return; }                       // first run on this device: no alert for old items
    const fresh = list.filter((n) => Number(n.id) > Number(last) && !n.is_read).sort((a, b) => a.id - b.id);
    save(); if (!fresh.length) return;
    const hidden = document.visibilityState === 'hidden';
    const quiet = quietNext.current; quietNext.current = false;
    const top = fresh[fresh.length - 1];
    const title = fresh.length > 1 ? `${fresh.length} new updates` : top.title; const body = fresh.length > 1 ? top.title : top.message;
    const urgent = /new (job|booking|request)/i.test(top.title || '');
    bump('bookings'); bump('booking'); bump('unread'); bump('convos'); bump('chat');
    if (hidden && fcmOn.current) return;                           // Firebase already shows it
    alertUser({ id: top.id, title, body, hidden, urgent, quiet });
    if (!hidden) { setBanner({ title, body, id: top.id }); }
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!banner) return undefined; const t = setTimeout(() => setBanner(null), 5500); return () => clearTimeout(t); }, [banner]);
  useEffect(() => { const onPush = () => { playChime('default'); bump('notifs'); }; window.addEventListener('pp:push', onPush); return () => window.removeEventListener('pp:push', onPush); }, []);
  return (
    <AnimatePresence>
      {banner && (
        <motion.button key={banner.id} initial={{ y: -90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -90, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          onClick={() => { setBanner(null); nav.push('Notifications'); }}
          style={{ position: 'absolute', top: 'calc(var(--sat) + 8px)', left: 12, right: 12, zIndex: 950, padding: '12px 14px', borderRadius: 18, background: 'var(--surface)', color: 'var(--ink)', textAlign: 'left', display: 'flex', gap: 12, alignItems: 'center', boxShadow: '0 14px 36px rgba(0,0,0,.28)', border: '1px solid var(--line)', pointerEvents: 'auto' }}>
          <span className="blob" style={{ width: 38, height: 38, flex: 'none' }}><Icon name="bell" size={19} /></span>
          <span style={{ minWidth: 0 }}><b style={{ display: 'block', fontSize: 14.5 }}>{banner.title}</b><span className="sub" style={{ fontSize: 13, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{banner.body}</span></span>
        </motion.button>)}
    </AnimatePresence>);
}

// Update notices: "ready" (installs on next open, or now) and "new APK available".
function UpdateBanner() {
  const [st, setSt] = useState(getUpdateStatus()); const [hide, setHide] = useState(false);
  useEffect(() => { startUpdates(); return onUpdateStatus((s) => { setSt(s); if (s.state === 'ready' || s.apk) setHide(false); }); }, []);
  const apk = st.apk && (st.state === 'needs-apk' || st.apk);
  const show = !hide && (st.state === 'ready' || st.state === 'needs-apk' || (st.apk && st.apk.url));
  if (!show) return null;
  return (
    <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ position: 'absolute', left: 12, right: 12, bottom: 'calc(var(--sab) + 84px)', zIndex: 940, padding: 14, borderRadius: 18, background: 'var(--surface)', border: '1px solid var(--line)', boxShadow: '0 14px 36px rgba(0,0,0,.25)', pointerEvents: 'auto' }}>
      <b style={{ display: 'block' }}>{st.state === 'ready' ? 'Update ready' : `PlumbPro ${apk?.versionName || ''} is available`}</b>
      <span className="sub" style={{ fontSize: 13 }}>{st.state === 'ready' ? (st.bundle?.notes?.[0] || 'Improvements and fixes.') : (apk?.notes?.[0] || 'Install the new version to get the latest features.')}</span>
      <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
        {st.state === 'ready' ? <button className="btn" style={{ padding: '10px 16px' }} onClick={applyNow}>Restart now</button>
          : <a className="btn" style={{ padding: '10px 16px', textDecoration: 'none' }} href={apk.url} target="_blank" rel="noreferrer">Download</a>}
        <button className="btn ghost" style={{ padding: '10px 16px' }} onClick={() => setHide(true)}>Later</button>
      </div>
    </motion.div>);
}

// Asks once per finished booking (per device) for a rating, shortly after the app is opened or a booking completes.
function ReviewPrompt({ user }) {
  const nav = useNav();
  const { data, reload } = useData('reviews:pending', api.pendingReviews, { interval: 90000, enabled: !!user && user.role !== 'admin' });
  const [open, setOpen] = useState(null);
  const seen = () => { try { return JSON.parse(localStorage.getItem(`pp:rv:${user.id}`) || '[]'); } catch { return []; } };
  const mark = (id) => { try { localStorage.setItem(`pp:rv:${user.id}`, JSON.stringify([...seen(), id].slice(-50))); } catch { /* ignore */ } };
  useEffect(() => {
    if (open || nav.stack.length) return undefined;
    const next = (data?.pending || []).find((p) => !seen().includes(p.booking_id));
    if (!next) return undefined;
    const t = setTimeout(() => setOpen(next), 2500);
    return () => clearTimeout(t);
  }, [data, open, nav.stack.length]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const booking = { id: open.booking_id, plumber_name: user.role === 'customer' ? open.other_name : undefined, customer_name: user.role === 'plumber' ? open.other_name : undefined };
  const close = () => { mark(open.booking_id); setOpen(null); bump('booking'); bump('bookings'); reload(); };
  return <ReviewFlow open booking={booking} role={user.role} askPlatform={!data?.platform_feedback_done} onClose={close} onDone={() => { bump('reviews'); }} />;
}

export default function Shell({ openAuth }) {
  const { user } = useAuth(); const nav = useNav();
  const tabs = user ? TABS[user.role] : GUEST_TABS;
  const group = user ? user.role : 'guest';
  const unread = useData('unread', api.unreadCount, { interval: 30000, enabled: !!user && !!tabs });
  const toast = useToast();
  const visited = useRef(new Set(['home']));
  useEffect(() => { if (openAuth) nav.push('Auth', typeof openAuth === 'object' ? openAuth : { mode: 'login' }); }, [openAuth]); // eslint-disable-line react-hooks/exhaustive-deps
  // Press back twice at the very top level to leave the app (instead of exiting by accident).
  const lastBack = useRef(0);
  useBackHandler(nav.stack.length === 0 && nav.tab === 'home' ? () => {
    const now = Date.now();
    if (now - lastBack.current < 2000) return false;
    lastBack.current = now; toast('Press back again to exit'); return true;
  } : null);
  const prevUser = useRef(user);
  useEffect(() => { if (prevUser.current && !user) { visited.current = new Set(['home']); nav.setTab('home'); } prevUser.current = user; }, [user, nav]);
  useEffect(() => {
    if (!user) return undefined;
    const refresh = () => ['notifs', 'unread', 'bookings', 'booking', 'convos', 'chat'].forEach((k) => bump(k));
    const onPush = (e) => { refresh(); const d = e.detail || {}; toast(d.title ? `${d.title}${d.body ? `: ${d.body}` : ''}` : 'New notification'); };
    const onOpen = (e) => { refresh(); const url = String(e.detail?.data?.url || ''); if (url.includes('plumber-dashboard') && user?.role === 'plumber') nav.setTab('jobs'); else nav.push('Notifications'); };
    window.addEventListener('pp:push', onPush); window.addEventListener('pp:push-open', onOpen);
    return () => { window.removeEventListener('pp:push', onPush); window.removeEventListener('pp:push-open', onOpen); };
  }, [nav, toast, user]);
  if (!tabs) return <AdminNotice />;
  if (!tabs.some((t) => t[0] === nav.tab)) visited.current.add('home');
  if (tabs.some((t) => t[0] === nav.tab)) visited.current.add(nav.tab);
  const hasStack = nav.stack.length > 0;
  const n = unread.data?.unread || 0;

  return (
    <GateProvider>
    <div className="app" style={{ position: 'absolute' }}>
      <motion.div className="layer" animate={{ x: hasStack ? '-26%' : 0 }} transition={{ type: 'spring', stiffness: 380, damping: 40 }}>
        {tabs.map(([key, , , Comp]) => visited.current.has(key) && (
          <motion.div key={`${group}-${key}`} className="layer" initial={false} animate={{ opacity: nav.tab === key ? 1 : 0, scale: nav.tab === key ? 1 : .985 }} transition={{ duration: .22 }} data-tab={key} style={{ pointerEvents: nav.tab === key ? 'auto' : 'none', visibility: nav.tab === key ? 'visible' : 'hidden' }}><Boundary><Suspense fallback={<Wait />}><Comp /></Suspense></Boundary></motion.div>))}
        <div className="tabbar" role="tablist">
          {tabs.map(([key, label, icon]) => {
            const on = nav.tab === key;
            return (
              <button key={key} role="tab" aria-selected={on} className={`tab ${on ? 'on' : ''}`} onClick={() => { if (on && !hasStack) document.querySelector(`[data-tab="${key}"] .scroll`)?.scrollTo({ top: 0, behavior: 'smooth' }); else nav.setTab(key); }}>
                {on && <motion.span layoutId="tab-blob" className="tab-blob" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <span className="tab-in">
                  <motion.span animate={{ y: on ? -1 : 0, scale: on ? 1.1 : 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }} style={{ position: 'relative', display: 'grid' }}>
                    <Icon name={icon} size={23} stroke={on ? 2.3 : 1.9} />
                    {key === 'inbox' && n > 0 && <motion.i className="tab-dot" initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ fontStyle: 'normal' }}>{n > 9 ? '9+' : n}</motion.i>}
                  </motion.span>
                  {label}
                </span>
              </button>);
          })}
        </div>
      </motion.div>
      <AnimatePresence initial={false}>
        {nav.stack.map((item, i) => <StackLayer key={item.key} item={item} index={i} top={i === nav.stack.length - 1} count={nav.stack.length} onPop={nav.pop} />)}
      </AnimatePresence>
    </div>
    {user && <ReviewPrompt user={user} />}
    {user && <AlertsWatcher user={user} />}
    {user?.role === 'plumber' && <Suspense fallback={null}><ShareBeacon /></Suspense>}
    <UpdateBanner />
    </GateProvider>
  );
}
