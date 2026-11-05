import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { cn, getErrorMessage } from '../../lib/utils';
import {
  Search,
  Stethoscope,
  Star,
  Clock,
  Mail,
  Phone,
  Eye,
  UserPlus,
  RefreshCw,
  AlertTriangle,
  UserMinus,
} from 'lucide-react';
import api from '../../api/axios';
import { getMyCenter, createContract, terminateContract } from '../../api/centers';
import { format } from '../../lib/dateTime';
import { dateFnsLocale } from '../../lib/formatters';
import { contractStatus, hasRunningContract, type ContractStatus } from '../../lib/contracts';
import VerificationGuard from '../common/VerificationGuard';
import Button from '../common/Button';

/** A radiologist already under contract with the center, with performance stats used to render their card/row. */
interface ContractedRadiologist {
  id: string;
  radiologistId: string;
  name: string;
  email: string;
  phone?: string;
  specialization: string[];
  rating: number;
  totalReviews: number;
  completedCases: number;
  avgTurnaround: number;
  contractStart: string;
  contractEnd: string;
  status: ContractStatus;
  avatar?: string;
}

interface AvailableRadiologist {
  id: string;
  name: string;
  email: string;
  specialization: string[];
  rating: number;
  totalReviews: number;
  availableSlots: number;
  workPreference: 'PER_CASE' | 'CONTRACTED';
  hourlyRate?: number;
  perCaseRate?: number;
}

// Raw shapes as the backend actually returns them — several fields are
// defensively read from more than one possible location/name below.
interface RawContract {
  id?: string;
  radiologistId?: string;
  radiologistName?: string;
  radiologistEmail?: string;
  radiologistPhone?: string;
  name?: string;
  specialization?: string[];
  rating?: number;
  totalReviews?: number;
  completedCases?: number;
  avgTurnaround?: number;
  startDate?: string;
  contractStart?: string;
  endDate?: string;
  contractEnd?: string;
  isActive?: boolean;
  status?: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  radiologist?: {
    id?: string;
    user?: { firstName?: string; lastName?: string; email?: string };
    specialization?: string[];
    rating?: number;
    totalReviews?: number;
  };
}

interface RawRadiologist {
  id?: string;
  name?: string;
  email?: string;
  specialization?: string[];
  rating?: number;
  totalReviews?: number;
  slots?: number;
  availableSlots?: number;
  workPreference?: 'PER_CASE' | 'CONTRACTED';
  perCaseRate?: number;
  hourlyRate?: number;
  user?: { firstName?: string; lastName?: string; email?: string };
  contractedCenter?: {
    centerId?: string;
    isActive?: boolean;
    endDate?: string;
    status?: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  } | null;
}

/**
 * Lets a medical center admin browse contracted radiologists (with
 * performance stats) and search/invite available ones to a contract, gated
 * behind {@link VerificationGuard}.
 */
const CenterRadiologists: React.FC = () => {
  const { t } = useTranslation(['radiologists', 'common']);
  const [centerId, setCenterId] = useState<string | null>(null);
  // Resolved once; keeps refetching from re-resolving the center (and re-running the load effect).
  const centerIdRef = useRef<string | null>(null);
  const [terminating, setTerminating] = useState<ContractedRadiologist | null>(null);
  const [terminateSending, setTerminateSending] = useState(false);
  const [terminateError, setTerminateError] = useState('');
  const [contractedRadiologists, setContractedRadiologists] = useState<ContractedRadiologist[]>([]);
  const [availableRadiologists, setAvailableRadiologists] = useState<AvailableRadiologist[]>([]);
  const [loading, setLoading] = useState(true);
  // ✅ NEW: surface fetch errors to the user
  const [fetchError, setFetchError] = useState('');
  const [activeTab, setActiveTab] = useState<'contracted' | 'available'>('contracted');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSpecialization, setFilterSpecialization] = useState<string>('all');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [selectedRadiologist, setSelectedRadiologist] = useState<AvailableRadiologist | null>(null);
  const [viewingRadiologist, setViewingRadiologist] = useState<ContractedRadiologist | null>(null);
  const [inviteSending, setInviteSending] = useState(false);
  const [inviteSuccess, setInviteSuccess] = useState('');
  const [inviteError, setInviteError] = useState('');

  const fetchRadiologists = useCallback(async () => {
    setLoading(true);
    setFetchError('');
    try {
      if (!centerIdRef.current) {
        centerIdRef.current = (await getMyCenter()).id;
        setCenterId(centerIdRef.current);
      }
      const myCenterId = centerIdRef.current;
      const contractsRes = await api.get(`/centers/${myCenterId}/contracts`);
      const contracts = contractsRes.data?.data || contractsRes.data || [];

      const contractedData: ContractedRadiologist[] = Array.isArray(contracts)
        ? contracts.map((contract: RawContract) => ({
            id: contract.id || '',
            radiologistId: contract.radiologistId || contract.radiologist?.id || '',
            name:
              contract.radiologistName ||
              (contract.radiologist?.user?.firstName && contract.radiologist?.user?.lastName
                ? `${contract.radiologist.user.firstName} ${contract.radiologist.user.lastName}`
                : contract.name || 'Unknown Radiologist'),
            email: contract.radiologistEmail || contract.radiologist?.user?.email || '',
            phone: contract.radiologistPhone || '',
            specialization: contract.specialization || contract.radiologist?.specialization || [],
            rating: contract.rating || contract.radiologist?.rating || 0,
            totalReviews: contract.totalReviews || contract.radiologist?.totalReviews || 0,
            completedCases: contract.completedCases || 0,
            avgTurnaround: contract.avgTurnaround || 0,
            contractStart: contract.startDate || contract.contractStart || new Date().toISOString(),
            contractEnd: contract.endDate || contract.contractEnd || new Date().toISOString(),
            status: contractStatus({
              isActive: contract.isActive,
              endDate: contract.endDate || contract.contractEnd,
              status: contract.status,
            }),
          }))
          .filter((c) => c.status !== 'terminated')
        : [];

      setContractedRadiologists(contractedData);

      const availableRes = await api.get('/radiologists/search', {
        params: { isVerified: true },
      });
      const available = availableRes.data?.data || availableRes.data || [];

      const availableData: AvailableRadiologist[] = Array.isArray(available)
        ? available
            .filter((rad: RawRadiologist) =>
              !hasRunningContract(rad.contractedCenter) &&
              !contractedData.some(
                (contract) =>
                  contract.radiologistId === rad.id &&
                  ['pending', 'active', 'expiring'].includes(contract.status),
              ),
            )
            .map((rad: RawRadiologist) => ({
            id: rad.id || '',
            name:
              rad.user?.firstName && rad.user?.lastName
                ? `${rad.user.firstName} ${rad.user.lastName}`
                : rad.name || rad.user?.email?.split('@')[0] || 'Unknown Radiologist',
            email: rad.user?.email || rad.email || '',
            specialization: rad.specialization || [],
            rating: rad.rating || 0,
            totalReviews: rad.totalReviews || 0,
            availableSlots: rad.slots || rad.availableSlots || 3,
            workPreference: rad.workPreference || 'PER_CASE',
            perCaseRate: rad.perCaseRate || 100,
            hourlyRate: rad.hourlyRate,
          }))
        : [];

      setAvailableRadiologists(availableData);
    } catch (error) {
      console.error('Failed to fetch radiologists:', error);
      setFetchError(t('radiologists:loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchRadiologists();
  }, [fetchRadiologists]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':   return 'badge-success';
      case 'expiring': return 'badge-warning';
      case 'expired':  return 'badge-error';
      case 'terminated': return 'badge-info';
      case 'pending': return 'badge-warning';
      case 'rejected': return 'badge-info';
      default:         return 'badge-info';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'active':   return t('radiologists:contracted.status.active');
      case 'expiring': return t('radiologists:contracted.status.expiring');
      case 'expired':  return t('radiologists:contracted.status.expired');
      case 'terminated': return t('radiologists:contracted.status.terminated');
      case 'pending': return t('radiologists:contracted.status.pending');
      case 'rejected': return t('radiologists:contracted.status.rejected');
      default:         return status;
    }
  };

  const allSpecializations = [
    ...contractedRadiologists.flatMap((r) => r.specialization || []),
    ...availableRadiologists.flatMap((r) => r.specialization || []),
  ];
  const specializations = [...new Set(allSpecializations)];

  const filteredContracted = contractedRadiologists.filter((rad) => {
    const name = rad.name || '';
    const email = rad.email || '';
    const matchesSearch =
      name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSpec =
      filterSpecialization === 'all' ||
      (rad.specialization || []).includes(filterSpecialization);
    return matchesSearch && matchesSpec;
  });

  const filteredAvailable = availableRadiologists.filter((rad) => {
    const name = rad.name || '';
    const email = rad.email || '';
    const matchesSearch =
      name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSpec =
      filterSpecialization === 'all' ||
      (rad.specialization || []).includes(filterSpecialization);
    return matchesSearch && matchesSpec;
  });

  const handleInvite = (radiologist: AvailableRadiologist) => {
    setSelectedRadiologist(radiologist);
    setInviteError('');
    setInviteSuccess('');
    setShowInviteModal(true);
  };

  const confirmTerminate = async () => {
    if (!terminating) return;
    setTerminateSending(true);
    setTerminateError('');
    try {
      await terminateContract(terminating.id);
      setTerminating(null);
      await fetchRadiologists();
    } catch (error) {
      console.error('Failed to terminate contract:', error);
      setTerminateError(getErrorMessage(error, t('radiologists:terminateModal.errorMessage')));
    } finally {
      setTerminateSending(false);
    }
  };

  const sendInvitation = async () => {
    if (!selectedRadiologist || !centerId) return;
    setInviteSending(true);
    setInviteError('');
    try {
      await createContract(centerId, selectedRadiologist.id);
      setInviteSuccess(t('radiologists:inviteModal.successMessage', { name: selectedRadiologist.name }));
      setTimeout(() => {
        setShowInviteModal(false);
        setInviteSuccess('');
        fetchRadiologists();
      }, 1500);
    } catch (error) {
      console.error('Failed to send invitation:', error);
      setInviteError(getErrorMessage(error, t('radiologists:inviteModal.errorMessage')));
    } finally {
      setInviteSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <VerificationGuard action="invite">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-secondary-900">{t('radiologists:page.title')}</h1>
            <p className="mt-1 text-secondary-500">
              {t('radiologists:page.subtitle')}
            </p>
          </div>
          <Button variant="ghost" icon size="md" onClick={fetchRadiologists} title={t('radiologists:page.refresh')}>
            <RefreshCw size={20} className="text-secondary-600" />
          </Button>
        </div>

        {/* ✅ NEW: surface fetch errors */}
        {fetchError && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center gap-3">
            <AlertTriangle size={18} className="text-red-500 shrink-0" />
            <p className="text-red-700 text-sm">{fetchError}</p>
          </div>
        )}

        {/* Tabs */}
        <div className="border-b border-secondary-200">
          <nav className="flex gap-6">
            {(['contracted', 'available'] as const).map((tab) => (
              <Button
                key={tab}
                variant="ghost"
                onClick={() => setActiveTab(tab)}
                className={cn(
                  'pb-3 text-sm relative capitalize',
                  activeTab === tab
                    ? 'text-blue-600 hover:bg-transparent'
                    : 'text-secondary-500 hover:text-secondary-700 hover:bg-transparent'
                )}
              >
                {t(`radiologists:tabs.${tab}`)} (
                {tab === 'contracted'
                  ? contractedRadiologists.length
                  : availableRadiologists.length}
                )
                {activeTab === tab && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600"
                  />
                )}
              </Button>
            ))}
          </nav>
        </div>

        {/* Search and Filters */}
        <div className="card p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search
                className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400"
                size={20}
              />
              <input
                type="text"
                placeholder={t('radiologists:searchPlaceholder')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full ps-10 pe-4 py-2 border border-secondary-200 rounded-xl"
              />
            </div>
            <select
              value={filterSpecialization}
              onChange={(e) => setFilterSpecialization(e.target.value)}
              className="px-4 py-2 border border-secondary-200 rounded-xl bg-slate-100"
            >
              <option value="all">{t('radiologists:allSpecializations')}</option>
              {specializations.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Contracted Radiologists */}
        {activeTab === 'contracted' && (
          <div className="space-y-4">
            {filteredContracted.length === 0 ? (
              <div className="card p-12 text-center">
                <Stethoscope size={48} className="mx-auto mb-4 text-secondary-300" />
                <p className="text-secondary-500">{t('radiologists:contracted.emptyTitle')}</p>
                <Button variant="primary"
                  onClick={() => setActiveTab('available')}
                  className="mt-4 inline-block"
                >
                  {t('radiologists:contracted.findButton')}
                </Button>
              </div>
            ) : (
              filteredContracted.map((rad) => (
                <div key={rad.id} className="card p-5 hover:shadow-md transition-all">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                      {/* ✅ FIX: typo was bg-liner-to-br — should be bg-gradient-to-br */}
                      <div className="w-14 h-14 rounded-2xl bg-linear-to-br from-blue-500 to-blue-800 flex items-center justify-center text-white font-bold text-xl">
                        {rad.name?.charAt(0) || '?'}
                      </div>
                      <div>
                        <h3 className="font-semibold text-secondary-900">{rad.name || t('radiologists:contracted.unknownName')}</h3>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {(rad.specialization || []).map((spec, i) => (
                            <span key={i} className="px-2 py-0.5 bg-secondary-100 rounded-lg text-xs">
                              {spec}
                            </span>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-4 mt-2 text-sm text-secondary-500">
                          <div className="flex items-center gap-1 min-w-0">
                            <Mail size={14} className="shrink-0" />
                            <span className="truncate max-w-[14rem]">{rad.email || t('radiologists:contracted.noEmail')}</span>
                          </div>
                          {rad.phone && (
                            <div className="flex items-center gap-1">
                              <Phone size={14} />
                              {rad.phone}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <div className="text-center">
                        <p className="text-xs text-secondary-500">{t('radiologists:contracted.rating')}</p>
                        <div className="flex items-center gap-1">
                          <Star size={16} className="text-amber-400 fill-amber-400" />
                          <span className="font-semibold">{rad.rating}</span>
                        </div>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-secondary-500">{t('radiologists:contracted.cases')}</p>
                        <p className="font-semibold">{rad.completedCases || 0}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-secondary-500">{t('radiologists:contracted.avgTime')}</p>
                        <p className="font-semibold">{rad.avgTurnaround || 0}h</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-secondary-500">{t('radiologists:contracted.contract')}</p>
                        <p className="text-xs">
                          {rad.contractStart
                            ? format(new Date(rad.contractStart), 'MMM yyyy', { locale: dateFnsLocale() })
                            : t('radiologists:contracted.contractNA')}{' '}
                          –{' '}
                          {rad.contractEnd
                            ? format(new Date(rad.contractEnd), 'MMM yyyy', { locale: dateFnsLocale() })
                            : t('radiologists:contracted.contractNA')}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'px-3 py-1 rounded-full text-xs font-medium',
                          getStatusBadge(rad.status)
                        )}
                      >
                        {getStatusText(rad.status)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setViewingRadiologist(rad)}
                        className="p-2 hover:bg-secondary-100 rounded-lg"
                        title={t('radiologists:contracted.viewProfile')}
                      >
                        <Eye size={18} />
                      </button>
                      {rad.status !== 'pending' && rad.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => { setTerminateError(''); setTerminating(rad); }}
                        className="p-2 hover:bg-red-50 text-red-600 rounded-lg"
                        title={t('radiologists:contracted.terminate')}
                        aria-label={t('radiologists:contracted.terminate')}
                      >
                        <UserMinus size={18} />
                      </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Available Radiologists */}
        {activeTab === 'available' && (
          <div className="space-y-4">
            {filteredAvailable.length === 0 ? (
              <div className="card p-12 text-center">
                <Search size={48} className="mx-auto mb-4 text-secondary-300" />
                <p className="text-secondary-500">{t('radiologists:available.emptyTitle')}</p>
              </div>
            ) : (
              filteredAvailable.map((rad) => (
                <div key={rad.id} className="card p-5 hover:shadow-md transition-all">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                      {/* ✅ FIX: same typo fix here */}
                      <div className="w-14 h-14 rounded-2xl bg-linear-to-br from-green-500 to-teal-600 flex items-center justify-center text-white font-bold text-xl">
                        {rad.name?.charAt(0) || '?'}
                      </div>
                      <div>
                        <h3 className="font-semibold text-secondary-900">{rad.name || t('radiologists:available.unknownName')}</h3>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {(rad.specialization || []).map((spec, i) => (
                            <span key={i} className="px-2 py-0.5 bg-secondary-100 rounded-lg text-xs">
                              {spec}
                            </span>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-sm text-secondary-500">
                          <div className="flex items-center gap-1 min-w-0">
                            <Mail size={14} className="shrink-0" />
                            <span className="truncate max-w-[14rem]">{rad.email || t('radiologists:available.noEmail')}</span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Clock size={14} />
                            {t('radiologists:available.slotsAvailable', { count: rad.availableSlots || 0 })}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <div className="text-center">
                        <p className="text-xs text-secondary-500">{t('radiologists:available.rating')}</p>
                        <div className="flex items-center gap-1">
                          <Star size={16} className="text-amber-400 fill-amber-400" />
                          <span className="font-semibold">{rad.rating}</span>
                        </div>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-secondary-500">{t('radiologists:available.reviews')}</p>
                        <p className="font-semibold">{rad.totalReviews || 0}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-secondary-500">{t('radiologists:available.rate')}</p>
                        <p className="font-semibold">
                          {rad.workPreference === 'PER_CASE'
                            ? t('radiologists:available.ratePerCase', { rate: rad.perCaseRate || rad.hourlyRate || 100 })
                            : t('radiologists:available.rateContracted')}
                        </p>
                      </div>
                      <Button variant="primary"
                        onClick={() => handleInvite(rad)}
                        className="inline-flex items-center gap-2"
                      >
                        <UserPlus size={16} />
                        {t('radiologists:available.invite')}
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Invite Modal */}
        <AnimatePresence>
          {showInviteModal && selectedRadiologist && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
              onClick={() => setShowInviteModal(false)}
            >
              <motion.div
                initial={{ scale: 0.9 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0.9 }}
                className="bg-slate-100 rounded-3xl max-w-md w-full"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="p-6">
                  <h2 className="text-2xl font-bold text-secondary-900 mb-1">
                    {t('radiologists:inviteModal.title')}
                  </h2>
                  <p className="text-secondary-600 mb-4">
                    {t('radiologists:inviteModal.descriptionPrefix')}{' '}
                    <span className="font-medium">{selectedRadiologist.name}</span>
                  </p>

                  {/* ✅ NEW: in-modal success / error feedback */}
                  {inviteSuccess && (
                    <div className="mb-4 bg-green-50 border border-green-200 rounded-xl p-3 text-green-700 text-sm">
                      {inviteSuccess}
                    </div>
                  )}
                  {inviteError && (
                    <div className="mb-4 bg-red-50 border border-red-200 rounded-xl p-3 text-red-700 text-sm">
                      {inviteError}
                    </div>
                  )}

                  <div className="rounded-xl bg-secondary-50 border border-secondary-200 p-3 text-sm text-secondary-600">
                    {t('radiologists:inviteModal.fixedTermNotice')}
                  </div>

                  <div className="flex justify-end gap-3 mt-6">
                    <Button variant="secondary"
                      onClick={() => setShowInviteModal(false)}
                      disabled={inviteSending}
                    >
                      {t('common:actions.cancel')}
                    </Button>
                    <Button variant="primary"
                      onClick={sendInvitation}
                      className="inline-flex items-center gap-2 disabled:opacity-50"
                      disabled={inviteSending}
                    >
                      {inviteSending ? (
                        <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                      ) : (
                        <UserPlus size={16} />
                      )}
                      {inviteSending ? t('radiologists:inviteModal.sending') : t('radiologists:inviteModal.sendInvitation')}
                    </Button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {terminating && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
              onClick={() => !terminateSending && setTerminating(null)}
            >
              <motion.div
                initial={{ scale: 0.9 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0.9 }}
                role="dialog"
                aria-label={t('radiologists:terminateModal.title')}
                className="bg-slate-100 rounded-3xl max-w-md w-full"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="p-6">
                  <h2 className="text-2xl font-bold text-secondary-900 mb-1">
                    {t('radiologists:terminateModal.title')}
                  </h2>
                  <p className="text-secondary-600 mb-4">
                    {t('radiologists:terminateModal.body', { name: terminating.name })}
                  </p>
                  {terminateError && (
                    <div className="mb-4 bg-red-50 border border-red-200 rounded-xl p-3 text-red-700 text-sm">
                      {terminateError}
                    </div>
                  )}
                  <div className="flex justify-end gap-3 mt-6">
                    <Button variant="secondary" onClick={() => setTerminating(null)} disabled={terminateSending}>
                      {t('common:actions.cancel')}
                    </Button>
                    <Button variant="primary" onClick={confirmTerminate} disabled={terminateSending}>
                      {terminateSending ? t('radiologists:terminateModal.ending') : t('radiologists:terminateModal.confirm')}
                    </Button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {viewingRadiologist && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
              onClick={() => setViewingRadiologist(null)}
            >
              <motion.div
                initial={{ scale: 0.9 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0.9 }}
                className="bg-slate-100 rounded-3xl max-w-md w-full"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="p-6">
                  <h2 className="text-2xl font-bold text-secondary-900 mb-1">
                    {t('radiologists:profileModal.title')}
                  </h2>
                  <p className="font-medium text-secondary-900 mb-4">{viewingRadiologist.name}</p>

                  <div className="space-y-3 text-sm">
                    <div className="flex items-center gap-2 text-secondary-700">
                      <Mail size={16} className="shrink-0 text-secondary-400" />
                      <span className="truncate">{viewingRadiologist.email || t('radiologists:contracted.noEmail')}</span>
                    </div>
                    <div className="flex items-center gap-2 text-secondary-700">
                      <Phone size={16} className="shrink-0 text-secondary-400" />
                      <span>{viewingRadiologist.phone || t('radiologists:profileModal.noPhone')}</span>
                    </div>
                    <div>
                      <p className="text-secondary-500 mb-1">{t('radiologists:profileModal.specializations')}</p>
                      {viewingRadiologist.specialization.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {viewingRadiologist.specialization.map((s) => (
                            <span key={s} className="px-2 py-1 rounded-lg bg-secondary-200 text-secondary-700 text-xs">
                              {s}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-secondary-700">{t('radiologists:profileModal.noneListed')}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-secondary-200 text-center">
                    <div>
                      <p className="text-xs text-secondary-500 flex items-center justify-center gap-1">
                        <Star size={12} /> {t('radiologists:contracted.rating')}
                      </p>
                      <p className="font-semibold">{viewingRadiologist.rating || 0}</p>
                    </div>
                    <div>
                      <p className="text-xs text-secondary-500">{t('radiologists:contracted.cases')}</p>
                      <p className="font-semibold">{viewingRadiologist.completedCases || 0}</p>
                    </div>
                    <div>
                      <p className="text-xs text-secondary-500 flex items-center justify-center gap-1">
                        <Clock size={12} /> {t('radiologists:contracted.avgTime')}
                      </p>
                      <p className="font-semibold">{viewingRadiologist.avgTurnaround || 0}h</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-4">
                    <span className="text-xs text-secondary-500">
                      {t('radiologists:contracted.contract')}:{' '}
                      {viewingRadiologist.contractStart
                        ? format(new Date(viewingRadiologist.contractStart), 'MMM yyyy', { locale: dateFnsLocale() })
                        : t('radiologists:contracted.contractNA')}{' '}
                      –{' '}
                      {viewingRadiologist.contractEnd
                        ? format(new Date(viewingRadiologist.contractEnd), 'MMM yyyy', { locale: dateFnsLocale() })
                        : t('radiologists:contracted.contractNA')}
                    </span>
                    <span className={cn('px-3 py-1 rounded-full text-xs font-medium', getStatusBadge(viewingRadiologist.status))}>
                      {getStatusText(viewingRadiologist.status)}
                    </span>
                  </div>

                  <div className="flex justify-end mt-6">
                    <Button variant="secondary" onClick={() => setViewingRadiologist(null)}>
                      {t('common:actions.close')}
                    </Button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </VerificationGuard>
  );
};

export default CenterRadiologists;