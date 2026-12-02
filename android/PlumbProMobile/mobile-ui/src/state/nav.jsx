import { sampleTransition } from '../lib/perf';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onBackButton, haptic } from '../lib/native';

const Ctx = createContext(null);
export const useNav = () => useContext(Ctx);

let uid = 0;
export function NavProvider({ children, homeTab = 'home' }) {
  const [tab, setTabState] = useState(homeTab);
  const [stack, setStack] = useState([]);
  const [dir, setDir] = useState('push');
  const handlers = useRef([]);
  const home = useRef(homeTab); home.current = homeTab;

  const push = useCallback((name, props = {}) => { sampleTransition(); setDir('push'); setStack((s) => [...s, { key: ++uid, name, props }]); }, []);
  const pop = useCallback(() => { setDir('pop'); setStack((s) => s.slice(0, -1)); }, []);
  const replace = useCallback((name, props = {}) => { setDir('push'); setStack((s) => [...s.slice(0, -1), { key: ++uid, name, props }]); }, []);
  const reset = useCallback(() => { setDir('pop'); setStack([]); }, []);
  const setTab = useCallback((t) => { sampleTransition(); setTabState((cur) => { if (cur !== t) haptic.select(); return t; }); setStack([]); }, []);

  const stackRef = useRef(stack); stackRef.current = stack;
  const tabRef = useRef(tab); tabRef.current = tab;
  const handleBack = useCallback(() => {
    for (let i = handlers.current.length - 1; i >= 0; i--) { if (handlers.current[i].fn.current()) return true; }
    if (stackRef.current.length) { pop(); return true; }
    if (tabRef.current !== home.current) { setTab(home.current); return true; }
    return false;
  }, [pop, setTab]);
  useEffect(() => onBackButton(handleBack), [handleBack]);

  const register = useCallback((entry) => { handlers.current.push(entry); return () => { handlers.current = handlers.current.filter((h) => h !== entry); }; }, []);
  return <Ctx.Provider value={{ tab, stack, dir, push, pop, replace, reset, setTab, register }}>{children}</Ctx.Provider>;
}

// fn() should return true when it handled the back press; pass null to disable.
export function useBackHandler(fn) {
  const nav = useNav();
  const ref = useRef(fn); ref.current = fn || (() => false);
  const active = !!fn;
  useEffect(() => { if (!active || !nav) return undefined; return nav.register({ fn: ref }); }, [active, nav]);
}
