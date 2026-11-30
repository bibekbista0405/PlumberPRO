import React, { useEffect, useRef, useState } from 'react';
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
import { PlumberDetail, BookingFlow } from './Detail';
import { PlumberHome, PlumberJobs, EditProfile } from './PlumberApp';
import Auth from './Auth';
import { ReviewFlow } from './Reviews';
import { GateProvider, LockedPanel, GuestProfile } from '../ui/guest';

const TABS = {
  customer: [['home', 'Home', 'home', Home], ['explore', 'Explore', 'search', Explore], ['bookings', 'Bookings', 'calendar', Bookings], ['inbox', 'Chat', 'chat', Inbox], ['profile', 'Profile', 'user', ProfileTab]],
  plumber: [['home', 'Today', 'home', PlumberHome], ['jobs', 'Jobs', 'briefcase', PlumberJobs], ['inbox', 'Chat', 'chat', Inbox], ['profile', 'Profile', 'user', ProfileTab]],
};
const GuestBookings = () => <LockedPanel kind="bookings" />;
const GuestInbox = () => <LockedPanel kind="chat" />;
const GUEST_TABS = TABS.customer.map((t) => (t[0] === 'bookings' ? [...t.slice(0, 3), GuestBookings] : t[0] === 'inbox' ? [...t.slice(0, 3), GuestInbox] : t[0] === 'profile' ? [...t.slice(0, 3), GuestProfile] : t));
const SCREENS = { Auth, PlumberDetail, BookingFlow, BookingDetail, Chat, Notifications, EditProfile };

function AdminNotice() {
  const { logout, user } = useAuth();
  return <Screen><div className="empty" style={{ paddingTop: 80 }}><EmptyArt icon="shield" /><h3>Admin tools live on the web</h3><p>Hi {user.name}. Managing users, plumbers and bookings is available in the PlumbPro web dashboard. This app is for customers and plumbers.</p><Button onClick={logout}>Sign out</Button></div></Screen>;
}

const PUBLIC = new Set(['Auth', 'PlumberDetail', 'BookingFlow']);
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
      {(user || PUBLIC.has(item.name)) && <Boundary onBack={onPop}><Comp {...item.props} pop={onPop} replace={nav.replace} /></Boundary>}
      {!top && <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.18)', pointerEvents: 'none' }} />}
    </motion.div>
  );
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
  useEffect(() => { if (openAuth) nav.push('Auth', { mode: 'login' }); }, [openAuth]); // eslint-disable-line react-hooks/exhaustive-deps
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
          <motion.div key={`${group}-${key}`} className="layer" initial={false} animate={{ opacity: nav.tab === key ? 1 : 0, scale: nav.tab === key ? 1 : .985 }} transition={{ duration: .22 }} data-tab={key} style={{ pointerEvents: nav.tab === key ? 'auto' : 'none', visibility: nav.tab === key ? 'visible' : 'hidden' }}><Boundary><Comp /></Boundary></motion.div>))}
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
    </GateProvider>
  );
}
