import { useCallback, useEffect, useRef, useState } from 'react';

const cache = new Map();
// Last-known data survives restarts so screens open instantly (and work offline). Namespaced per user.
let ns = '';
export const setCacheNamespace = (id) => { ns = id ? `pp:c:${id}:` : ''; };
const readP = (k) => { if (!ns) return undefined; try { const v = localStorage.getItem(ns + k); return v ? JSON.parse(v) : undefined; } catch { return undefined; } };
const writeP = (k, d) => { if (!ns) return; try { const j = JSON.stringify(d); if (j.length < 200000) localStorage.setItem(ns + k, j); } catch { /* quota */ } };
export const wipePersisted = () => { try { Object.keys(localStorage).filter((k) => k.startsWith('pp:c:')).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ } };
const initial = (key) => (key ? (cache.has(key) ? cache.get(key) : readP(key)) : undefined);
export const invalidate = (prefix = '') => { for (const k of [...cache.keys()]) if (k.startsWith(prefix)) cache.delete(k); };
export const clearCache = () => { cache.clear(); wipePersisted(); };
const listeners = new Set();
export const bump = (prefix) => { invalidate(prefix); listeners.forEach((l) => l(prefix)); };

// stale-while-revalidate fetch hook with optional polling
export function useData(key, fetcher, { interval = 0, enabled = true } = {}) {
  const [state, setState] = useState(() => { const d = initial(key); return { data: d, error: null, loading: enabled && d === undefined }; });
  const fetchRef = useRef(fetcher); fetchRef.current = fetcher;
  const alive = useRef(true);
  const seq = useRef(0);

  const load = useCallback(async (silent) => {
    if (!enabled || !key) return undefined;
    const id = ++seq.current;
    if (!silent) setState((s) => ({ ...s, loading: s.data === undefined }));
    try {
      const data = await fetchRef.current();
      cache.set(key, data); writeP(key, data);
      if (alive.current && id === seq.current) setState({ data, error: null, loading: false });
      return data;
    } catch (error) {
      if (alive.current && id === seq.current) setState((s) => ({ data: s.data, error, loading: false }));
      return undefined;
    }
  }, [key, enabled]);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    const d = initial(key); setState({ data: d, error: null, loading: enabled && d === undefined });
    load(true);
  }, [key, enabled, load]);
  useEffect(() => {
    if (!interval || !enabled) return undefined;
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(true); }, interval);
    return () => clearInterval(t);
  }, [interval, enabled, load]);
  useEffect(() => {
    const l = (prefix) => { if (!prefix || (key && key.startsWith(prefix))) load(true); };
    listeners.add(l); return () => listeners.delete(l);
  }, [key, load]);

  return { ...state, reload: () => load(true), setData: (d) => { cache.set(key, d); setState((s) => ({ ...s, data: d })); } };
}
