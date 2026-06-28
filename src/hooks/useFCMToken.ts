import { useEffect, useRef, useCallback } from 'react';
import { getToken, onMessage } from 'firebase/messaging';
import { toast } from 'react-toastify';
import { messaging } from '../lib/firebase';
import api from '../api/axios';

const VAPID_KEY = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim() || undefined;
const STORAGE_KEY = 'fcm_token_registered';

/** Show a toast AND a native browser Notification (works even when tab is not focused). */
function showAlert(title: string, body: string, url?: string) {
  toast.info(
    <div>
      <p className="font-semibold text-sm">{title}</p>
      {body && <p className="text-xs text-slate-500 mt-0.5">{body}</p>}
    </div>,
    { autoClose: 7000 },
  );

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
      console.warn('[FCM] No token returned — check VAPID key / Firebase project settings');
      return;
    }
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === token) return;
    await api.post('/notifications/fcm-token', { token });
    localStorage.setItem(STORAGE_KEY, token);
    console.log('[FCM] Token registered');
  } catch (err) {
    console.warn('[FCM] Token registration failed:', err);
  }
}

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
      const url   = (payload.data as any)?.url;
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
