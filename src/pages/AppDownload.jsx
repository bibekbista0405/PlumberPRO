import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import Icon from '../components/Icon';
import { useSEO } from '../hooks/useSEO';
import { useLatestApp } from '../hooks/useLatestApp';
import { API_URL } from '../api/apiClient';
import { isAndroid, isIOS, tryOpenApp, formatBytes, formatDate, downloadUrl } from '../utils/appLink';
import '../styles/AppDownload.css';

const FEATURES = [
  ['bolt', 'Book in under a minute', 'Pick the problem, a time and add a photo or short video.'],
  ['send', 'Chat with your plumber', 'Send photos and videos, even with a weak signal. Messages send when you reconnect.'],
  ['bell', 'Instant job alerts', 'A chime and a notification the moment a plumber answers.'],
  ['mapPin', 'Plumbers near you', 'Verified, reviewed professionals with distance and availability.'],
];
const STEPS = [
  ['Download started', 'Your phone is saving the newest PlumbPro file. Watch the notification bar or the Downloads app.'],
  ['Open the file', 'Tap the finished download. If Chrome asks "This type of file can harm your device", choose Download anyway / OK.'],
  ['Allow the install', 'If Android says "For your security, your phone is not allowed to install unknown apps", tap Settings and switch on Allow from this source for your browser, then go back.'],
  ['Tap Install, then Open', 'The app opens in Nepali by default. You can change the language on the first screen.'],
];
const FAQ = [
  ['Is the download safe?', 'The file comes straight from the official PlumbPro release. Android shows an "unknown apps" prompt for any app installed outside Google Play, which is normal for this kind of install.'],
  ['Will I get updates?', 'Yes. The app checks for updates by itself and shows an Update card when a new version is out. Opening this page always gives the newest version.'],
  ['What Android version do I need?', 'Android 7.0 or newer.'],
  ['"App not installed" appeared', 'An older copy signed with a different key may be on the phone. Uninstall PlumbPro first, then install the new file. If the file looks incomplete, download it again on a steady connection.'],
];

export default function AppDownload() {
  useSEO({ title: 'Get the PlumbPro app', description: 'Download the latest PlumbPro Android app, or open it if it is already on your phone.', path: '/app' });
  const { loading, info } = useLatestApp();
  const [params] = useSearchParams();
  const [stage, setStage] = useState(params.get('missing') ? 'missing' : 'idle'); // idle | opening | missing | downloading
  const [qr, setQr] = useState(''); const [faq, setFaq] = useState(0); const [notes, setNotes] = useState(false);
  const dlRef = useRef(null);
  const android = isAndroid(); const ios = isIOS(); const desktop = !android && !ios;
  const ok = info && info.available; const viaApi = ok && info.source !== 'github-direct'; // the backend link counts downloads; the direct GitHub link is only the fallback
  const dl = viaApi ? `${downloadUrl(API_URL)}?src=site` : (ok && info.directUrl ? info.directUrl : downloadUrl(API_URL));

  useEffect(() => { QRCode.toDataURL(`${window.location.origin}/app`, { margin: 1, width: 240, color: { dark: '#0a3f37', light: '#ffffff' } }).then(setQr).catch(() => {}); }, []);
  const open = async () => { setStage('opening'); const r = await tryOpenApp(); setStage(r === 'opened' ? 'idle' : 'missing'); };
  const startDownload = () => { setStage('downloading'); };

  const meta = ok ? [info.version && `Version ${info.version}`, formatBytes(info.size), info.publishedAt && `Updated ${formatDate(info.publishedAt)}`].filter(Boolean) : [];

  return (
    <main className="appdl">
      <section className="appdl-hero">
        <div className="appdl-hero-copy">
          <span className="eyebrow">PLUMBPRO FOR ANDROID</span>
          <h1>Your plumber, one tap away.</h1>
          <p>Book, chat and track every job from the app. Open it if it is on your phone, or get the newest version in a minute.</p>
          {loading ? <div className="appdl-skel" aria-busy="true" /> : <div className="appdl-meta">{ok ? meta.map((m) => <span key={m}>{m}</span>) : <span>Download not published yet</span>}</div>}
        </div>
        <div className="appdl-phone" aria-hidden="true">
          <div className="appdl-screen"><img src="/plumbpro-mark.svg" alt="" /><b>PlumbPro</b><i /><i /><i /></div>
          <span className="appdl-float f1"><Icon name="check" size={14} />Plumber confirmed</span>
          <span className="appdl-float f2"><Icon name="star" size={14} />4.9 rating</span>
        </div>
      </section>

      <section className="appdl-card" aria-live="polite">
        {android && (<>
          <ol className="appdl-flow">
            <li className={stage !== 'idle' ? 'done' : 'now'}><span>1</span>Open</li>
            <li className={stage === 'missing' ? 'now' : stage === 'downloading' ? 'done' : ''}><span>2</span>Download</li>
            <li className={stage === 'downloading' ? 'now' : ''}><span>3</span>Install</li>
          </ol>
          {stage === 'missing' && <div className="appdl-note warn"><Icon name="shield" size={18} /><div><b>The app was not found on this phone.</b><span>Already installed? Opening from the website needs app version 1.6.0 or newer. Install the latest below (it updates your copy), or open PlumbPro from your home screen.</span></div></div>}
          <div className="appdl-actions">
            <button type="button" className={`appdl-btn ${stage === 'missing' ? '' : 'primary'}`} onClick={open} disabled={stage === 'opening'}><Icon name="arrowUpRight" size={18} />{stage === 'opening' ? 'Opening the app…' : 'Open PlumbPro app'}</button>
            {ok
              ? <a ref={dlRef} className={`appdl-btn ${stage === 'missing' || stage === 'downloading' ? 'primary' : ''}`} href={dl} onClick={startDownload}><Icon name="arrowUp" size={18} style={{ transform: 'rotate(180deg)' }} />Download latest app{info.version ? ` (v${info.version})` : ''}</a>
              : !loading && <div className="appdl-note"><Icon name="clock" size={18} /><div><b>The download is not published yet.</b><span>Please check again soon, or <Link to="/contact">contact us</Link>. The website works fully in your browser meanwhile.</span></div></div>}
          </div>
          {stage === 'downloading' && (
            <div className="appdl-steps">
              <h3>Install in 4 quick steps</h3>
              {STEPS.map(([t, d], i) => <div key={t} className={`appdl-step ${i === 0 ? 'done' : ''}`} style={{ animationDelay: `${i * 90}ms` }}><span>{i === 0 ? <Icon name="check" size={14} /> : i + 1}</span><div><b>{t}</b><p>{d}</p></div></div>)}
              <button type="button" className="appdl-btn primary" onClick={open}><Icon name="arrowUpRight" size={18} />I installed it, open the app</button>
              <button type="button" className="appdl-link" onClick={() => { if (dlRef.current) dlRef.current.click(); }}>Download did not start? Try again</button>
            </div>)}
        </>)}

        {ios && (<div className="appdl-note"><Icon name="settings" size={18} /><div><b>The app is for Android phones.</b><span>On iPhone, use PlumbPro in Safari. Tap Share, then Add to Home Screen, for an app-like icon.</span><Link className="appdl-btn primary" to="/" style={{ marginTop: 12 }}>Continue on the website</Link></div></div>)}

        {desktop && (
          <div className="appdl-desk">
            <div className="appdl-qr">{qr ? <img src={qr} alt="QR code for the PlumbPro app page" width="168" height="168" /> : <div className="appdl-skel" style={{ width: 168, height: 168 }} />}</div>
            <div>
              <h3>Scan with your Android phone</h3>
              <p>Point the camera at the code. The page will offer to open the app or download the newest version.</p>
              {ok ? <a className="appdl-btn" href={dl}><Icon name="arrowUp" size={18} style={{ transform: 'rotate(180deg)' }} />Download the APK{info.version ? ` (v${info.version})` : ''}</a> : !loading && <p className="appdl-muted">The download is not published yet.</p>}
            </div>
          </div>)}
      </section>

      <section className="appdl-grid">
        {FEATURES.map(([ic, t, d], i) => <article key={t} className="appdl-feat" style={{ animationDelay: `${i * 70}ms` }}><span><Icon name={ic} size={20} /></span><h3>{t}</h3><p>{d}</p></article>)}
      </section>

      {ok && info.notes && <section className="appdl-notes"><button type="button" onClick={() => setNotes((v) => !v)} aria-expanded={notes}>What is new in {info.version ? `v${info.version}` : 'this version'}<Icon name="chevronDown" size={18} style={{ transform: notes ? 'rotate(180deg)' : 'none' }} /></button>{notes && <pre>{info.notes}</pre>}</section>}

      <section className="appdl-shots" aria-labelledby="appdl-shots-h">
        <h2 id="appdl-shots-h">See the app</h2>
        <p className="appdl-muted">Screens from the PlumbPro app, shown with sample data.</p>
        <ul tabIndex={0} aria-label="App screenshots, scroll sideways">
          {[['home', 'Home: search plumbers and request emergency help'], ['emergency', 'Emergency: alert the nearest plumbers'], ['tracking', 'Follow your plumber with a live ETA'], ['plumber-offer', 'Plumbers see and accept nearby emergency jobs']].map(([f, alt]) => (
            <li key={f}><figure><img src={`/app-shots/${f}.jpg`} alt={alt} width="390" height="800" loading="lazy" decoding="async" /><figcaption>{alt}</figcaption></figure></li>))}
        </ul>
      </section>

      <section className="appdl-faq"><h2>Questions</h2>
        {FAQ.map(([q, a], i) => <div key={q} className={`appdl-q ${faq === i ? 'open' : ''}`}><button type="button" onClick={() => setFaq(faq === i ? -1 : i)} aria-expanded={faq === i}>{q}<Icon name="chevronDown" size={18} /></button>{faq === i && <p>{a}</p>}</div>)}
      </section>
    </main>
  );
}
