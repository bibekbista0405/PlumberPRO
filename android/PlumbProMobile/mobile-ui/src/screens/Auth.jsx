import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Waves, Bubbles, Logo } from '../ui/art';
import { Button, Field, Segmented, spring } from '../ui/kit';
import Icon from '../ui/Icon';
import { useAuth, useGeo, useToast } from '../state/app';
import { haptic } from '../lib/native';
import { useNav } from '../state/nav';

const PROFESSIONS = ['Plumber', 'Pipe fitter', 'Drain specialist', 'Water heater tech', 'Bathroom & fixtures', 'Leak detection'];
const checkPw = (p) => { let s = 0; if (p.length >= 6) s++; if (p.length >= 10) s++; if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++; if (/\d/.test(p) || /[^A-Za-z0-9]/.test(p)) s++; return Math.min(s, 4); };

export default function Auth({ mode: startMode = 'login', role: startRole = 'customer', pop }) {
  const { login, register } = useAuth(); const nav = useNav();
  const geo = useGeo(); const toast = useToast();
  const [mode, setMode] = useState(startMode);
  const [role, setRole] = useState(startRole === 'plumber' ? 'plumber' : 'customer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', profession: 'Plumber', experience: '0', area: '', lat: null, lng: null, terms: false });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const isLogin = mode === 'login';
  const pw = checkPw(f.password);

  const detect = async () => {
    setError('');
    try { const g = await geo.detect(); setF((x) => ({ ...x, area: g.label, lat: g.lat, lng: g.lng })); haptic.success(); toast(`Location saved (±${g.accuracy} m)`, 'success'); }
    catch (e) { setError(e.message || 'Could not detect your location.'); }
  };

  const submit = async (e) => {
    e?.preventDefault(); setError('');
    if (!f.email.trim() || !f.password) return setError('Enter your email and password.');
    if (!isLogin) {
      if (!f.name.trim()) return setError('Please enter your name.');
      if (f.password.length < 6) return setError('Password must be at least 6 characters.');
      if (role === 'plumber' && !f.area.trim()) return setError('Add your service area, or tap “Detect”.');
      if (!f.terms) return setError('Please accept the Terms and Privacy Policy to continue.');
    }
    setBusy(true);
    try {
      let u;
      if (isLogin) u = await login(f.email, f.password);
      else u = await register({
        name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), password: f.password, role, terms_accepted: true,
        ...(role === 'plumber' ? { profession: f.profession, experience_years: Number(f.experience) || 0, location_name: f.area.trim(), latitude: f.lat, longitude: f.lng, service_radius_km: 15, can_travel: true, available: true } : {}),
      });
      haptic.success();
      // customers return to what they were doing; plumbers/admins land on their own home
      if (u.role === 'customer') pop(); else nav.setTab('home');
    } catch (err) { haptic.error(); setError(err.message); } finally { setBusy(false); }
  };

  return (
    <>
      <div className="hdr over"><button className="icon-btn glass" onClick={pop} aria-label="Back"><Icon name="back" size={24} /></button></div>
      <div className="scroll notop" style={{ background: 'var(--bg)' }}>
        <div style={{ position: 'relative', height: isLogin ? 270 : 210, transition: 'height .5s var(--ease)', color: '#fff', background: 'linear-gradient(165deg,#0a3f37 0%,#0f6659 60%,#13897a 100%)', overflow: 'hidden', paddingBottom: 30, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingTop: 'var(--sat)' }}>
          <Bubbles count={7} />
          <Logo size={isLogin ? 74 : 56} animate={false} />
          <motion.div layout style={{ fontSize: isLogin ? 30 : 24, fontWeight: 800, letterSpacing: '-.04em', marginTop: 12 }}>Plumb<span style={{ color: '#f2b07c' }}>Pro</span></motion.div>
          <p style={{ opacity: .82, fontWeight: 600, fontSize: 14, marginTop: 2 }}>{isLogin ? 'Welcome back. Let’s fix things.' : 'Create your account in a minute.'}</p>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: -1, height: 46 }}><Waves color="var(--bg)" /></div>
        </div>
        <form onSubmit={submit} style={{ background: 'var(--bg)', minHeight: '55vh', padding: '8px 20px calc(var(--sab) + 40px)' }}>
          <Segmented value={mode} onChange={(m) => { setMode(m); setError(''); }} options={[{ value: 'login', label: 'Sign in' }, { value: 'register', label: 'Create account' }]} />
          <div style={{ height: 16 }} />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={mode + role} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .22 }}>
              {!isLogin && <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                  {[['customer', 'user', 'I need a plumber'], ['plumber', 'wrench', 'I’m a plumber']].map(([v, ic, l]) => (
                    <button type="button" key={v} onClick={() => { haptic.select(); setRole(v); }} className="card press" style={{ padding: '14px 12px', textAlign: 'left', borderColor: role === v ? 'var(--primary)' : undefined, boxShadow: role === v ? '0 0 0 3px color-mix(in srgb,var(--primary) 18%,transparent)' : undefined }}>
                      <span style={{ display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: 12, background: role === v ? 'var(--primary)' : 'var(--surface2)', color: role === v ? '#fff' : 'var(--muted)', marginBottom: 8, transition: 'all .25s' }}><Icon name={ic} size={19} /></span>
                      <b style={{ fontSize: 14 }}>{l}</b>
                    </button>))}
                </div>
                <Field label="Full name" value={f.name} onChange={set('name')} autoComplete="name" />
              </>}
              <Field label="Email address" type="email" inputMode="email" value={f.email} onChange={set('email')} autoComplete="email" />
              {!isLogin && <Field label="Phone (optional)" type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" />}
              <Field label="Password" type="password" value={f.password} onChange={set('password')} autoComplete={isLogin ? 'current-password' : 'new-password'} />
              {!isLogin && f.password && <div style={{ display: 'flex', gap: 5, margin: '-2px 2px 14px', alignItems: 'center' }}>
                {[0, 1, 2, 3].map((n) => <motion.i key={n} animate={{ background: n < pw ? ['var(--red)', 'var(--amber)', 'var(--green)', 'var(--green)'][pw - 1] : 'var(--surface2)' }} style={{ flex: 1, height: 5, borderRadius: 3 }} />)}
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)', marginLeft: 6, minWidth: 48 }}>{['', 'Weak', 'Okay', 'Good', 'Strong'][pw]}</span>
              </div>}
              {!isLogin && role === 'plumber' && <>
                <div className="sub" style={{ fontWeight: 700, margin: '4px 2px 8px' }}>Your trade</div>
                <div className="hscroll" style={{ padding: '0 0 10px', margin: '0 -20px', paddingLeft: 20, paddingRight: 20 }}>{PROFESSIONS.map((p) => <button type="button" key={p} className={`chip ${f.profession === p ? 'on' : ''}`} onClick={() => { haptic.select(); set('profession')(p); }}>{p}</button>)}</div>
                <Field label="Years of experience" type="number" inputMode="numeric" value={f.experience} onChange={set('experience')} />
                <Field label="Service area (city, area)" value={f.area} onChange={set('area')} />
                <Button variant="soft" block size="sm" icon="locate" busy={geo.busy} onClick={detect}>{f.lat ? 'Location saved · detect again' : 'Detect my service location'}</Button>
                {geo.busy && geo.live != null && <p className="sub" style={{ textAlign: 'center', marginTop: 6 }}>Improving accuracy… ±{geo.live} m</p>}
                <div style={{ height: 14 }} />
              </>}
              {!isLogin && <button type="button" className={`check ${f.terms ? 'on' : ''}`} onClick={() => { haptic.tap(); set('terms')(!f.terms); }} style={{ textAlign: 'left', marginBottom: 14 }}><i><Icon name="check" size={15} stroke={3} /></i><span>I agree to the Terms &amp; Conditions and Privacy Policy.</span></button>}
            </motion.div>
          </AnimatePresence>
          <AnimatePresence>{error && <motion.div className="err-msg" initial={{ opacity: 0, height: 0, scale: .96 }} animate={{ opacity: 1, height: 'auto', scale: 1 }} exit={{ opacity: 0, height: 0 }}><Icon name="alert" size={18} /><span>{error}</span></motion.div>}</AnimatePresence>
          <Button type="submit" block busy={busy} icon={isLogin ? undefined : undefined}>{isLogin ? 'Sign in' : 'Create account'}</Button>
        </form>
      </div>
    </>
  );
}
