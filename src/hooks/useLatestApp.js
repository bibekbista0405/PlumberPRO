import { useEffect, useState } from 'react';
import { fetchLatestApp } from '../utils/appLink';

// { loading, info } - info.available is false when no release has been uploaded or the lookup failed.
export function useLatestApp() {
  const [state, setState] = useState({ loading: true, info: null });
  useEffect(() => {
    let live = true;
    fetchLatestApp().then((info) => { if (live) setState({ loading: false, info }); });
    return () => { live = false; };
  }, []);
  return state;
}
