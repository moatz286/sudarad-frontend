import { useEffect, useRef, useCallback } from 'react';
import { getToken, onMessage } from 'firebase/messaging';
import { toast } from 'react-toastify';
import { messaging } from '../lib/firebase';
import api from '../api/axios';

const VAPID_KEY = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim() || undefined;
const STORAGE_KEY = 'fcm_token_registered';

async function registerFCMToken() {
  if (!messaging) return;
  try {
    const swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: swReg,
    });
    if (!token) return;
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === token) return;
    await api.post('/notifications/fcm-token', { token });
    localStorage.setItem(STORAGE_KEY, token);
  } catch (err) {
    console.warn('FCM token registration failed:', err);
  }
}

export function useFCMToken(userId: string | undefined) {
  const registered = useRef(false);

  // If permission already granted on a previous visit, re-register silently
  useEffect(() => {
    if (!userId || registered.current) return;
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    registered.current = true;
    localStorage.removeItem(STORAGE_KEY);
    registerFCMToken();
  }, [userId]);

  // Foreground message handler
  useEffect(() => {
    if (!messaging) return;
    const unsub = onMessage(messaging, (payload) => {
      const title = payload.notification?.title ?? 'Sudarad';
      const body  = payload.notification?.body  ?? '';
      toast.info(`${title}: ${body}`, { autoClose: 6000 });
    });
    return unsub;
  }, []);

  // Called from a user-gesture handler (button click) — always request the
  // browser permission first regardless of whether Firebase/messaging is ready.
  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!('Notification' in window)) return false;

    try {
      // This call triggers the native browser permission dialog.
      // Must NOT be gated on `messaging` — that would silently skip it.
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') return false;

      // Permission granted — now try to get the FCM push token
      await registerFCMToken();
      return true;
    } catch (err) {
      console.warn('Notification permission request failed:', err);
      return false;
    }
  }, []);

  return { requestPermission };
}
