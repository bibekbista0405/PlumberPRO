import React from 'react';
import { LANGS, setLang, useLang } from '../utils/i18n';

// Two-option language switch (English / नेपाली). The whole page re-translates instantly, no reload.
export default function LangToggle({ className = '' }) {
  const lang = useLang();
  return (
    <div className={`lang-toggle ${className}`} role="group" aria-label="Language">
      {LANGS.map((l) => (
        <button key={l.code} type="button" className={lang === l.code ? 'on' : ''} aria-pressed={lang === l.code} lang={l.code} onClick={() => setLang(l.code)}>{l.code === 'en' ? 'EN' : 'नेपाली'}</button>
      ))}
    </div>
  );
}
