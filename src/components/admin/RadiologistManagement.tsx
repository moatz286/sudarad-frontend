import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../common/ConfirmDialog';
import { cn } from '../../lib/utils';
import {
  Search,
  RefreshCw,
  CheckCircle,
  XCircle,
  Star,
  GraduationCap,
  Calendar,
  Award,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
} from 'lucide-react';
import api from '../../api/axios';
import { format } from '../../lib/dateTime';
import { dateFnsLocale } from '../../lib/formatters';
import Button from '../common/Button';

interface Radiologist {
  id: string;
  userId: string;
  licenseNumber: string;
  certificate: string;
  specialization: string[];
  workPreference: 'PER_CASE' | 'CONTRACTED';
  specialInterests: string[];
  rating: number;
  totalReviews: number;
  slots: number;
  tier: string;
  isVerified: boolean;
  bio: string;
  profileImage?: string;
  createdAt: string;
  user: {
    firstName: string;
    lastName: string;
    email: string;
  };
}

/**
 * System-admin listing of radiologists with search and verification-status
 * filtering, used to review credentials (certificate, license) and approve
 * or reject a radiologist's account.
 */
const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 400;

const RadiologistManagement: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const { confirm, confirmDialog } = useConfirm();
  const [radiologists, setRadiologists] = useState<Radiologist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [meta, setMeta] = useState({ total: 0, totalPages: 0 });
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'verified' | 'pending'>('all');
  const [selectedRadiologist, setSelectedRadiologist] = useState<Radiologist | null>(null);

  const fetchRadiologists = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/radiologists', {
        params: {
          page: page + 1,
          limit: PAGE_SIZE,
          search: searchTerm || undefined,
          isVerified: filterStatus === 'all' ? undefined : filterStatus === 'verified',
        },
      });
      const data = response.data?.data || [];
      setRadiologists(Array.isArray(data) ? data : []);
      setMeta(response.data?.meta ?? { total: data.length, totalPages: 1 });
    } catch (error) {
      console.error('Failed to fetch radiologists:', error);
      setError(t('admin:radiologistManagement.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t, page, searchTerm, filterStatus]);

  // Debounced so typing in the search box doesn't fire a request per keystroke.
  useEffect(() => {
    const timeout = setTimeout(fetchRadiologists, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [fetchRadiologists]);

  // A search/status change starts back at page 0 — a stale page number from
  // a wider result set could otherwise land past the end of a narrower one.
  useEffect(() => {
    setPage(0);
  }, [searchTerm, filterStatus]);

  const handleVerifyRadiologist = async (radiologistId: string) => {
    const target = radiologists.find(r => r.id === radiologistId) ?? selectedRadiologist;
    const ok = await confirm({
      title: t('common:confirm.verifyRadiologist.title'),
      message: t('common:confirm.verifyRadiologist.body', { name: target ? `${target.user.firstName} ${target.user.lastName}` : '' }),
      confirmLabel: t('common:confirm.verifyRadiologist.action'),
      tone: 'primary',
    });
    if (!ok) return;
    try {
      await api.post(`/radiologists/${radiologistId}/verify`);
      setRadiologists(prev =>
        prev.map(r => r.id === radiologistId ? { ...r, isVerified: true } : r)
      );
      if (selectedRadiologist?.id === radiologistId) {
        setSelectedRadiologist({ ...selectedRadiologist, isVerified: true });
      }
    } catch (error) {
      console.error('Failed to verify radiologist:', error);
      setError(t('admin:radiologistManagement.verifyError'));
    }
  };

  const getTierColor = (tier: string) => {
    return tier === 'PERFORMANCE' ? 'badge-success' : 'badge-info';
  };

  const paginatedRadiologists = radiologists;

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
          <h1 className="text-3xl font-bold text-secondary-900">{t('admin:radiologistManagement.title')}</h1>
          <p className="text-secondary-500 mt-1">{t('admin:radiologistManagement.subtitle')}</p>
        </div>
        <Button variant="ghost" icon size="md" onClick={fetchRadiologists}>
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
              placeholder={t('admin:radiologistManagement.searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full ps-10 pe-4 py-2 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() => setFilterStatus('all')}
              className={cn(
                filterStatus === 'all'
                  ? "bg-blue-600 text-white hover:bg-blue-600"
                  : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"
              )}
            >
              {filterStatus === 'all' ? t('admin:radiologistManagement.filterAll', { count: meta.total }) : t('admin:radiologistManagement.filterAllPlain')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => setFilterStatus('verified')}
              className={cn(
                filterStatus === 'verified'
                  ? "bg-green-600 text-white hover:bg-green-600"
                  : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"
              )}
            >
              {filterStatus === 'verified' ? t('admin:radiologistManagement.filterVerified', { count: meta.total }) : t('admin:radiologistManagement.filterVerifiedPlain')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => setFilterStatus('pending')}
              className={cn(
                filterStatus === 'pending'
                  ? "bg-amber-600 text-white hover:bg-amber-600"
                  : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"
              )}
            >
              {filterStatus === 'pending' ? t('admin:radiologistManagement.filterPending', { count: meta.total }) : t('admin:radiologistManagement.filterPendingPlain')}
            </Button>
          </div>
        </div>
      </div>

      {/* Radiologists Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence>
          {paginatedRadiologists.map((rad, index) => (
            <motion.div
              key={rad.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ delay: index * 0.05 }}
              className="card p-6 hover:shadow-lg transition-all cursor-pointer"
              onClick={() => setSelectedRadiologist(rad)}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-linear-to-br from-blue-500 to-blue-800 flex items-center justify-center text-white font-bold text-lg">
                    {rad.user.firstName[0]}{rad.user.lastName[0]}
                  </div>
                  <div>
                    <h3 className="font-semibold text-secondary-900">
                      {t('admin:radiologistManagement.drName', { firstName: rad.user.firstName, lastName: rad.user.lastName })}
                    </h3>
                    <p className="text-sm text-secondary-500">{rad.user.email}</p>
                  </div>
                </div>
                {rad.isVerified ? (
                  <CheckCircle size={20} className="text-green-500" />
                ) : (
                  <XCircle size={20} className="text-amber-500" />
                )}
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm">
                  <GraduationCap size={16} className="text-secondary-400" />
                  <span className="text-secondary-600">{rad.licenseNumber}</span>
                </div>

                <div className="flex items-center gap-2">
                  <Star size={16} className="text-amber-400" />
                  <span className="text-sm font-medium">{rad.rating.toFixed(1)}</span>
                  <span className="text-sm text-secondary-500">({t('admin:radiologistManagement.reviewsCount', { count: rad.totalReviews })})</span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {rad.specialization.slice(0, 2).map((spec, i) => (
                    <span key={i} className="px-2 py-1 bg-secondary-100 text-secondary-600 rounded-lg text-xs">
                      {spec}
                    </span>
                  ))}
                  {rad.specialization.length > 2 && (
                    <span className="px-2 py-1 bg-secondary-100 text-secondary-600 rounded-lg text-xs">
                      +{rad.specialization.length - 2}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-secondary-100">
                  <span className={cn("badge", getTierColor(rad.tier))}>
                    {rad.tier}
                  </span>
                  <span className="text-sm text-secondary-500">
                    {t('admin:radiologistManagement.slotsCount', { count: rad.slots })}
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-secondary-500">
          {t('admin:radiologistManagement.showingRange', {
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
            {t('admin:radiologistManagement.pageOf', { page: page + 1, total: meta.totalPages })}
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

      {/* Radiologist Details Modal */}
      <AnimatePresence>
        {selectedRadiologist && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => setSelectedRadiologist(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-100 rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold text-secondary-900">{t('admin:radiologistManagement.profileTitle')}</h2>
                  <Button variant="ghost" icon size="md" onClick={() => setSelectedRadiologist(null)}>
                    <XCircle size={20} />
                  </Button>
                </div>

                <div className="space-y-6">
                  {/* Header */}
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="w-20 h-20 rounded-full bg-linear-to-br from-blue-500 to-blue-800 flex items-center justify-center text-white text-2xl font-bold shrink-0">
                      {selectedRadiologist.user.firstName[0]}{selectedRadiologist.user.lastName[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="truncate text-xl font-semibold text-secondary-900">
                        {t('admin:radiologistManagement.drName', { firstName: selectedRadiologist.user.firstName, lastName: selectedRadiologist.user.lastName })}
                      </h3>
                      <p className="truncate text-secondary-500">{selectedRadiologist.user.email}</p>
                    </div>
                    <span className={cn(
                      "badge text-sm px-4 py-2 shrink-0",
                      selectedRadiologist.isVerified ? "badge-success" : "badge-warning"
                    )}>
                      {selectedRadiologist.isVerified
                        ? t('admin:radiologistManagement.statusVerified')
                        : t('admin:radiologistManagement.statusPendingVerification')}
                    </span>
                  </div>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-4 bg-secondary-50 rounded-xl text-center">
                      <Award size={24} className="mx-auto mb-2 text-blue-600" />
                      <p className="text-2xl font-bold text-secondary-900">{selectedRadiologist.rating}</p>
                      <p className="text-xs text-secondary-500">{t('admin:radiologistManagement.statRating')}</p>
                    </div>
                    <div className="p-4 bg-secondary-50 rounded-xl text-center">
                      <Star size={24} className="mx-auto mb-2 text-amber-600" />
                      <p className="text-2xl font-bold text-secondary-900">{selectedRadiologist.totalReviews}</p>
                      <p className="text-xs text-secondary-500">{t('admin:radiologistManagement.statReviews')}</p>
                    </div>
                    <div className="p-4 bg-secondary-50 rounded-xl text-center">
                      <GraduationCap size={24} className="mx-auto mb-2 text-purple-600" />
                      <p className="text-2xl font-bold text-secondary-900">{selectedRadiologist.slots}</p>
                      <p className="text-xs text-secondary-500">{t('admin:radiologistManagement.statSlots')}</p>
                    </div>
                    <div className="p-4 bg-secondary-50 rounded-xl text-center">
                      <Calendar size={24} className="mx-auto mb-2 text-green-600" />
                      <p className="text-sm font-medium text-secondary-900">
                        {format(new Date(selectedRadiologist.createdAt), 'MMM yyyy', { locale: dateFnsLocale() })}
                      </p>
                      <p className="text-xs text-secondary-500">{t('admin:radiologistManagement.statJoined')}</p>
                    </div>
                  </div>

                  {/* Details */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-secondary-50 rounded-xl">
                      <p className="text-sm text-secondary-500 mb-2">{t('admin:radiologistManagement.licenseNumber')}</p>
                      <p className="font-medium">{selectedRadiologist.licenseNumber}</p>
                    </div>
                    <div className="p-4 bg-secondary-50 rounded-xl">
                      <p className="text-sm text-secondary-500 mb-2">{t('admin:radiologistManagement.workPreference')}</p>
                      <p className="font-medium">{selectedRadiologist.workPreference}</p>
                    </div>
                  </div>

                  {/* Specializations */}
                  <div className="p-4 bg-secondary-50 rounded-xl">
                    <p className="text-sm text-secondary-500 mb-2">{t('admin:radiologistManagement.specializations')}</p>
                    <div className="flex flex-wrap gap-2">
                      {selectedRadiologist.specialization.map((spec, i) => (
                        <span key={i} className="px-3 py-1 bg-slate-100 rounded-lg text-sm">
                          {spec}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Special Interests */}
                  {selectedRadiologist.specialInterests?.length > 0 && (
                    <div className="p-4 bg-secondary-50 rounded-xl">
                      <p className="text-sm text-secondary-500 mb-2">{t('admin:radiologistManagement.specialInterests')}</p>
                      <p>{selectedRadiologist.specialInterests.join(', ')}</p>
                    </div>
                  )}

                  {/* Bio */}
                  {selectedRadiologist.bio && (
                    <div className="p-4 bg-secondary-50 rounded-xl">
                      <p className="text-sm text-secondary-500 mb-2">{t('admin:radiologistManagement.biography')}</p>
                      <p className="text-secondary-700">{selectedRadiologist.bio}</p>
                    </div>
                  )}

                  {/* Certificate */}
                  <div className="p-4 bg-secondary-50 rounded-xl">
                    <p className="text-sm text-secondary-500 mb-2">{t('admin:radiologistManagement.certificate')}</p>
                    <a
                      href={selectedRadiologist.certificate}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-400"
                    >
                      <FileText size={18} />
                      {t('admin:radiologistManagement.viewCertificate')}
                      <Download size={16} />
                    </a>
                  </div>

                  {/* Actions */}
                  {!selectedRadiologist.isVerified && (
                    <div className="flex justify-end gap-3 pt-4 border-t border-secondary-100">
                      <Button variant="secondary"
                        onClick={() => setSelectedRadiologist(null)}
                      >
                        {t('common:actions.close')}
                      </Button>
                      <Button variant="primary"
                        onClick={() => handleVerifyRadiologist(selectedRadiologist.id)}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        {t('admin:radiologistManagement.verifyRadiologist')}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default RadiologistManagement;