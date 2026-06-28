import { useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import api from '../api/axios';

const POLL_MS = 30_000;
const SEEN_KEY = 'sudarad_notif_last_seen';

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

export function useNotificationPoller(userId: string | undefined) {
  const lastSeenRef = useRef<string>(localStorage.getItem(SEEN_KEY) ?? new Date(0).toISOString());

  useEffect(() => {
    if (!userId) return;

    const poll = async () => {
      try {
        const res = await api.get('/notifications', { params: { unreadOnly: 'true' } });
        const notifications: any[] = res.data?.data ?? res.data ?? [];

        // Only surface notifications newer than what we last processed
        const newOnes = notifications.filter(
          (n) => new Date(n.createdAt) > new Date(lastSeenRef.current),
        );

        if (newOnes.length > 0) {
          // Update the marker to the newest notification's timestamp
          const newest = newOnes.reduce((a, b) =>
            new Date(a.createdAt) > new Date(b.createdAt) ? a : b,
          );
          lastSeenRef.current = newest.createdAt;
          localStorage.setItem(SEEN_KEY, newest.createdAt);

          // Show the most recent one as a native + toast alert
          showNative(newest.title, newest.message);
          toast.info(
            <div>
              <p className="font-semibold text-sm">{newest.title}</p>
              {newest.message && (
                <p className="text-xs text-slate-500 mt-0.5">{newest.message}</p>
              )}
            </div>,
            { autoClose: 7000 },
          );
        }
      } catch {
        // silent — don't spam console on every failed poll
      }
    };

    // Run immediately, then on interval
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => clearInterval(id);
  }, [userId]);
}
