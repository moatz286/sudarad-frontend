import { useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import api from '../api/axios';
import type { Notification as SudaradNotification } from '../types';

const POLL_MS        = 30_000;
const START_DELAY_MS = 3_000; // let auth header settle before first poll
const SEEN_KEY       = 'sudarad_notif_last_seen';

function showNative(title: string, body: string) {
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(title, {
      body,
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      tag: `sudarad-poll-${Date.now()}`,
    });
  }
}

/**
 * Polls `/notifications?unreadOnly=true` every {@link POLL_MS} while `userId` is set,
 * and surfaces any notification newer than the last one seen as both a native
 * browser Notification and a toast.
 *
 * The "last seen" timestamp is persisted to localStorage (`SEEN_KEY`) so a page
 * refresh doesn't re-alert on notifications already shown. The first poll is
 * delayed by {@link START_DELAY_MS} to give the axios instance time to pick up
 * the Authorization header after login; each poll also bails out early if that
 * header still isn't set. 401s are swallowed here since the axios interceptor
 * already handles them (e.g. redirecting to login); any other request error is
 * silently dropped so a flaky poll never surfaces an error toast.
 *
 * @param userId - Enables/disables polling; passing `undefined` (logged out) stops it.
 */
export function useNotificationPoller(userId: string | undefined) {
  const lastSeenRef  = useRef<string>(localStorage.getItem(SEEN_KEY) ?? new Date(0).toISOString());
  const intervalRef  = useRef<ReturnType<typeof setInterval>>(undefined);
  const startRef     = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!userId) return;

    const poll = async () => {
      // Guard: skip if the axios auth header hasn't been set yet
      if (!api.defaults.headers.common['Authorization']) return;

      try {
        const res = await api.get('/notifications', { params: { unreadOnly: 'true' } });
        const notifications: SudaradNotification[] = res.data?.data ?? res.data ?? [];

        const newOnes = notifications.filter(
          (n) => new Date(n.createdAt) > new Date(lastSeenRef.current),
        );
        if (newOnes.length === 0) return;

        const newest = newOnes.reduce((a, b) =>
          new Date(a.createdAt) > new Date(b.createdAt) ? a : b,
        );
        lastSeenRef.current = newest.createdAt;
        localStorage.setItem(SEEN_KEY, newest.createdAt);

        showNative(newest.title, newest.message);
        toast.info(
          newest.message ? `${newest.title}: ${newest.message}` : newest.title,
          { autoClose: 7000 },
        );
      } catch {
        // 401s are handled by the axios interceptor; other errors silently dropped
      }
    };

    // Delay the first poll so the Authorization header is guaranteed settled
    startRef.current = setTimeout(() => {
      poll();
      intervalRef.current = setInterval(poll, POLL_MS);
    }, START_DELAY_MS);

    return () => {
      clearTimeout(startRef.current);
      clearInterval(intervalRef.current);
    };
  }, [userId]);
}
