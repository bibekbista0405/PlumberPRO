// Adaptive performance. Three tiers drive CSS (html[data-perf]) and animation settings:
//   high: everything on (blur, shadows, springs, decorative loops)
//   mid : lighter blur, fewer decorative loops
//   low : no blur or shadows, no decorative loops, instant (non-spring) screen changes
// The tier is picked from the phone's specs plus a quick CPU speed check at startup, then lowered
// automatically if the app notices long freezes while the person is using it. Profile has a manual switch.
import { useSyncExternalStore } from 'react';

const KEY = 'pp:perf';
const ORDER = ['low', 'mid', 'high'];
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const write = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* ignore */ } };

let state = { mode: 'auto', tier: 'mid' };
const subs = new Set();
const emit = () => subs.forEach((f) => f());

function specTier() {
  const cores = navigator.hardwareConcurrency || 0; const mem = navigator.deviceMemory || 0;
  const av = Number((navigator.userAgent.match(/Android (\d+)/) || [])[1]) || 99;   // frozen at "10" in new WebViews, only old ones report lower
  if ((mem && mem <= 2) || (cores && cores <= 4) || av < 9) return 'low';
  if (mem >= 6 && cores >= 8) return 'high';
  return 'mid';
}

// A short fixed amount of JS + array work. Fast phones finish in a few ms, slow ones take many times longer.
export function cpuScore() {
  const t0 = performance.now(); let x = 0; const a = new Array(20000);
  for (let r = 0; r < 12; r += 1) { for (let i = 0; i < a.length; i += 1) { a[i] = Math.sqrt(i * (r + 1)) % 7; x += a[i]; } a.sort(); }
  globalThis.__ppx = x; return performance.now() - t0;
}

// Extra limits that apply only in Auto: Android "reduce motion" and low battery. They lower the tier temporarily.
const limits = { reduced: false, battery: false };
function apply() {
  let tier = state.mode === 'auto' ? state.tier : state.mode === 'high' ? 'high' : 'low';
  if (state.mode === 'auto' && (limits.reduced || limits.battery)) tier = 'low';
  const el = document.documentElement; el.setAttribute('data-perf', tier);
  if (tier === 'low') el.setAttribute('data-lite', ''); else el.removeAttribute('data-lite');
  state = { ...state, effective: tier }; emit();
}

export function initPerf() {
  const saved = read();
  const base = specTier();
  // a learned downgrade is remembered between launches; it never raises the tier above what the specs allow
  const learned = ORDER.includes(saved.learned) ? saved.learned : null;
  state = { mode: ['auto', 'high', 'low'].includes(saved.mode) ? saved.mode : 'auto', tier: learned && ORDER.indexOf(learned) < ORDER.indexOf(base) ? learned : base };

  // Startup speed check (after first paint, so it never delays the splash).
  if (state.mode === 'auto') {
    const run = () => {
      const ms = Math.min(cpuScore(), cpuScore());
      let t = state.tier;
      if (ms > 90 && t !== 'low') t = 'low'; else if (ms > 40 && t === 'high') t = 'mid';
      if (t !== state.tier) { state = { ...state, tier: t }; write({ ...read(), learned: t }); apply(); }
      state = { ...state, score: Math.round(ms) };
    };
    (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(run, { timeout: 4000 });
  }

  // Respect the system "reduce motion" setting and drop to Light while the battery is nearly empty and not charging.
  try {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)'); limits.reduced = mq.matches; mq.addEventListener?.('change', (e) => { limits.reduced = e.matches; apply(); });
    navigator.getBattery?.().then((b) => { const f = () => { limits.battery = !b.charging && b.level <= 0.15; apply(); }; f(); b.addEventListener('levelchange', f); b.addEventListener('chargingchange', f); });
  } catch { /* not supported */ }
  apply();

  // Runtime watcher: repeated long freezes while the app is in use => step down one tier.
  try {
    let bad = 0; let windowStart = performance.now();
    const po = new PerformanceObserver((list) => {
      if (state.mode !== 'auto' || document.visibilityState !== 'visible') return;
      const now = performance.now(); if (now - windowStart > 15000) { windowStart = now; bad = 0; }
      bad += list.getEntries().filter((e) => e.duration > 150).length;
      if (bad >= 4 && state.tier !== 'low') {
        const t = ORDER[Math.max(0, ORDER.indexOf(state.tier) - 1)]; bad = 0; windowStart = now;
        state = { ...state, tier: t }; write({ ...read(), learned: t }); apply();
      }
    });
    po.observe({ entryTypes: ['longtask'] });
  } catch { /* longtask not supported */ }
}

export function setPerfMode(mode) {
  state = { ...state, mode }; write({ ...read(), mode, ...(mode === 'auto' ? {} : {}) });
  if (mode === 'auto') { const base = specTier(); state = { ...state, tier: base }; write({ ...read(), mode, learned: null }); }
  apply();
}
export const getPerf = () => state;
export function usePerf() { return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state); }

// Measures how smooth a screen change really is (called from navigation). Several rough transitions in a row
// lower the tier; a long run of smooth ones lets a previously lowered tier come back up.
let sampling = false; const recent = []; let smoothRun = 0;
export function sampleTransition() {
  if (sampling || state.mode !== 'auto' || document.visibilityState !== 'visible') return;
  sampling = true; const dts = []; let last = performance.now(); let n = 0;
  const step = (now) => {
    dts.push(now - last); last = now; n += 1;
    if (n < 22) { requestAnimationFrame(step); return; }
    sampling = false;
    const sorted = dts.slice(2).sort((a, b) => a - b); const p90 = sorted[Math.floor(sorted.length * 0.9)] || 0;
    recent.push(p90); if (recent.length > 6) recent.shift();
    const rough = recent.filter((x) => x > 34).length;
    if (rough >= 3 && state.tier !== 'low') {
      const t = ORDER[Math.max(0, ORDER.indexOf(state.tier) - 1)]; recent.length = 0; smoothRun = 0;
      state = { ...state, tier: t }; write({ ...read(), learned: t }); apply();
    } else if (p90 < 20) {
      smoothRun += 1;
      const ceil = specTier(); const learned = read().learned;
      if (smoothRun >= 15 && learned && ORDER.indexOf(state.tier) < ORDER.indexOf(ceil)) {
        const t = ORDER[ORDER.indexOf(state.tier) + 1]; smoothRun = 0; state = { ...state, tier: t }; write({ ...read(), learned: t === ceil ? null : t }); apply();
      }
    } else smoothRun = 0;
  };
  requestAnimationFrame(step);
}
