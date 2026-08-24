import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';
import {
  Bell,
  Clock,
  AlertTriangle,
  DollarSign,
  FileText,
  UserPlus,
  Trash2,
  CheckCheck,
} from 'lucide-react';
// ✅ FIX: Removed unused imports: MessageSquare, CheckCircle2, X
import api from '../../api/axios';
import { format } from 'date-fns';
import { dateFnsLocale } from '../../lib/formatters';
import type { Notification } from '../../types';
import Button from '../common/Button';

const NotificationsPage: React.FC = () => {
  const { t, i18n } = useTranslation(['notifications', 'common']);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      const response = await api.get('/notifications');
      const data = response.data?.data || response.data || [];
      setNotifications(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (error) {
      console.error('Failed to delete notification:', error);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'STUDY_CLAIMED':
        return <UserPlus className="text-blue-500" size={20} />;
      case 'REPORT_SUBMITTED':
        return <FileText className="text-green-500" size={20} />;
      case 'DEADLINE_WARNING':
      case 'CRITICAL':
        return <AlertTriangle className="text-amber-500" size={20} />;
      case 'PAYMENT':
        return <DollarSign className="text-green-500" size={20} />;
      default:
        return <Bell className="text-secondary-500" size={20} />;
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const filteredNotifications =
    filter === 'all' ? notifications : notifications.filter((n) => !n.isRead);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">{t('common:layout.notificationsAria')}</h1>
          <p className="mt-1 text-secondary-500">{t('notifications:subtitle')}</p>
        </div>
        <div className="flex items-center gap-3">
          {unreadCount > 0 && (
            <Button variant="secondary"
              onClick={markAllAsRead}
              className="inline-flex items-center gap-2"
            >
              <CheckCheck size={16} />
              {t('notifications:markAllAsRead')}
            </Button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2">
        <Button
          variant="ghost"
          onClick={() => setFilter('all')}
          className={cn(
            filter === 'all'
              ? 'bg-blue-600 text-white hover:bg-blue-600'
              : 'bg-secondary-100 text-secondary-600 hover:bg-secondary-200'
          )}
        >
          {t('notifications:tabs.all', { count: notifications.length })}
        </Button>
        <Button
          variant="ghost"
          onClick={() => setFilter('unread')}
          className={cn(
            filter === 'unread'
              ? 'bg-blue-600 text-white hover:bg-blue-600'
              : 'bg-secondary-100 text-secondary-600 hover:bg-secondary-200'
          )}
        >
          {t('notifications:tabs.unread', { count: unreadCount })}
        </Button>
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {filteredNotifications.length === 0 ? (
          <div className="card p-12 text-center">
            <Bell size={48} className="mx-auto mb-4 text-secondary-300" />
            <p className="text-secondary-500">{t('notifications:emptyTitle')}</p>
          </div>
        ) : (
          filteredNotifications.map((notification) => (
            <div
              key={notification.id}
              className={cn(
                'card p-5 transition-all hover:shadow-md',
                !notification.isRead ? 'border-l-4 border-l-blue-500' : ''
              )}
            >
              <div className="flex items-start gap-4">
                <div className="p-2 rounded-xl bg-secondary-100">
                  {getIcon(notification.type)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-secondary-900">
                        {i18n.language === 'ar' && notification.titleAr ? notification.titleAr : notification.title}
                      </h3>
                      <p className="text-secondary-600 text-sm mt-1 break-words">
                        {i18n.language === 'ar' && notification.messageAr ? notification.messageAr : notification.message}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-xs text-secondary-400 flex items-center gap-1 whitespace-nowrap">
                        <Clock size={12} />
                        {format(new Date(notification.createdAt), 'MMM dd, HH:mm', { locale: dateFnsLocale() })}
                      </span>
                      <Button
                        variant="ghost"
                        icon
                        size="xs"
                        onClick={() => deleteNotification(notification.id)}
                        className="rounded-lg hover:bg-red-50 text-red-500"
                        title={t('notifications:deleteTitle')}
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </div>
                  {!notification.isRead && (
                    <Button
                      variant="link"
                      onClick={() => markAsRead(notification.id)}
                      className="mt-3 text-xs text-blue-600 hover:text-blue-700"
                    >
                      {t('notifications:markAsRead')}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </motion.div>
  );
};

export default NotificationsPage;