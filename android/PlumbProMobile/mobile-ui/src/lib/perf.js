// Animation level. The app defaults to FULL: every animation, blur and shadow is on.
// Nothing changes by itself. People on older phones can choose a lighter level in Profile → Animations
// (or on the first-run screen). Lighter levels only reduce the heaviest effects (blur, big shadows,
// a few background loops) and shorten screen transitions; no element is hidden or removed.
//   full     -> html[data-perf=high]
//   balanced -> html[data-perf=mid]   (lighter blur)
//   light    -> html[data-perf=low] + data-lite   (no blur, flat shadows, fewer background loops, shorter transitions)
import { useSyncExternalStore } from 'react';

const KEY = 'pp:perf';
export const MODES = ['full', 'balanced', 'light'];
const TIER = { full: 'high', balanced: 'mid', light: 'low' };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const write = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* ignore */ } };
// earlier versions stored 'auto' | 'high' | 'low'
const migrate = (m) => (MODES.includes(m) ? m : m === 'low' ? 'light' : 'full');

let state = { mode: 'full', effective: 'high', chosen: false };
const subs = new Set();
const emit = () => subs.forEach((f) => f());

function apply() {
  const tier = TIER[state.mode] || 'high';
  const el = document.documentElement; el.setAttribute('data-perf', tier);
  if (tier === 'low') el.setAttribute('data-lite', ''); else el.removeAttribute('data-lite');
  state = { ...state, effective: tier }; emit();
}

export function initPerf() {
  const saved = read();
  state = { ...state, mode: migrate(saved.mode), chosen: MODES.includes(saved.mode) };
  apply();
}

export function setPerfMode(mode) {
  if (!MODES.includes(mode)) return;
  state = { ...state, mode, chosen: true }; write({ ...read(), mode }); apply();
}
export const getPerf = () => state;
export function usePerf() { return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state); }
// kept so existing callers keep working; the level no longer changes automatically
export function sampleTransition() { /* intentionally empty */ }
