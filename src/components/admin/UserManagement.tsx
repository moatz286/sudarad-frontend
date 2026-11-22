import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../common/ConfirmDialog';
import { cn } from '../../lib/utils';
import {
  Search,
  RefreshCw,
  Eye,
  UserCheck,
  UserX,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Mail,
  Calendar,
} from 'lucide-react';
import api from '../../api/axios';
import { format } from '../../lib/dateTime';
import { dateFnsLocale } from '../../lib/formatters';
import Button from '../common/Button';

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
}

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 400;

/** System-admin listing of all platform users with search, role filtering, and activate/deactivate actions. */
const UserManagement: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const { confirm, confirmDialog } = useConfirm();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [meta, setMeta] = useState({ total: 0, totalPages: 0 });
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const [filterRole, setFilterRole] = useState<string>('all');

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/users', {
        params: {
          page: page + 1,
          limit: PAGE_SIZE,
          search: searchTerm || undefined,
          role: filterRole !== 'all' ? filterRole : undefined,
        },
      });
      const usersData = response.data?.data || [];
      setUsers(Array.isArray(usersData) ? usersData : []);
      setMeta(response.data?.meta ?? { total: usersData.length, totalPages: 1 });
    } catch (error) {
      console.error('Failed to fetch users:', error);
      setError(t('admin:userManagement.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t, page, searchTerm, filterRole]);

  // Debounced so typing in the search box doesn't fire a request per keystroke.
  useEffect(() => {
    const timeout = setTimeout(fetchUsers, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [fetchUsers]);

  // A search/role change starts back at page 0 — a stale page number from a
  // wider result set could otherwise land past the end of a narrower one.
  useEffect(() => {
    setPage(0);
  }, [searchTerm, filterRole]);

  const handleToggleUserStatus = async (userId: string, currentStatus: boolean) => {
    const target = users.find(u => u.id === userId);
    const key = currentStatus ? 'deactivateUser' : 'reactivateUser';
    const ok = await confirm({
      title: t(`common:confirm.${key}.title`),
      message: t(`common:confirm.${key}.body`, { name: target ? `${target.firstName} ${target.lastName}` : '' }),
      confirmLabel: t(`common:confirm.${key}.action`),
      tone: currentStatus ? 'danger' : 'primary',
    });
    if (!ok) return;
    try {
      await api.patch(`/users/${userId}`, { isActive: !currentStatus });
      setUsers(prevUsers =>
        prevUsers.map(user =>
          user.id === userId ? { ...user, isActive: !currentStatus } : user
        )
      );
    } catch (error) {
      console.error('Failed to toggle user status:', error);
      setError(t('admin:userManagement.updateError'));
    }
  };

  const getRoleLabel = (role: string) => {
    const labels: Record<string, string> = {
      SYSTEM_ADMIN: t('admin:userManagement.roles.systemAdmin'),
      MEDICAL_CENTER_ADMIN: t('admin:userManagement.roles.centerAdmin'),
      RADIOLOGIST: t('admin:userManagement.roles.radiologist'),
    };
    return labels[role] ?? role.replace('_', ' ');
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'SYSTEM_ADMIN':
        return 'badge-error';
      case 'MEDICAL_CENTER_ADMIN':
        return 'badge-info';
      case 'RADIOLOGIST':
        return 'badge-success';
      default:
        return 'badge-warning';
    }
  };

  const paginatedUsers = users;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      {confirmDialog}
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">{t('admin:userManagement.title')}</h1>
          <p className="text-secondary-500 mt-1">{t('admin:userManagement.subtitle')}</p>
        </div>
        <Button variant="ghost" icon size="md" onClick={fetchUsers}>
          <RefreshCw size={20} className="text-secondary-600" />
        </Button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute start-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={20} />
            <input
              type="text"
              placeholder={t('admin:userManagement.searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full ps-10 pe-4 py-2 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
          <select
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
            className="px-4 py-2 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-100"
          >
            <option value="all">{t('admin:userManagement.allRoles')}</option>
            <option value="SYSTEM_ADMIN">{t('admin:userManagement.roles.systemAdmin')}</option>
            <option value="MEDICAL_CENTER_ADMIN">{t('admin:userManagement.roles.centerAdmin')}</option>
            <option value="RADIOLOGIST">{t('admin:userManagement.roles.radiologist')}</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="card overflow-hidden">
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full">
            <thead className="table-header">
              <tr>
                <th className="px-6 py-4 text-start">{t('admin:userManagement.table.user')}</th>
                <th className="px-6 py-4 text-start">{t('admin:userManagement.table.email')}</th>
                <th className="px-6 py-4 text-start">{t('admin:userManagement.table.role')}</th>
                <th className="px-6 py-4 text-start">{t('admin:userManagement.table.status')}</th>
                <th className="px-6 py-4 text-start">{t('admin:userManagement.table.joined')}</th>
                <th className="px-6 py-4 text-end">{t('admin:userManagement.table.actions')}</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence>
                {paginatedUsers.map((user, index) => (
                  <motion.tr
                    key={user.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="table-row"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-linear-to-br from-blue-500 to-blue-800 flex items-center justify-center text-white font-semibold">
                          {user.firstName[0]}{user.lastName[0]}
                        </div>
                        <div>
                          <p className="font-medium text-secondary-900">
                            {user.firstName} {user.lastName}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Mail size={16} className="text-secondary-400" />
                        <span className="text-secondary-600">{user.email}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn("badge", getRoleBadgeColor(user.role))}>
                        {getRoleLabel(user.role)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "badge",
                        user.isActive ? "badge-success" : "badge-error"
                      )}>
                        {user.isActive ? t('admin:userManagement.active') : t('admin:userManagement.inactive')}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Calendar size={16} className="text-secondary-400" />
                        <span className="text-secondary-600">
                          {format(new Date(user.createdAt), 'MMM dd, yyyy', { locale: dateFnsLocale() })}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          icon
                          size="md"
                          onClick={() => setSelectedUser(user)}
                          className="rounded-lg"
                        >
                          <Eye size={18} className="text-secondary-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          icon
                          size="md"
                          onClick={() => handleToggleUserStatus(user.id, user.isActive)}
                          className={cn(
                            "rounded-lg",
                            user.isActive
                              ? "hover:bg-red-50 text-red-600"
                              : "hover:bg-green-50 text-green-600"
                          )}
                        >
                          {user.isActive ? <UserX size={18} /> : <UserCheck size={18} />}
                        </Button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-slate-50 sm:hidden">
          <AnimatePresence>
            {paginatedUsers.map((user, index) => (
              <motion.div
                key={user.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ delay: index * 0.05 }}
                className="space-y-2 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="w-10 h-10 shrink-0 rounded-full bg-linear-to-br from-blue-500 to-blue-800 flex items-center justify-center text-white font-semibold">
                      {user.firstName[0]}{user.lastName[0]}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-secondary-900">
                        {user.firstName} {user.lastName}
                      </p>
                      <p className="truncate text-xs text-secondary-500">{user.email}</p>
                    </div>
                  </div>
                  <span className={cn(
                    "badge shrink-0",
                    user.isActive ? "badge-success" : "badge-error"
                  )}>
                    {user.isActive ? t('admin:userManagement.active') : t('admin:userManagement.inactive')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className={cn("badge", getRoleBadgeColor(user.role))}>
                    {getRoleLabel(user.role)}
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      variant="ghost"
                      icon
                      size="md"
                      onClick={() => setSelectedUser(user)}
                      className="rounded-lg"
                    >
                      <Eye size={18} className="text-secondary-600" />
                    </Button>
                    <Button
                      variant="ghost"
                      icon
                      size="md"
                      onClick={() => handleToggleUserStatus(user.id, user.isActive)}
                      className={cn(
                        "rounded-lg",
                        user.isActive
                          ? "hover:bg-red-50 text-red-600"
                          : "hover:bg-green-50 text-green-600"
                      )}
                    >
                      {user.isActive ? <UserX size={18} /> : <UserCheck size={18} />}
                    </Button>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-secondary-500">
                  <Calendar size={14} className="text-secondary-400" />
                  <span>{t('admin:userManagement.joinedOn', { date: format(new Date(user.createdAt), 'MMM dd, yyyy', { locale: dateFnsLocale() }) })}</span>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-secondary-100">
          <p className="text-sm text-secondary-500">
            {t('admin:userManagement.showingRange', {
              from: meta.total === 0 ? 0 : page * PAGE_SIZE + 1,
              to: Math.min((page + 1) * PAGE_SIZE, meta.total),
              count: meta.total,
            })}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              icon
              size="md"
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="rounded-lg"
            >
              <ChevronLeft size={20} />
            </Button>
            <span className="px-4 py-2 bg-secondary-100 rounded-lg text-sm">
              {t('admin:userManagement.pageOf', { current: page + 1, total: meta.totalPages })}
            </span>
            <Button
              variant="ghost"
              icon
              size="md"
              onClick={() => setPage(p => p + 1)}
              disabled={page + 1 >= meta.totalPages}
              className="rounded-lg"
            >
              <ChevronRight size={20} />
            </Button>
          </div>
        </div>
      </div>

      {/* User Details Modal */}
      <AnimatePresence>
        {selectedUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => setSelectedUser(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-100 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold text-secondary-900">{t('admin:userManagement.details.title')}</h2>
                  <Button variant="ghost" icon size="md" onClick={() => setSelectedUser(null)}>
                    <MoreVertical size={20} />
                  </Button>
                </div>

                <div className="space-y-6">
                  {/* User Header */}
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-full bg-linear-to-br from-blue-500 to-blue-800 flex items-center justify-center text-white text-2xl font-bold">
                      {selectedUser.firstName[0]}{selectedUser.lastName[0]}
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-secondary-900">
                        {selectedUser.firstName} {selectedUser.lastName}
                      </h3>
                      <p className="text-secondary-500">{selectedUser.email}</p>
                    </div>
                  </div>

                  {/* Details Grid */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-secondary-50 rounded-xl">
                      <p className="text-sm text-secondary-500 mb-1">{t('admin:userManagement.table.role')}</p>
                      <span className={cn("badge", getRoleBadgeColor(selectedUser.role))}>
                        {getRoleLabel(selectedUser.role)}
                      </span>
                    </div>
                    <div className="p-4 bg-secondary-50 rounded-xl">
                      <p className="text-sm text-secondary-500 mb-1">{t('admin:userManagement.table.status')}</p>
                      <span className={cn(
                        "badge",
                        selectedUser.isActive ? "badge-success" : "badge-error"
                      )}>
                        {selectedUser.isActive ? t('admin:userManagement.active') : t('admin:userManagement.inactive')}
                      </span>
                    </div>
                    <div className="p-4 bg-secondary-50 rounded-xl">
                      <p className="text-sm text-secondary-500 mb-1">{t('admin:userManagement.table.joined')}</p>
                      <p className="font-medium">
                        {format(new Date(selectedUser.createdAt), 'MMMM dd, yyyy', { locale: dateFnsLocale() })}
                      </p>
                    </div>
                    <div className="p-4 bg-secondary-50 rounded-xl">
                      <p className="text-sm text-secondary-500 mb-1">{t('admin:userManagement.details.lastLogin')}</p>
                      <p className="font-medium">
                        {selectedUser.lastLogin
                          ? format(new Date(selectedUser.lastLogin), 'MMMM dd, yyyy HH:mm', { locale: dateFnsLocale() })
                          : t('admin:userManagement.details.never')}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex justify-end gap-3 pt-4 border-t border-secondary-100">
                    <Button variant="secondary"
                      onClick={() => setSelectedUser(null)}
                    >
                      {t('common:actions.close')}
                    </Button>
                    <Button
                      variant={selectedUser.isActive ? 'destructive' : 'primary'}
                      onClick={() => handleToggleUserStatus(selectedUser.id, selectedUser.isActive)}
                    >
                      {selectedUser.isActive ? t('admin:userManagement.details.deactivate') : t('admin:userManagement.details.activate')}
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default UserManagement;