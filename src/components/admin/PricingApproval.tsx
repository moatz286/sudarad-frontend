import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Search,
  RefreshCw,
  CheckCircle,
  DollarSign,
  Building2,
  Mail,
  Calendar,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import api from '../../api/axios';
import { format } from '../../lib/dateTime';
import { dateFnsLocale, formatCurrency } from '../../lib/formatters';
import Button from '../common/Button';

interface PricingRequest {
  id: string;
  centerId: string;
  modality: string;
  modalitySubtype: string;
  price: number;
  isApproved: boolean;
  comments?: string;
  createdAt: string;
  center: {
    id: string;
    name: string;
    logo?: string;
    admin: {
      firstName: string;
      lastName: string;
      email: string;
    };
  };
}

/**
 * System-admin queue of center-submitted pricing changes awaiting approval.
 * A pricing row only takes effect for a center once approved here — see
 * `addCenterPricing`/`updateCenterPricing` in `api/centers.ts`, which create
 * pricing in an unapproved state.
 */
const PricingApproval: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const [requests, setRequests] = useState<PricingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterModality, setFilterModality] = useState<string>('all');
  const [selectedRequest, setSelectedRequest] = useState<PricingRequest | null>(null);
  const [approvalComment, setApprovalComment] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/centers/pending-pricing');
      const data = response.data?.data || response.data || [];
      setRequests(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch pricing requests:', error);
      setError(t('admin:pricingApproval.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 3500);
  };

  const handleApprove = async (pricingId: string) => {
    setActionLoading(true);
    try {
      await api.post(`/centers/pricing/${pricingId}/approve`, {
        isApproved: true,
        comments: approvalComment,
      });
      setRequests(prev => prev.filter(r => r.id !== pricingId));
      setSelectedRequest(null);
      setApprovalComment('');
      showSuccess(t('admin:pricingApproval.approveSuccess'));
    } catch (error) {
      console.error('Failed to approve pricing:', error);
      setError(t('admin:pricingApproval.approveError'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (pricingId: string) => {
    setActionLoading(true);
    try {
      await api.post(`/centers/pricing/${pricingId}/approve`, {
        isApproved: false,
        comments: approvalComment,
      });
      setRequests(prev => prev.filter(r => r.id !== pricingId));
      setSelectedRequest(null);
      setApprovalComment('');
      showSuccess(t('admin:pricingApproval.rejectSuccess'));
    } catch (error) {
      console.error('Failed to reject pricing:', error);
      setError(t('admin:pricingApproval.rejectError'));
    } finally {
      setActionLoading(false);
    }
  };

  const modalities = ['CT', 'MRI', 'XRAY', 'FLUOROSCOPY'];

  const filteredRequests = requests.filter(req => {
    const matchesSearch = 
      req.center.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.modality.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (filterModality !== 'all') {
      return matchesSearch && req.modality === filterModality;
    }
    return matchesSearch;
  });

  const paginatedRequests = filteredRequests.slice(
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">{t('admin:pricingApproval.title')}</h1>
          <p className="text-secondary-500 mt-1">{t('admin:pricingApproval.subtitle')}</p>
        </div>
        <Button variant="ghost" icon size="md" onClick={fetchRequests}>
          <RefreshCw size={20} className="text-secondary-600" />
        </Button>
      </div>

      <AnimatePresence>
        {successMessage && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-2xl p-4"
          >
            <CheckCircle size={18} className="text-green-600 shrink-0" />
            <p className="text-green-700 font-medium">{successMessage}</p>
          </motion.div>
        )}
      </AnimatePresence>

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
              placeholder={t('admin:pricingApproval.searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full ps-10 pe-4 py-2 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
          <select
            value={filterModality}
            onChange={(e) => setFilterModality(e.target.value)}
            className="px-4 py-2 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-100"
          >
            <option value="all">{t('admin:pricingApproval.allModalities')}</option>
            {modalities.map(mod => (
              <option key={mod} value={mod}>{t(`admin:pricingApproval.modalities.${mod}`)}</option>
            ))}
          </select>
        </div>
      </div>

      {requests.length === 0 ? (
        <div className="card p-12 text-center">
          <CheckCircle size={48} className="mx-auto mb-4 text-green-500" />
          <h3 className="text-xl font-semibold text-secondary-900 mb-2">{t('admin:pricingApproval.emptyTitle')}</h3>
          <p className="text-secondary-500">{t('admin:pricingApproval.emptySubtitle')}</p>
        </div>
      ) : (
        <>
          {/* Requests List */}
          <div className="space-y-4">
            <AnimatePresence>
              {paginatedRequests.map((request, index) => (
                <motion.div
                  key={request.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -100 }}
                  transition={{ delay: index * 0.05 }}
                  className="card p-6 hover:shadow-lg transition-all"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-amber-100 rounded-xl">
                        <DollarSign className="text-amber-600" size={24} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <Building2 size={16} className="text-secondary-400" />
                          <h3 className="font-semibold text-secondary-900">{request.center.name}</h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                          <span className="px-2 py-1 bg-blue-100 text-blue-300 rounded-lg">
                            {modalities.includes(request.modality)
                              ? t(`admin:pricingApproval.modalities.${request.modality}`)
                              : request.modality}
                          </span>
                          <span className="px-2 py-1 bg-secondary-100 text-secondary-600 rounded-lg">
                            {request.modalitySubtype}
                          </span>
                          <span className="text-secondary-600">
                            {t('admin:pricingApproval.requestedPrice', { price: formatCurrency(request.price) })}
                          </span>
                          <span className="flex items-center gap-1 text-secondary-500">
                            <Calendar size={14} />
                            {format(new Date(request.createdAt), 'MMM dd, yyyy', { locale: dateFnsLocale() })}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-2 text-sm text-secondary-500">
                          <Mail size={14} />
                          <span>{request.center.admin.email}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="primary"
                        onClick={() => setSelectedRequest(request)}
                        className="text-sm"
                      >
                        {t('admin:pricingApproval.review')}
                      </Button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-secondary-500">
              {t('admin:pricingApproval.showingRange', {
                from: page * rowsPerPage + 1,
                to: Math.min((page + 1) * rowsPerPage, filteredRequests.length),
                count: filteredRequests.length,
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
                {t('admin:pricingApproval.pageOf', { page: page + 1, total: Math.ceil(filteredRequests.length / rowsPerPage) })}
              </span>
              <Button
                variant="ghost"
                icon
                size="md"
                onClick={() => setPage(p => p + 1)}
                disabled={(page + 1) * rowsPerPage >= filteredRequests.length}
                className="rounded-lg"
              >
                <ChevronRight size={20} />
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Review Modal */}
      <AnimatePresence>
        {selectedRequest && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => setSelectedRequest(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-100 rounded-3xl max-w-lg w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6">
                <h2 className="text-2xl font-bold text-secondary-900 mb-4">{t('admin:pricingApproval.reviewTitle')}</h2>

                <div className="space-y-4">
                  {/* Request Details */}
                  <div className="p-4 bg-secondary-50 rounded-xl">
                    <div className="flex items-center gap-3 mb-3">
                      <Building2 size={20} className="text-secondary-500" />
                      <span className="font-medium">{selectedRequest.center.name}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-sm text-secondary-500">{t('admin:pricingApproval.modality')}</p>
                        <p className="font-medium">
                          {modalities.includes(selectedRequest.modality)
                            ? t(`admin:pricingApproval.modalities.${selectedRequest.modality}`)
                            : selectedRequest.modality}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-secondary-500">{t('admin:pricingApproval.studyType')}</p>
                        <p className="font-medium">{selectedRequest.modalitySubtype}</p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-sm text-secondary-500">{t('admin:pricingApproval.requestedPriceLabel')}</p>
                        <p className="text-xl font-bold text-blue-600">{formatCurrency(selectedRequest.price)}</p>
                      </div>
                    </div>
                  </div>

                  {/* Comments */}
                  <div>
                    <label htmlFor="pricing-approval-comments" className="block text-sm font-medium text-secondary-700 mb-2">
                      {t('admin:pricingApproval.approvalComments')}
                    </label>
                    <textarea
                      id="pricing-approval-comments"
                      value={approvalComment}
                      onChange={(e) => setApprovalComment(e.target.value)}
                      rows={4}
                      className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      placeholder={t('admin:pricingApproval.commentsPlaceholder')}
                    />
                  </div>

                  {/* Warning */}
                  <div className="flex items-start gap-2 p-3 bg-amber-50 rounded-xl">
                    <AlertCircle size={18} className="text-amber-600 shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-700">
                      {t('admin:pricingApproval.approvalWarning')}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex justify-end gap-3 pt-4">
                    <Button variant="secondary"
                      onClick={() => setSelectedRequest(null)}
                      disabled={actionLoading}
                    >
                      {t('common:actions.cancel')}
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => handleReject(selectedRequest.id)}
                      disabled={actionLoading}
                    >
                      {t('admin:pricingApproval.reject')}
                    </Button>
                    <Button variant="primary"
                      onClick={() => handleApprove(selectedRequest.id)}
                      className="bg-green-600 hover:bg-green-700"
                      disabled={actionLoading}
                    >
                      {actionLoading ? t('admin:pricingApproval.processing') : t('admin:pricingApproval.approve')}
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

export default PricingApproval;