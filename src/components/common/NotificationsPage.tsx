import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';
import {
  Bell,
  Clock,
  AlertTriangle,
  DollarSign,
  FileText,
  UserPlus,
  MessageSquare,
  Trash2,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'react-toastify';
import api from '../../api/axios';
import { format } from '../../lib/dateTime';
import { dateFnsLocale } from '../../lib/formatters';
import type { Notification } from '../../types';
import Button from '../common/Button';
import { getNotificationPath } from '../../lib/notificationRoute';

// Deleting is fired one id per request (no bulk endpoint) — chunking keeps
// concurrent requests well under the backend's 100-req/60s rate limit, which
// a plain Promise.all over a large selection would otherwise trip.
const DELETE_CHUNK_SIZE = 10;
const PAGE_SIZE = 20;

/**
 * Full notification inbox: list with read/unread filter, multi-select bulk
 * delete, and mark-all-read. Bulk deletes are chunked ({@link DELETE_CHUNK_SIZE})
 * into batches of concurrent requests since there's no bulk-delete endpoint,
 * keeping the request rate under the backend's per-minute limit.
 */
const NotificationsPage: React.FC = () => {
  const { t, i18n } = useTranslation(['notifications', 'common']);
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [page, setPage] = useState(0);
  const [meta, setMeta] = useState({ total: 0, totalPages: 0 });
  // Fetched independently of the current page/filter via the dedicated
  // count endpoint — the visible page's own unread count would otherwise be
  // wrong (only reflecting whichever 20 notifications happen to be showing).
  const [globalUnreadCount, setGlobalUnreadCount] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmDeleteIds, setConfirmDeleteIds] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteProgress, setDeleteProgress] = useState(0);

  useEffect(() => {
    fetchNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, page]);

  useEffect(() => {
    fetchUnreadCount();
  }, []);

  // A filter change starts back at page 0 — a stale page number from a
  // wider result set could otherwise land past the end of a narrower one.
  useEffect(() => {
    setPage(0);
  }, [filter]);

  const fetchUnreadCount = async () => {
    try {
      const response = await api.get('/notifications/unread-count');
      setGlobalUnreadCount(response.data?.data ?? 0);
    } catch (error) {
      console.error('Failed to fetch unread count:', error);
    }
  };

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const response = await api.get('/notifications', {
        params: { unreadOnly: filter === 'unread', page: page + 1, limit: PAGE_SIZE },
      });
      const data = response.data?.data || [];
      setNotifications(Array.isArray(data) ? data : []);
      setMeta(response.data?.meta ?? { total: data.length, totalPages: 1 });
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
      fetchUnreadCount();
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  };

  // Clicking a notification that has a destination (consultations) opens it and
  // marks it read; the destination page also clears its own unread notifications.
  const openNotification = (notification: Notification) => {
    const path = getNotificationPath(notification);
    if (!path) return;
    if (!notification.isRead) void markAsRead(notification.id);
    navigate(path);
  };

  const markAllAsRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setGlobalUnreadCount(0);
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    }
  };

  const requestDelete = (ids: string[]) => setConfirmDeleteIds(ids);

  const confirmDelete = async () => {
    if (!confirmDeleteIds) return;
    setDeleting(true);
    setDeleteProgress(0);
    const deletedIds: string[] = [];
    let failedCount = 0;
    try {
      for (let i = 0; i < confirmDeleteIds.length; i += DELETE_CHUNK_SIZE) {
        const chunk = confirmDeleteIds.slice(i, i + DELETE_CHUNK_SIZE);
        const results = await Promise.allSettled(chunk.map((id) => api.delete(`/notifications/${id}`)));
        results.forEach((result, idx) => {
          if (result.status === 'fulfilled') {
            deletedIds.push(chunk[idx]);
          } else {
            failedCount += 1;
            console.error('Failed to delete notification:', chunk[idx], result.reason);
          }
        });
        setDeleteProgress(i + chunk.length);
      }
    } finally {
      if (deletedIds.length > 0) {
        setNotifications((prev) => prev.filter((n) => !deletedIds.includes(n.id)));
        setSelectedIds((prev) => {
          const next = new Set(prev);
          deletedIds.forEach((id) => next.delete(id));
          return next;
        });
        // Re-fetch rather than trust the optimistic local removal above for
        // meta/counts — deleting items off the current page changes both
        // the true total and possibly the unread count.
        fetchNotifications();
        fetchUnreadCount();
      }
      setDeleting(false);
      setConfirmDeleteIds(null);
      if (failedCount > 0) {
        toast.error(t('notifications:deleteFailedCount', { count: failedCount }), { position: 'top-center' });
      }
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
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
      case 'CONSULTATION_REQUEST':
      case 'CONSULTATION_RESPONSE':
      case 'CONSULTATION_MESSAGE':
        return <MessageSquare className="text-blue-500" size={20} />;
      default:
        return <Bell className="text-secondary-500" size={20} />;
    }
  };

  // Filtering/pagination happen server-side now — `notifications` is already
  // just the current page for the current filter.
  const allSelected =
    notifications.length > 0 && notifications.every((n) => selectedIds.has(n.id));
  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? new Set() : new Set(notifications.map((n) => n.id)));
  };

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
          {selectedIds.size > 0 ? (
            <Button variant="secondary"
              onClick={() => requestDelete(Array.from(selectedIds))}
              className="inline-flex items-center gap-2 text-red-600 hover:bg-red-50"
            >
              <Trash2 size={16} />
              {t('notifications:deleteSelected', { count: selectedIds.size })}
            </Button>
          ) : (
            globalUnreadCount > 0 && (
              <Button variant="secondary"
                onClick={markAllAsRead}
                className="inline-flex items-center gap-2"
              >
                <CheckCheck size={16} />
                {t('notifications:markAllAsRead')}
              </Button>
            )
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
          {filter === 'all' ? t('notifications:tabs.all', { count: meta.total }) : t('notifications:tabs.allPlain')}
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
          {t('notifications:tabs.unread', { count: globalUnreadCount })}
        </Button>
      </div>

      {/* Notifications List */}
      {notifications.length > 0 && (
        <label className="flex items-center gap-2 text-sm text-secondary-500 cursor-pointer select-none">
          <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} />
          {selectedIds.size > 0
            ? t('notifications:selectedCount', { count: selectedIds.size })
            : t('notifications:selectAll')}
        </label>
      )}
      <div className="space-y-3">
        {notifications.length === 0 ? (
          <div className="card p-12 text-center">
            <Bell size={48} className="mx-auto mb-4 text-secondary-300" />
            <p className="text-secondary-500">{t('notifications:emptyTitle')}</p>
          </div>
        ) : (
          notifications.map((notification) => {
            const path = getNotificationPath(notification);
            return (
            <div
              key={notification.id}
              className={cn(
                'card p-5 transition-all hover:shadow-md',
                !notification.isRead ? 'border-s-4 border-s-blue-500' : '',
                path ? 'cursor-pointer' : ''
              )}
              {...(path
                ? {
                    role: 'link',
                    tabIndex: 0,
                    onClick: () => openNotification(notification),
                    onKeyDown: (e: React.KeyboardEvent) => {
                      if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        openNotification(notification);
                      }
                    },
                  }
                : {})}
            >
              <div className="flex items-start gap-4">
                <input
                  type="checkbox"
                  checked={selectedIds.has(notification.id)}
                  onChange={() => toggleSelect(notification.id)}
                  onClick={(e) => e.stopPropagation()}
                  className="mt-3 shrink-0"
                  aria-label={t('notifications:selectOne')}
                />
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
                        onClick={(e) => {
                          e.stopPropagation();
                          requestDelete([notification.id]);
                        }}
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
                      onClick={(e) => {
                        e.stopPropagation();
                        markAsRead(notification.id);
                      }}
                      className="mt-3 text-xs text-blue-600 hover:text-blue-400"
                    >
                      {t('notifications:markAsRead')}
                    </Button>
                  )}
                  {path && (
                    <span className="mt-3 ms-3 inline-block text-xs font-medium text-blue-600">
                      {t('notifications:openConsultation')} →
                    </span>
                  )}
                </div>
              </div>
            </div>
            );
          })
        )}
      </div>

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="ghost"
            icon
            size="md"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="rounded-lg"
          >
            <ChevronLeft size={18} />
          </Button>
          <span className="px-4 py-2 bg-secondary-100 rounded-lg text-sm">
            {t('notifications:pageOf', { current: page + 1, total: meta.totalPages })}
          </span>
          <Button
            variant="ghost"
            icon
            size="md"
            onClick={() => setPage((p) => p + 1)}
            disabled={page + 1 >= meta.totalPages}
            className="rounded-lg"
          >
            <ChevronRight size={18} />
          </Button>
        </div>
      )}

      <AnimatePresence>
        {confirmDeleteIds && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => !deleting && setConfirmDeleteIds(null)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-slate-100 rounded-3xl max-w-sm w-full p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="rounded-xl bg-red-100 p-2.5 text-red-600 shrink-0">
                  <Trash2 size={20} />
                </div>
                <h2 className="text-base font-semibold text-secondary-900">
                  {t('notifications:confirmDeleteTitle', { count: confirmDeleteIds.length })}
                </h2>
              </div>
              <p className="text-sm text-secondary-500 mb-6">{t('notifications:confirmDeleteMessage')}</p>
              <div className="flex gap-3">
                <Button
                  variant="ghost"
                  onClick={() => setConfirmDeleteIds(null)}
                  disabled={deleting}
                  className="flex-1 border border-secondary-200 py-2.5 text-sm text-secondary-700 hover:bg-secondary-50"
                >
                  {t('common:actions.cancel')}
                </Button>
                <Button
                  variant="destructive"
                  onClick={confirmDelete}
                  disabled={deleting}
                  className="flex-1 py-2.5 text-sm"
                >
                  {deleting ? (
                    <span className="inline-flex items-center justify-center gap-2">
                      <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      {confirmDeleteIds.length > DELETE_CHUNK_SIZE && (
                        <span>{deleteProgress}/{confirmDeleteIds.length}</span>
                      )}
                    </span>
                  ) : (
                    t('common:actions.delete')
                  )}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default NotificationsPage;