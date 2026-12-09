// Website languages: English (default for visitors whose browser is not Nepali, and for search engines) and Nepali.
// The screens are written in English. Every visible text is translated through the dictionary in
// lib/ne.js, both by t() for text that code builds and by a small DOM translator that rewrites text
// and placeholders as screens appear. Switching language needs no restart: the translator restores
// the original English or applies Nepali across the whole page.
// Anything missing from the dictionary simply stays in English (it is never hidden).
import { useSyncExternalStore } from 'react';
import { NE, NE_PATTERNS } from './ne';

const KEY = 'pp:web-lang';
export const LANGS = [{ code: 'en', name: 'English' }, { code: 'ne', name: 'नेपाली' }];
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

let lang = 'en';
const subs = new Set();
const norm = (s) => String(s).replace(/\s+/g, ' ').trim();

export function translate(text) {
  if (lang !== 'ne' || !text) return text;
  const raw = String(text); const key = norm(raw);
  if (!key) return raw;
  let out = NE[key];
  if (out === undefined) { for (const [re, fn] of NE_PATTERNS) { const m = key.match(re); if (m) { out = fn(...m.slice(1)); break; } } }
  if (out === undefined && key.includes(' · ')) { const parts = key.split(' · '); const tr = parts.map((x) => (NE[x] !== undefined ? NE[x] : x)); if (tr.some((x, i) => x !== parts[i])) out = tr.join(' · '); }
  if (out === undefined) return raw;
  const lead = raw.match(/^\s*/)[0]; const trail = raw.match(/\s*$/)[0];
  return lead + out + trail;
}
export const t = translate;
export const getLang = () => lang;
export const hasChosenLang = () => { const v = read(); return v === 'ne' || v === 'en'; };
const browserWantsNepali = () => { try { return (navigator.languages || [navigator.language || '']).some((l) => /^ne\b/i.test(l)); } catch { return false; } };

// ---- DOM translator ----
const textState = new WeakMap();   // Text node -> { orig, tr }
const attrState = new WeakMap();   // Element -> { attr: { orig, tr } }
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
let observer = null; let queued = new Set(); let raf = 0;

function doText(n) {
  const rec = textState.get(n); const cur = n.data;
  if (rec && cur === rec.tr) { if (lang === 'en') { n.data = rec.orig; textState.delete(n); } else if (rec.lang !== lang) { /* unreachable */ } return; }
  if (lang !== 'ne') return;
  const tr = translate(cur);
  if (tr !== cur) { textState.set(n, { orig: cur, tr }); n.data = tr; }
}
function doAttrs(el) {
  let rec = attrState.get(el);
  for (const a of ATTRS) {
    const v = el.getAttribute && el.getAttribute(a); if (!v) continue;
    const r = rec && rec[a];
    if (r && v === r.tr) { if (lang === 'en') { el.setAttribute(a, r.orig); delete rec[a]; } continue; }
    if (lang !== 'ne') continue;
    const tr = translate(v);
    if (tr !== v) { rec = rec || {}; rec[a] = { orig: v, tr }; attrState.set(el, rec); el.setAttribute(a, tr); }
  }
}
function walk(root) {
  if (!root) return;
  if (root.nodeType === 3) { doText(root); return; }
  if (root.nodeType !== 1) return;
  if (root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
  doAttrs(root);
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n = tw.nextNode();
  while (n) { if (n.nodeType === 3) doText(n); else doAttrs(n); n = tw.nextNode(); }
}
function flush() {
  raf = 0; const batch = queued; queued = new Set();
  if (observer) observer.disconnect();
  batch.forEach((n) => { if (n.isConnected) walk(n); });
  start();
}
function schedule(n) { queued.add(n); if (!raf) raf = requestAnimationFrame(flush); }
function start() {
  if (!observer) {
    observer = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'childList') m.addedNodes.forEach((n) => schedule(n));
        else if (m.type === 'characterData') schedule(m.target);
        else if (m.type === 'attributes') schedule(m.target);
      }
    });
  }
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

function loadNepaliFont() {
  if (lang !== 'ne' || document.getElementById('pp-ne-font')) return;
  const l = document.createElement('link'); l.id = 'pp-ne-font'; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700;800&display=swap';
  document.head.appendChild(l);
}
function applyDocument() {
  loadNepaliFont();
  document.documentElement.setAttribute('lang', lang);
  document.documentElement.setAttribute('data-lang', lang);
  try { document.title = translate('PlumbPro'); } catch { /* ignore */ }
}

export function setLang(next, { persist = true } = {}) {
  if (next !== 'ne' && next !== 'en') return;
  lang = next; if (persist) { try { localStorage.setItem(KEY, next); } catch { /* ignore */ } }
  applyDocument(); if (document.body) walk(document.body);
  subs.forEach((f) => f());
}

export function initI18n() {
  const saved = read(); lang = saved === 'ne' || saved === 'en' ? saved : (browserWantsNepali() ? 'ne' : 'en');
  applyDocument(); start(); walk(document.body);
}
export function useLang() { return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => lang); }
