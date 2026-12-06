import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Icon from './Icon';
import { isAndroid, tryOpenApp, installedAsPwa } from '../utils/appLink';
import { useLatestApp } from '../hooks/useLatestApp';
import { isNativeApp } from '../utils/native';
import '../styles/AppDownload.css';

const KEY = 'pp:appBannerHidden';
const HIDE_DAYS = 3;
const hidden = () => { try { const t = Number(localStorage.getItem(KEY)); return t && Date.now() - t < HIDE_DAYS * 864e5; } catch { return false; } };

// Mobile-web only: offers "Open in app" and, if the app is not on the phone, the newest APK.
export default function AppBanner() {
  const { pathname } = useLocation(); const nav = useNavigate();
  const { info } = useLatestApp();
  const [show, setShow] = useState(false); const [busy, setBusy] = useState(false); const [missing, setMissing] = useState(false);
  const eligible = !isNativeApp && isAndroid() && !installedAsPwa() && !hidden() && pathname !== '/app' && !pathname.endsWith('dashboard');
  useEffect(() => { if (!eligible) { setShow(false); return undefined; } const t = setTimeout(() => setShow(true), 1400); return () => clearTimeout(t); }, [eligible]);
  if (!show) return null;
  const close = () => { setShow(false); try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ } };
  const open = async () => { setBusy(true); const r = await tryOpenApp(); setBusy(false); if (r === 'missing') setMissing(true); };
  return (
    <aside className="appbar" role="dialog" aria-label="Get the PlumbPro app">
      <img src="/plumbpro-mark.svg" alt="" className="appbar-logo" />
      <div className="appbar-copy">
        <strong>{missing ? 'App not installed yet' : 'PlumbPro works best in the app'}</strong>
        <span>{missing ? (info && info.available ? `Get the free app${info.version ? ` (v${info.version})` : ''}.` : 'Tap Get app for the download page.') : 'Faster booking, chat and job alerts.'}</span>
      </div>
      <div className="appbar-actions">
        {missing
          ? <Link className="appbar-btn primary" to="/app?missing=1" onClick={close}><Icon name="arrowUpRight" size={15} />Get app</Link>
          : <><button type="button" className="appbar-btn primary" onClick={open} disabled={busy}>{busy ? 'Opening…' : 'Open app'}</button>
            <button type="button" className="appbar-btn" onClick={() => { close(); nav('/app'); }}>Get app</button></>}
        <button type="button" className="appbar-x" onClick={close} aria-label="Dismiss"><Icon name="close" size={15} /></button>
      </div>
    </aside>
  );
}
