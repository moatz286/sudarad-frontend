import { useEffect, useRef, useCallback } from 'react';
import { getToken, onMessage } from 'firebase/messaging';
import { toast } from 'react-toastify';
import { messaging } from '../lib/firebase';
import { playNotificationSound } from '../lib/notificationSound';
import api from '../api/axios';

const VAPID_KEY = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim() || undefined;
const STORAGE_KEY = 'fcm_token_registered';

/** Only same-origin, in-app paths are ever navigated to from a push payload. */
function safeInAppPath(value: string | undefined): string | undefined {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : undefined;
}

/** Show a toast AND a native browser Notification (works even when tab is not focused). */
function showAlert(title: string, body: string, url?: string) {
  playNotificationSound();
  toast.info(body ? `${title}: ${body}` : title, { autoClose: 7000 });

  // Native browser notification — shows even if user is on another tab
  if ('Notification' in window && Notification.permission === 'granted') {
    const n = new Notification(title, {
      body,
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      tag: `sudarad-${Date.now()}`,
    });
    if (url) n.onclick = () => { window.focus(); window.location.href = url; };
  }
}

async function registerFCMToken() {
  if (!messaging) {
    console.warn('[FCM] messaging not available — token registration skipped');
    return;
  }
  try {
    const swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: swReg,
    });
    if (!token) {
      console.warn('[FCM] No token returned — VITE_FIREBASE_VAPID_KEY may be missing from build secrets');
      return;
    }
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === token) return;
    await api.post('/notifications/fcm-token', { token });
    localStorage.setItem(STORAGE_KEY, token);
  } catch (err) {
    console.warn('[FCM] Token registration failed:', err);
  }
}

/**
 * Wires up Firebase Cloud Messaging (FCM) push notifications: registers the
 * service worker + FCM token with the backend (`POST /notifications/fcm-token`)
 * once permission is granted, and shows an alert (toast + native
 * `Notification`, so it's visible even on a background tab) for any message
 * received while the tab is in the foreground.
 *
 * Token registration is deduped via a `fcm_token_registered` localStorage flag
 * so the same token isn't POSTed repeatedly across mounts/reloads — it's only
 * re-sent if the token value itself changes. If `Notification` permission is
 * already `granted` on mount, registration happens automatically; otherwise
 * nothing is registered until {@link requestPermission} is called (e.g. from a
 * settings toggle) and the user accepts the browser's permission prompt.
 *
 * @param userId - Gates the auto-registration effect; `undefined` (logged out) skips it.
 * @returns `requestPermission`, which prompts for Notification permission and,
 * if granted, registers the FCM token; resolves `true` iff granted.
 */
export function useFCMToken(userId: string | undefined) {
  const registered = useRef(false);

  // Re-register on mount if permission already granted
  useEffect(() => {
    if (!userId || registered.current) return;
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    registered.current = true;
    localStorage.removeItem(STORAGE_KEY);
    registerFCMToken();
  }, [userId]);

  // Foreground push handler — fires when the app tab is in focus
  useEffect(() => {
    if (!messaging) return;
    const unsub = onMessage(messaging, (payload) => {
      const title = payload.notification?.title ?? 'Sudarad';
      const body  = payload.notification?.body  ?? '';
      // The backend puts the in-app route in data.path (data.url is the older name).
      const url   = safeInAppPath(payload.data?.path ?? payload.data?.url);
      showAlert(title, body, url);
    });
    return unsub;
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!('Notification' in window)) return false;
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') return false;
      await registerFCMToken();
      return true;
    } catch (err) {
      console.warn('[FCM] Permission request failed:', err);
      return false;
    }
  }, []);

  return { requestPermission };
}
