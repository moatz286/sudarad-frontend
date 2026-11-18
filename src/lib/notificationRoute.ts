import api from '../api/axios';
import type { Notification } from '../types';

export const CONSULTATION_NOTIFICATION_TYPES = [
  'CONSULTATION_REQUEST',
  'CONSULTATION_RESPONSE',
  'CONSULTATION_MESSAGE',
] as const;

/** The consultation page for one consultation (chat + case + actions). */
export const consultationRoute = (consultationId: string): string =>
  `/radiologist/consultations/${encodeURIComponent(consultationId)}`;

/**
 * Where tapping a notification should take the user, or `null` when the
 * notification has no destination (it then stays a plain, non-clickable row).
 * Only CONSULTATION_* notifications are routed for now, and the route is built
 * from `data.consultationId` rather than trusting a server-sent path.
 */
export const getNotificationPath = (n: Pick<Notification, 'type' | 'data'>): string | null => {
  if (!(CONSULTATION_NOTIFICATION_TYPES as readonly string[]).includes(n.type)) return null;
  const id = n.data?.consultationId;
  return typeof id === 'string' && id.length > 0 ? consultationRoute(id) : null;
};

/**
 * Marks every unread notification about this consultation as read. Called when
 * the consultation page opens, so the bell/inbox clear no matter how the user
 * got there (notification list, push tap, dashboard button, pasted link).
 * Best-effort: failures are swallowed — a stale unread badge must never get in
 * the way of opening the chat.
 *
 * @returns the number of notifications marked read.
 */
export const markConsultationNotificationsRead = async (consultationId: string): Promise<number> => {
  try {
    const res = await api.get('/notifications', { params: { unreadOnly: 'true' } });
    const list: Notification[] = res.data?.data ?? res.data ?? [];
    const matching = (Array.isArray(list) ? list : []).filter(
      (n) =>
        !n.isRead &&
        (CONSULTATION_NOTIFICATION_TYPES as readonly string[]).includes(n.type) &&
        n.data?.consultationId === consultationId,
    );
    const results = await Promise.allSettled(matching.map((n) => api.patch(`/notifications/${n.id}/read`)));
    return results.filter((r) => r.status === 'fulfilled').length;
  } catch {
    return 0;
  }
};
