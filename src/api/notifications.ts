// src/api/notifications.ts
import api from './axios';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  data?: any;
  createdAt: string;
}

const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;

  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }

  return payload as T;
};

export const getNotifications = async (unreadOnly?: boolean): Promise<Notification[]> => {
  const response = await api.get('/notifications', { params: { unreadOnly } });
  return extractData<Notification[]>(response);
};

export const getUnreadCount = async (): Promise<number> => {
  const response = await api.get('/notifications/unread-count');
  return extractData<number>(response);
};

export const markAsRead = async (id: string): Promise<Notification> => {
  const response = await api.patch(`/notifications/${id}/read`);
  return extractData<Notification>(response);
};

export const markAllAsRead = async (): Promise<void> => {
  await api.patch('/notifications/read-all');
};

export const deleteNotification = async (id: string): Promise<void> => {
  await api.delete(`/notifications/${id}`);
};