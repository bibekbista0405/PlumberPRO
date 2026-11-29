// Capacitor injects window.Capacitor into the Android WebView. Reading it from
// the window (instead of importing @capacitor/core) keeps the web build free of
// native dependencies; on the normal website this is simply false.
export const isNativeApp = typeof window !== 'undefined'
  && !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());

export const nativePlugin = (name) => (isNativeApp ? window.Capacitor?.Plugins?.[name] : undefined);
