import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';
import Button from '../common/Button';
import {
  Search,
  RefreshCw,
  Building2,
  MapPin,
  Phone,
  Mail,
  Calendar,
  Eye,
  ChevronLeft,
  ChevronRight,
  Star,
  FileText,
} from 'lucide-react';
import api from '../../api/axios';
import { format } from 'date-fns';
import { dateFnsLocale } from '../../lib/formatters';
import CenterDetails from './CenterDetails';

interface MedicalCenter {
  id: string;
  name: string;
  licenseNumber: string;
  address: string;
  phone: string;
  email: string;
  website?: string;
  isVerified: boolean;
  logo?: string;
  createdAt: string;
  verifiedAt?: string;
  stats?: {
    totalStudies: number;
    activeStudies: number;
    completedStudies: number;
    totalRadiologists: number;
    totalSpent: number;
    averageRating: number;
  };
  admin?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
  };
  pricing?: Array<{
    modality: string;
    price: number;
    isApproved: boolean;
  }>;
  contracts?: Array<{
    id: string;
    radiologistName: string;
    startDate: string;
    endDate: string;
    status: 'active' | 'expired' | 'pending';
  }>;
}

/**
 * System-admin listing of medical centers with search/verification-status
 * filter/sort and a grid-or-table view toggle. Selecting a center opens
 * {@link CenterDetails} in a modal rather than navigating away, so the list's
 * scroll position and filters are preserved.
 */
const CenterManagement: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const [centers, setCenters] = useState<MedicalCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'verified' | 'pending'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'studies'>('date');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedCenterId, setSelectedCenterId] = useState<string | null>(null);

  const handleViewDetails = (centerId: string) => {
    setSelectedCenterId(centerId);
    setShowDetailsModal(true);
  };

  const fetchCenters = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/centers');
      const centersData = response.data?.data || response.data || [];
      
      // Ensure each center has default stats if missing
      const centersWithDefaults = centersData.map((center: MedicalCenter) => ({
        ...center,
        stats: center.stats || {
          totalStudies: 0,
          activeStudies: 0,
          completedStudies: 0,
          totalRadiologists: 0,
          totalSpent: 0,
          averageRating: 0,
        },
        admin: center.admin || {
          id: '',
          name: t('admin:centerManagement.notAvailable'),
          email: t('admin:centerManagement.notAvailable'),
        },
      }));

      setCenters(centersWithDefaults);
    } catch (error) {
      console.error('Failed to fetch centers:', error);
      setError(t('admin:centerManagement.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchCenters();
  }, [fetchCenters]);

  const filteredCenters = centers.filter(center => {
    const matchesSearch =
      center.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      center.licenseNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (center.admin?.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      center.address.toLowerCase().includes(searchTerm.toLowerCase());

    if (filterStatus === 'verified') return matchesSearch && center.isVerified;
    if (filterStatus === 'pending') return matchesSearch && !center.isVerified;
    return matchesSearch;
  });

  const sortedCenters = [...filteredCenters].sort((a, b) => {
    if (sortBy === 'name') return a.name.localeCompare(b.name);
    if (sortBy === 'date') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (sortBy === 'studies') return (b.stats?.totalStudies || 0) - (a.stats?.totalStudies || 0);
    return 0;
  });

  const paginatedCenters = sortedCenters.slice(
    page * rowsPerPage,
    page * rowsPerPage + rowsPerPage
  );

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
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">{t('admin:centerManagement.header.title')}</h1>
          <p className="text-secondary-500 mt-1">{t('admin:centerManagement.header.subtitle')}</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            icon
            size="md"
            onClick={() => setViewMode('grid')}
            className={cn(
              viewMode === 'grid' ? "bg-blue-600 text-white hover:bg-blue-600" : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"
            )}
          >
            <Building2 size={20} />
          </Button>
          <Button
            variant="ghost"
            icon
            size="md"
            onClick={() => setViewMode('table')}
            className={cn(
              viewMode === 'table' ? "bg-blue-600 text-white hover:bg-blue-600" : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"
            )}
          >
            <FileText size={20} />
          </Button>
          <Button
            variant="ghost"
            icon
            size="md"
            onClick={fetchCenters}
            title={t('admin:centerManagement.refresh')}
          >
            <RefreshCw size={20} className="text-secondary-600" />
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute start-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={20} />
            <input
              type="text"
              placeholder={t('admin:centerManagement.filters.searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full ps-10 pe-4 py-2 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'all' | 'verified' | 'pending')}
              className="px-4 py-2 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-100"
            >
              <option value="all">{t('admin:centerManagement.filters.statusAll')}</option>
              <option value="verified">{t('admin:centerManagement.filters.statusVerified')}</option>
              <option value="pending">{t('admin:centerManagement.filters.statusPending')}</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'name' | 'date' | 'studies')}
              className="px-4 py-2 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-100"
            >
              <option value="date">{t('admin:centerManagement.filters.sortDate')}</option>
              <option value="name">{t('admin:centerManagement.filters.sortName')}</option>
              <option value="studies">{t('admin:centerManagement.filters.sortStudies')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Centers Display */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence>
            {paginatedCenters.map((center, index) => (
              <motion.div
                key={center.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ delay: index * 0.05 }}
                className="card overflow-hidden group cursor-pointer hover:shadow-xl transition-all"
                onClick={() => handleViewDetails(center.id)}
              >
                {/* Header with image */}
                <div className="h-32 bg-linear-to-r from-blue-600 to-blue-800 relative">
                  {center.logo && (
                    <img
                      src={center.logo}
                      alt={center.name}
                      className="absolute -bottom-8 left-4 w-20 h-20 rounded-2xl border-4 border-white object-cover"
                    />
                  )}
                  <div className="absolute top-3 end-3">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-xs font-medium",
                      center.isVerified
                        ? "bg-green-100 text-green-700"
                        : "bg-amber-100 text-amber-700"
                    )}>
                      {center.isVerified ? t('admin:centerManagement.status.verified') : t('admin:centerManagement.status.pending')}
                    </span>
                  </div>
                </div>

                {/* Content */}
                <div className="p-5 pt-12">
                  <h3 className="font-semibold text-secondary-900 mb-1">{center.name}</h3>
                  <p className="text-sm text-secondary-500 mb-3">{center.licenseNumber}</p>

                  {/* Stats */}
                  <div className="grid grid-cols-3 gap-2 mb-4">
                    <div className="text-center p-2 bg-secondary-50 rounded-lg">
                      <p className="text-xs text-secondary-500">{t('admin:centerManagement.card.studies')}</p>
                      <p className="font-semibold text-secondary-900">{center.stats?.totalStudies || 0}</p>
                    </div>
                    <div className="text-center p-2 bg-secondary-50 rounded-lg">
                      <p className="text-xs text-secondary-500">{t('admin:centerManagement.card.active')}</p>
                      <p className="font-semibold text-secondary-900">{center.stats?.activeStudies || 0}</p>
                    </div>
                    <div className="text-center p-2 bg-secondary-50 rounded-lg">
                      <p className="text-xs text-secondary-500">{t('admin:centerManagement.card.rating')}</p>
                      <p className="font-semibold text-secondary-900">{center.stats?.averageRating || 0}</p>
                    </div>
                  </div>

                  {/* Contact Info */}
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-secondary-600">
                      <MapPin size={14} />
                      <span className="truncate">{center.address}</span>
                    </div>
                    <div className="flex items-center gap-2 text-secondary-600">
                      <Phone size={14} />
                      <span>{center.phone}</span>
                    </div>
                    <div className="flex items-center gap-2 text-secondary-600">
                      <Mail size={14} />
                      <span className="truncate">{center.admin?.email || t('admin:centerManagement.notAvailable')}</span>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-secondary-100">
                    <div className="flex items-center gap-1 text-xs text-secondary-400">
                      <Calendar size={12} />
                      <span>{t('admin:centerManagement.card.joined', { date: format(new Date(center.createdAt), 'MMM yyyy', { locale: dateFnsLocale() }) })}</span>
                    </div>
                    <Button
                      variant="link"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleViewDetails(center.id);
                      }}
                      className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                    >
                      {t('common:actions.viewDetails')}
                    </Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      ) : (
        /* Table View */
        <div className="card overflow-hidden">
          {/* Table — sm and up */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full">
              <thead className="table-header">
                <tr>
                  <th className="px-6 py-4 text-start">{t('admin:centerManagement.table.center')}</th>
                  <th className="px-6 py-4 text-start">{t('admin:centerManagement.table.license')}</th>
                  <th className="px-6 py-4 text-start">{t('admin:centerManagement.table.contact')}</th>
                  <th className="px-6 py-4 text-start">{t('admin:centerManagement.table.status')}</th>
                  <th className="px-6 py-4 text-start">{t('admin:centerManagement.table.studies')}</th>
                  <th className="px-6 py-4 text-start">{t('admin:centerManagement.table.rating')}</th>
                  <th className="px-6 py-4 text-start">{t('admin:centerManagement.table.joined')}</th>
                  <th className="px-6 py-4 text-end">{t('admin:centerManagement.table.actions')}</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence>
                  {paginatedCenters.map((center, index) => (
                    <motion.tr
                      key={center.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="table-row cursor-pointer hover:bg-secondary-50"
                      onClick={() => handleViewDetails(center.id)}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-linear-to-br from-blue-500 to-blue-800 flex items-center justify-center text-white font-semibold overflow-hidden">
                            {center.logo ? (
                              <img src={center.logo} alt={center.name} className="w-full h-full object-cover" />
                            ) : (
                              <Building2 size={20} />
                            )}
                          </div>
                          <span className="font-medium text-secondary-900">{center.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-secondary-600">{center.licenseNumber}</td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="text-sm text-secondary-900">{center.admin?.name || t('admin:centerManagement.notAvailable')}</span>
                          <span className="text-xs text-secondary-500">{center.admin?.email || t('admin:centerManagement.notAvailable')}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          "px-2 py-1 rounded-full text-xs font-medium",
                          center.isVerified
                            ? "bg-green-100 text-green-700"
                            : "bg-amber-100 text-amber-700"
                        )}>
                          {center.isVerified ? t('admin:centerManagement.status.verified') : t('admin:centerManagement.status.pending')}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1">
                          <FileText size={14} className="text-secondary-400" />
                          <span>{center.stats?.totalStudies || 0}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1">
                          <Star size={14} className="text-amber-400" />
                          <span>{center.stats?.averageRating || 0}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-secondary-600">
                        {format(new Date(center.createdAt), 'MMM dd, yyyy', { locale: dateFnsLocale() })}
                      </td>
                      <td className="px-6 py-4 text-end">
                        <Button
                          variant="ghost"
                          icon
                          size="md"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleViewDetails(center.id);
                          }}
                          className="rounded-lg hover:bg-secondary-200"
                        >
                          <Eye size={18} className="text-secondary-600" />
                        </Button>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>

          {/* Cards — below sm, every column stays visible without horizontal scrolling */}
          <div className="divide-y divide-secondary-100 sm:hidden">
            <AnimatePresence>
              {paginatedCenters.map((center, index) => (
                <motion.div
                  key={center.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="cursor-pointer space-y-2 p-4 hover:bg-secondary-50"
                  onClick={() => handleViewDetails(center.id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-linear-to-br from-blue-500 to-blue-800 font-semibold text-white">
                        {center.logo ? (
                          <img src={center.logo} alt={center.name} className="h-full w-full object-cover" />
                        ) : (
                          <Building2 size={20} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-secondary-900">{center.name}</p>
                        <p className="truncate text-xs text-secondary-500">{center.licenseNumber}</p>
                      </div>
                    </div>
                    <span className={cn(
                      "shrink-0 rounded-full px-2 py-1 text-xs font-medium",
                      center.isVerified
                        ? "bg-green-100 text-green-700"
                        : "bg-amber-100 text-amber-700"
                    )}>
                      {center.isVerified ? t('admin:centerManagement.status.verified') : t('admin:centerManagement.status.pending')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-col">
                      <span className="text-sm text-secondary-900">{center.admin?.name || t('admin:centerManagement.notAvailable')}</span>
                      <span className="text-xs text-secondary-500">{center.admin?.email || t('admin:centerManagement.notAvailable')}</span>
                    </div>
                    <Button
                      variant="ghost"
                      icon
                      size="md"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleViewDetails(center.id);
                      }}
                      className="shrink-0 rounded-lg hover:bg-secondary-200"
                    >
                      <Eye size={18} className="text-secondary-600" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary-500">
                    <span className="flex items-center gap-1">
                      <FileText size={14} className="text-secondary-400" />
                      {t('admin:centerManagement.table.studiesCount', { count: center.stats?.totalStudies || 0 })}
                    </span>
                    <span className="flex items-center gap-1">
                      <Star size={14} className="text-amber-400" />
                      {center.stats?.averageRating || 0}
                    </span>
                    <span>{t('admin:centerManagement.card.joined', { date: format(new Date(center.createdAt), 'MMM dd, yyyy', { locale: dateFnsLocale() }) })}</span>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-secondary-500">
          {t('admin:centerManagement.pagination.showing', {
            from: page * rowsPerPage + 1,
            to: Math.min((page + 1) * rowsPerPage, sortedCenters.length),
            total: sortedCenters.length,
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
            {t('admin:centerManagement.pagination.page', { current: page + 1, total: Math.ceil(sortedCenters.length / rowsPerPage) })}
          </span>
          <Button
            variant="ghost"
            icon
            size="md"
            onClick={() => setPage(p => p + 1)}
            disabled={(page + 1) * rowsPerPage >= sortedCenters.length}
            className="rounded-lg"
          >
            <ChevronRight size={20} />
          </Button>
        </div>
      </div>

      {/* Center Details Modal */}
      <AnimatePresence>
        {showDetailsModal && selectedCenterId && (
          <CenterDetails
            centerId={selectedCenterId}
            onClose={() => {
              setShowDetailsModal(false);
              setSelectedCenterId(null);
            }}
            onVerified={(id) => {
              setCenters(prev =>
                prev.map(c => c.id === id ? { ...c, isVerified: true, verifiedAt: new Date().toISOString() } : c)
              );
            }}
            isModal={true}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default CenterManagement;