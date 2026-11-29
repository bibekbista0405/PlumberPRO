import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { isNativeApp, nativePlugin } from '../utils/native';

// Android integration: marks <html> so native-only CSS applies and maps the
// hardware/gesture Back button to in-app history, exiting only from a root page.
const ROOT_PATHS = ['/', '/login', '/customer-dashboard', '/plumber-dashboard', '/admin-dashboard'];

function NativeBridge() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isNativeApp) return undefined;
    document.documentElement.classList.add('native-app');
    return () => document.documentElement.classList.remove('native-app');
  }, []);

  useEffect(() => {
    const App = nativePlugin('App');
    if (!App || typeof App.addListener !== 'function') return undefined;
    const atRoot = ROOT_PATHS.includes(location.pathname);
    let handle;
    Promise.resolve(App.addListener('backButton', () => {
      if (!atRoot) navigate(-1);
      else if (typeof App.exitApp === 'function') App.exitApp();
    })).then((h) => { handle = h; }).catch(() => {});
    return () => { if (handle && typeof handle.remove === 'function') handle.remove(); };
  }, [location.pathname, navigate]);

  return null;
}

export default NativeBridge;
