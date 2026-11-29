import { useCallback, useEffect, useRef, useState } from 'react';

const cache = new Map();
export const invalidate = (prefix = '') => { for (const k of [...cache.keys()]) if (k.startsWith(prefix)) cache.delete(k); };
export const clearCache = () => cache.clear();
const listeners = new Set();
export const bump = (prefix) => { invalidate(prefix); listeners.forEach((l) => l(prefix)); };

// stale-while-revalidate fetch hook with optional polling
export function useData(key, fetcher, { interval = 0, enabled = true } = {}) {
  const [state, setState] = useState(() => ({ data: key && cache.has(key) ? cache.get(key) : undefined, error: null, loading: enabled && !(key && cache.has(key)) }));
  const fetchRef = useRef(fetcher); fetchRef.current = fetcher;
  const alive = useRef(true);
  const seq = useRef(0);

  const load = useCallback(async (silent) => {
    if (!enabled || !key) return undefined;
    const id = ++seq.current;
    if (!silent) setState((s) => ({ ...s, loading: s.data === undefined }));
    try {
      const data = await fetchRef.current();
      cache.set(key, data);
      if (alive.current && id === seq.current) setState({ data, error: null, loading: false });
      return data;
    } catch (error) {
      if (alive.current && id === seq.current) setState((s) => ({ data: s.data, error, loading: false }));
      return undefined;
    }
  }, [key, enabled]);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    setState({ data: key && cache.has(key) ? cache.get(key) : undefined, error: null, loading: enabled && !(key && cache.has(key)) });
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
