import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import '../styles/Navbar.css';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import NotificationBell from './NotificationBell';
import LangToggle from './LangToggle';
import Icon from './Icon';

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef(null);
  const barRef = useRef(null);
  const [glide, setGlide] = useState({ x: 0, ready: false });
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const dashboard = user?.role === 'admin' ? '/admin-dashboard' : user?.role === 'plumber' ? '/plumber-dashboard' : '/customer-dashboard';
  const close = () => setMenuOpen(false);

  // Scroll-linked condense. The target (0..1) comes from scrollY; a small
  // rAF loop eases the displayed value toward it so wheel steps feel fluid.
  // Everything is written as CSS variables on one element (no React state, no
  // layout reads per frame) and CSS only uses transform/opacity with them.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return undefined;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const RANGE = 90;
    let max = 0;
    let target = 0;
    let shown = -1;
    let prog = 0;
    let raf = 0;
    const measureMax = () => { max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 0); };
    const read = () => {
      const y = window.scrollY;
      target = Math.min(Math.max(y / RANGE, 0), 1);
      prog = max > 0 ? Math.min(y / max, 1) : 0;
    };
    const frame = () => {
      raf = 0;
      const next = reduce ? target : shown + (target - shown) * 0.2;
      shown = Math.abs(target - next) < 0.002 ? target : next;
      bar.style.setProperty('--c', shown.toFixed(3));
      bar.style.setProperty('--sp', prog.toFixed(3));
      if (shown !== target) raf = window.requestAnimationFrame(frame);
    };
    const kick = () => { read(); if (!raf) raf = window.requestAnimationFrame(frame); };
    const onResize = () => { measureMax(); kick(); };
    measureMax();
    shown = 0;
    kick();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    if (ro) ro.observe(document.body);
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => { setMenuOpen(false); }, [location.pathname]);

  useEffect(() => {
    const measure = () => {
      const el = navRef.current && navRef.current.querySelector('a.active');
      if (el) setGlide({ x: el.offsetLeft + el.offsetWidth / 2, ready: true });
      else setGlide(g => ({ ...g, ready: false }));
    };
    measure();
    const t = setTimeout(measure, 350);
    window.addEventListener('resize', measure);
    return () => { clearTimeout(t); window.removeEventListener('resize', measure); };
  }, [location.pathname]);

  const moveRaf = useRef(0);
  const onMove = e => {
    const el = barRef.current; if (!el || moveRaf.current) return;
    const { clientX, clientY } = e;
    moveRaf.current = window.requestAnimationFrame(() => {
      moveRaf.current = 0;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${clientX - r.left}px`);
      el.style.setProperty('--my', `${clientY - r.top}px`);
    });
  };
  const handleLogout = () => { logout(); close(); navigate('/'); };
  const active = path => (path === '/blog' ? location.pathname.startsWith('/blog') : location.pathname === path) ? 'active' : '';

  return <header className={`navbar ${menuOpen ? 'navbar-menu-open' : ''}`}>
    <div className="navbar-container" ref={barRef} onMouseMove={onMove}>
      <i className="nav-glow" aria-hidden="true" />
      <Link to="/" className="brand" onClick={close}>
        <span className="brand-mark-wrap"><img src="/plumbpro-mark.svg" alt="" className="brand-mark" /><i className="brand-drip" /></span>
        <span className="brand-word">Plumb<b>Pro</b><small>Service, made simpler.</small></span>
      </Link>
      <nav className={`nav-links ${menuOpen ? 'active' : ''}`} aria-label="Main navigation" ref={navRef}>
        <span className="nav-drop" style={{ transform: `translateX(${glide.x - 4}px)`, opacity: glide.ready ? 1 : 0 }} aria-hidden="true"><i key={location.pathname} /></span>
        {[['/', 'Home'], ['/services', 'Services'], ['/about', 'About'], ['/blog', 'Blog'], ['/book-plumber', 'Book a Plumber'], ['/contact', 'Contact'], ['/app', 'Get the App']].map(([to, label]) => (
          <Link key={to} className={active(to)} to={to} onClick={close}><span className="nl-text"><span data-text={label}>{label}</span></span></Link>
        ))}
        <div className="nav-mobile-actions">
          <LangToggle className="lang-toggle-mobile" />
          {user ? <>
            <Link to={dashboard} className="nav-outline" onClick={close}>Dashboard</Link>
            <button className="nav-primary" onClick={handleLogout}>Logout</button>
          </> : <>
            <Link to="/login" className="nav-outline" onClick={close}>Login</Link>
            <Link to="/login" className="nav-primary" onClick={close}>Get Started</Link>
          </>}
        </div>
      </nav>
      <div className="nav-actions">
        <LangToggle />
        <button className="theme-toggle" onClick={toggleTheme} aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} title={isDark ? 'Light mode' : 'Dark mode'}>
          <Icon name={isDark ? 'sun' : 'moon'} size={16} /><small>{isDark ? 'Light' : 'Dark'}</small>
        </button>
        {user ? <>
          <NotificationBell />
          <Link to={dashboard} className="nav-outline" onClick={close}>Dashboard</Link>
          <button className="nav-primary" onClick={handleLogout}>Logout</button>
        </> : <>
          <Link to="/login" className="nav-outline" onClick={close}>Login</Link>
          <Link to="/login" className="nav-primary" onClick={close}>Get Started</Link>
        </>}
      </div>
      <button className={`hamburger ${menuOpen ? 'active' : ''}`} aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}><span/><span/><span/></button>
    </div>
  </header>;
}
export default Navbar;
