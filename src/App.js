import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, HashRouter, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Services from './pages/Services';
import ProtectedRoute from './components/ProtectedRoute';
import { ConfirmProvider } from './context/ConfirmContext';
import { SettingsProvider } from './context/SettingsContext';
import WelcomeBanner from './components/WelcomeBanner';
import PageTransitionOverlay from './components/PageTransitionOverlay';
import AnnouncementBar from './components/AnnouncementBar';
import NativeBridge from './components/NativeBridge';
import AppBanner from './components/AppBanner';
import { isNativeApp } from './utils/native';
import './styles/Native.css';

const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const BookPlumber = lazy(() => import('./pages/BookPlumber'));
const ServiceCity = lazy(() => import('./pages/ServiceCity'));
const CustomerDashboard = lazy(() => import('./pages/CustomerDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const PlumberDashboard = lazy(() => import('./pages/PlumberDashboard'));
const LoginRegister = lazy(() => import('./pages/LoginRegister'));
const Terms = lazy(() => import('./pages/Terms'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Legal = lazy(() => import('./pages/Legal'));
const CancellationPolicy = lazy(() => import('./pages/CancellationPolicy'));
const Blog = lazy(() => import('./pages/Blog'));
const BlogPost = lazy(() => import('./pages/BlogPost'));
const PlumberProfile = lazy(() => import('./pages/PlumberProfile'));
const AppDownload = lazy(() => import('./pages/AppDownload'));

// Inside the app the UI is served from local files, so hash routing avoids any
// server-side fallback for deep links.
const Router = isNativeApp ? HashRouter : BrowserRouter;

function Layout(){const location=useLocation();const dashboardRoute=location.pathname.endsWith('dashboard');
useEffect(() => {
  const hash = location.hash.replace(/^#/, '');
  if (hash) {
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(hash);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else window.scrollTo({ top: 0, behavior: 'auto' });
    });
    return () => window.cancelAnimationFrame(frame);
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
  return undefined;
}, [location.pathname, location.hash]);
useEffect(() => {
  const nodes = document.querySelectorAll('[data-reveal]');
  if (!('IntersectionObserver' in window)) { nodes.forEach(node => node.classList.add('is-visible')); return undefined; }
  const observer = new IntersectionObserver((entries) => { entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } }); }, { threshold: 0.08, rootMargin: '0px 0px -40px' });
  nodes.forEach(node => observer.observe(node));
  return () => observer.disconnect();
}, [location.pathname]);
return <><a href="#main-content" className="skip-link" onClick={e=>{e.preventDefault();const m=document.querySelector('main')||document.querySelector('h1');if(m){m.setAttribute('tabindex','-1');m.focus();m.scrollIntoView();}}}>Skip to content</a><NativeBridge/><PageTransitionOverlay/>{!isNativeApp&&<AppBanner/>}{!dashboardRoute&&<AnnouncementBar/>}{!dashboardRoute&&<Navbar/>}{!dashboardRoute&&location.pathname==='/'&&<WelcomeBanner/>}<div className="route-transition" key={`${location.pathname}${location.search}`}><Suspense fallback={<div className="route-loading" role="status" aria-live="polite"><span className="route-spinner" aria-hidden="true" /><span className="sr-only">Loading…</span></div>}><Routes location={location}><Route path="/" element={<Home/>}/><Route path="/services" element={<Services/>}/><Route path="/about" element={<About/>}/><Route path="/contact" element={<Contact/>}/><Route path="/blog" element={<Blog/>}/><Route path="/blog/:slug" element={<BlogPost/>}/><Route path="/plumbers/:id" element={<PlumberProfile/>}/><Route path="/book-plumber" element={<BookPlumber/>}/><Route path="/plumber/:service/:city" element={<ServiceCity/>}/><Route path="/app" element={<AppDownload/>}/><Route path="/login" element={<LoginRegister/>}/><Route path="/terms" element={<Terms/>}/><Route path="/privacy" element={<Privacy/>}/><Route path="/legal" element={<Legal/>}/><Route path="/cancellation-policy" element={<CancellationPolicy/>}/><Route path="/customer-dashboard" element={<ProtectedRoute roles={['customer']}><CustomerDashboard/></ProtectedRoute>}/><Route path="/plumber-dashboard" element={<ProtectedRoute roles={['plumber']}><PlumberDashboard/></ProtectedRoute>}/><Route path="/admin-dashboard" element={<ProtectedRoute roles={['admin']}><AdminDashboard/></ProtectedRoute>}/></Routes></Suspense></div>{!dashboardRoute&&location.pathname!=='/login'&&<Footer/>}</>}
function App(){return <Router><SettingsProvider><ConfirmProvider><Layout/></ConfirmProvider></SettingsProvider></Router>}
export default App;
