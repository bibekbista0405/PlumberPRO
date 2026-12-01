import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, tokenStore, setUnauthorizedHandler } from '../lib/api';
import { setStatusBar, getBestPosition, reverseGeocode, haptic } from '../lib/native';
import { clearCache, setCacheNamespace } from './data';
import Icon from '../ui/Icon';
import { enablePush, disablePush } from '../lib/push';

/* ---------- theme ---------- */
const ThemeCtx = createContext(null);
export const useTheme = () => useContext(ThemeCtx);
export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(() => { try { return localStorage.getItem('pp_theme') || 'system'; } catch { return 'system'; } });
  const [sys, setSys] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  useEffect(() => { const m = window.matchMedia?.('(prefers-color-scheme: dark)'); if (!m) return undefined; const f = (e) => setSys(e.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const dark = mode === 'dark' || (mode === 'system' && sys);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; setStatusBar(dark); }, [dark]);
  const set = (m) => { setMode(m); try { localStorage.setItem('pp_theme', m); } catch { /* ignore */ } };
  return <ThemeCtx.Provider value={{ mode, dark, set }}>{children}</ThemeCtx.Provider>;
}

/* ---------- toast ---------- */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [t, setT] = useState(null); const timer = useRef();
  const show = useCallback((message, kind = 'info') => {
    clearTimeout(timer.current); setT({ message, kind, id: Date.now() });
    if (kind === 'error') haptic.error(); else if (kind === 'success') haptic.success();
    timer.current = setTimeout(() => setT(null), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <AnimatePresence>
        {t && <motion.div key={t.id} className={`toast ${t.kind}`} initial={{ y: -80, opacity: 0, scale: .96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -80, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}>
          <Icon name={t.kind === 'error' ? 'alert' : t.kind === 'success' ? 'check' : 'info'} size={20} /><span>{t.message}</span>
        </motion.div>}
      </AnimatePresence>
    </ToastCtx.Provider>
  );
}

/* ---------- auth ---------- */
const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState({ show_service_prices: false });

  const drop = useCallback(() => { tokenStore.clear(); clearCache(); setCacheNamespace(null); try { localStorage.removeItem('pp:user'); } catch { /* ignore */ } setUser(null); }, []);
  const logout = useCallback(async () => { await disablePush(); drop(); }, [drop]);
  useEffect(() => { setUnauthorizedHandler(drop); }, [drop]);
  useEffect(() => { if (user) enablePush(); }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    (async () => {
      api.settings().then((d) => setSettings(d.settings || {})).catch(() => {});
      if (tokenStore.get()) {
        try { const d = await api.me(); setCacheNamespace(d.user.id); try { localStorage.setItem('pp:user', JSON.stringify(d.user)); } catch { /* ignore */ } setUser(d.user); }
        catch (e) {
          if (e.status === 401 || e.status === 403 || e.status === 404) tokenStore.clear();
          else { // offline / server busy: keep the person signed in with their last-known profile
            try { const u = JSON.parse(localStorage.getItem('pp:user') || 'null'); if (u?.id) { setCacheNamespace(u.id); setUser(u); } } catch { /* ignore */ }
          }
        }
      }
      setReady(true);
    })();
  }, []);

  const finish = (d) => { tokenStore.set(d.token); clearCache(); setCacheNamespace(d.user.id); try { localStorage.setItem('pp:user', JSON.stringify(d.user)); } catch { /* ignore */ } setUser(d.user); return d.user; };
  const value = useMemo(() => ({
    user, ready, settings, logout,
    login: async (email, pw) => finish(await api.login(email.trim(), pw)),
    register: async (payload) => finish(await api.register(payload)),
    updateUser: (u) => setUser((x) => { const n = { ...x, ...u }; try { localStorage.setItem('pp:user', JSON.stringify(n)); } catch { /* ignore */ } return n; }),
  }), [user, ready, settings, logout]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

/* ---------- geo ---------- */
const GeoCtx = createContext(null);
export const useGeo = () => useContext(GeoCtx);
export function GeoProvider({ children }) {
  const [geo, setGeoState] = useState(() => { try { return JSON.parse(localStorage.getItem('pp_geo') || 'null'); } catch { return null; } });
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState(null);
  const setGeo = (g) => { setGeoState(g); try { if (g) localStorage.setItem('pp_geo', JSON.stringify(g)); else localStorage.removeItem('pp_geo'); } catch { /* ignore */ } };
  const detect = useCallback(async () => {
    setBusy(true); setLive(null);
    try {
      const fix = await getBestPosition({ goodAccuracy: 60, timeoutMs: 12000, onProgress: (p) => setLive(p.accuracy) });
      const place = await reverseGeocode(fix.lat, fix.lng);
      const g = { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, label: place?.label || 'Current location', areas: place?.areas || [], at: Date.now() };
      setGeo(g); return g;
    } finally { setBusy(false); setLive(null); }
  }, []);
  const setManual = (label) => setGeo({ label, lat: null, lng: null, manual: true, areas: [label], at: Date.now() });
  return <GeoCtx.Provider value={{ geo, busy, live, detect, setManual, clear: () => setGeo(null) }}>{children}</GeoCtx.Provider>;
}
