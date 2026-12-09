// Nepali text for the website: the shared words from the app dictionary plus the website-only text (neWeb.js).
// Missing keys stay in English (never hidden). Legal pages are intentionally left in English.
import { NE as APP, NE_PATTERNS as APP_PATTERNS } from './neApp';
import { NE_WEB, NE_WEB_PATTERNS } from './neWeb';

export const NE = { ...APP, ...NE_WEB };
export const NE_PATTERNS = [...NE_WEB_PATTERNS, ...APP_PATTERNS];
