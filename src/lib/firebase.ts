/**
 * Initializes the shared Firebase app instance (reusing an existing one if
 * already initialized, e.g. under hot reload) and exposes the Cloud
 * Messaging (FCM) client used by `useFCMToken` for push notifications.
 * `messaging` is `null` when `getMessaging` throws (e.g. a browser without
 * push/service-worker support) — callers must check for `null` before use.
 */
import { initializeApp, getApps } from 'firebase/app';
import { getMessaging, type Messaging } from 'firebase/messaging';

// Public client-side config — same values as firebase-messaging-sw.js.
// Env vars override at build time; hardcoded values ensure FCM works when
// VITE_FIREBASE_* aren't injected (local dev, staging without GitHub secrets).
const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY             || 'AIzaSyA7-ICBCiLnXD_lGA7FNqAFzPwgGgJkgkg',
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN         || 'sudarad-6cc9f.firebaseapp.com',
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID          || 'sudarad-6cc9f',
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET      || 'sudarad-6cc9f.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '287157809879',
  appId:             import.meta.env.VITE_FIREBASE_APP_ID              || '1:287157809879:web:a8dbdc9708b149bfadb692',
  measurementId:     import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

let messaging: Messaging | null = null;
try {
  messaging = getMessaging(app);
} catch (err) {
  console.warn('[FCM] getMessaging failed (browser may not support push):', err);
}

export { app, messaging };
