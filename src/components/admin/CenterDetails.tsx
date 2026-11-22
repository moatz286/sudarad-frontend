import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../common/ConfirmDialog';
import { useParams, useNavigate } from 'react-router-dom';
import { cn, getErrorMessage } from '../../lib/utils';
import {
  Building2,
  MapPin,
  Phone,
  Mail,
  Globe,
  Calendar,
  Star,
  FileText,
  DollarSign,
  ArrowLeft,
  Printer,
  Share2,
  MoreVertical,
  Activity,
  TrendingUp,
  Award,
  Briefcase,
  User,
  Verified,
  AlertCircle,
  Info,
  Target,
  Eye,
  Shield,
  Key,
  Check,
  DoorOpen,
} from 'lucide-react';
import api from '../../api/axios';
import { format } from '../../lib/dateTime';
import { getAgentKeyStatus, setAgentKey as setAgentKeyApi } from '../../api/centers';
import CenterRoom from '../centers/CenterRoom';
import { toast } from 'react-toastify';
import Button from '../common/Button';
import { formatCurrency, dateFnsLocale } from '../../lib/formatters';

/** Local shape of a medical center as rendered by {@link CenterDetails} — a superset of fields beyond the shared `MedicalCenter` type used elsewhere, since this view shows admin-only detail (contracts, agent key, full pricing history). */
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
  description?: string;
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
    id: string;
    modality: string;
    price: number;
    isApproved: boolean;
    approvedAt?: string;
  }>;
  contracts?: Array<{
    id: string;
    radiologistName: string;
    specialization: string[];
    startDate: string;
    endDate: string;
    status: string;
  }>;
  recentStudies?: Array<{
    id: string;
    studyId: string;
    patientName: string;
    modality: string;
    date: string;
    status: string;
    price: number;
  }>;
}

interface CenterDetailsProps {
  centerId?: string;
  onClose?: () => void;
  onVerified?: (id: string) => void;
  isModal?: boolean;
}

/**
 * Full detail view of one medical center for the system admin: overview,
 * pricing, contracts, and recent-studies tabs, plus verification and
 * upload-agent API key management. Usable either as a standalone route
 * (reads `id` from the URL) or embedded as a modal from {@link CenterManagement}
 * (reads `centerId`/`onClose`/`isModal` as props instead) — `effectiveId`
 * picks whichever source is present.
 */
const CenterDetails: React.FC<CenterDetailsProps> = ({ centerId, onClose, onVerified, isModal = false }) => {
  const { t } = useTranslation(['admin', 'common', 'studies']);
  const { confirm, confirmDialog } = useConfirm();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [center, setCenter] = useState<MedicalCenter | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'pricing' | 'contracts' | 'room' | 'studies'>('overview');
  const [verifying, setVerifying] = useState(false);
  const [agentKeyConfigured, setAgentKeyConfigured] = useState<boolean | null>(null);
  const [agentKeyInput, setAgentKeyInput] = useState('');
  const [savingAgentKey, setSavingAgentKey] = useState(false);

  const effectiveId = centerId || id;

  const fetchCenterDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get(`/centers/${effectiveId}`);
      const centerData = response.data?.data || response.data;

      setCenter({
        ...centerData,
        stats: centerData.stats || {
          totalStudies: 0,
          activeStudies: 0,
          completedStudies: 0,
          totalRadiologists: 0,
          totalSpent: 0,
          averageRating: 0,
        },
        pricing: centerData.pricing || [],
        contracts: centerData.contracts || [],
        recentStudies: centerData.recentStudies || [],
      });
    } catch (error) {
      console.error('Failed to fetch center details:', error);
      setError(t('admin:centerDetails.loadError'));
    } finally {
      setLoading(false);
    }
  }, [effectiveId, t]);

  useEffect(() => {
    if (effectiveId) {
      fetchCenterDetails();
      getAgentKeyStatus(effectiveId).then((res) => setAgentKeyConfigured(res.configured)).catch(() => {});
    }
  }, [effectiveId, fetchCenterDetails]);

  const handleSaveAgentKey = async () => {
    if (!effectiveId || !agentKeyInput.trim()) return;
    setSavingAgentKey(true);
    try {
      await setAgentKeyApi(effectiveId, agentKeyInput.trim());
      setAgentKeyConfigured(true);
      setAgentKeyInput('');
      toast.success(t('admin:centerDetails.agentKeySaved'));
    } catch (err) {
      toast.error(getErrorMessage(err, t('admin:centerDetails.agentKeySaveError')));
    } finally {
      setSavingAgentKey(false);
    }
  };

  const handleVerifyCenter = async () => {
    if (!center) return;

    const ok = await confirm({
      title: t('common:confirm.verifyCenter.title'),
      message: t('common:confirm.verifyCenter.body', { name: center.name }),
      confirmLabel: t('common:confirm.verifyCenter.action'),
      tone: 'primary',
    });
    if (!ok) return;

    setVerifying(true);
    try {
      await api.post(`/centers/${center.id}/verify`);
      setCenter({ ...center, isVerified: true, verifiedAt: new Date().toISOString() });
      onVerified?.(center.id);
      setError('');
    } catch (err) {
      console.error('Failed to verify center:', err);
      setError(t('admin:centerDetails.verifyError'));
    } finally {
      setVerifying(false);
    }
  };

  const handleBack = () => {
    if (isModal && onClose) {
      onClose();
    } else {
      navigate('/admin/centers');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
      case 'completed':
        return 'bg-green-100 text-green-700';
      case 'pending':
      case 'in_progress':
        return 'bg-amber-100 text-amber-700';
      case 'urgent':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-blue-100 text-blue-300';
    }
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      active: t('studies:details.active'),
      completed: t('studies:list.statusCompleted'),
      pending: t('studies:list.statusPending'),
      in_progress: t('studies:list.statusInProgress'),
      urgent: t('admin:centerDetails.status.urgent'),
    };
    return labels[status] ?? status.replace('_', ' ');
  };

  const stats = center?.stats || {
    totalStudies: 0,
    activeStudies: 0,
    completedStudies: 0,
    totalRadiologists: 0,
    totalSpent: 0,
    averageRating: 0,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error || !center) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center">
        <AlertCircle size={48} className="mx-auto mb-4 text-red-500" />
        <h3 className="text-xl font-semibold text-red-700 mb-2">{t('admin:centerDetails.errorTitle')}</h3>
        <p className="text-red-600 mb-4">{error || t('admin:centerDetails.notFound')}</p>
        <Button
          variant="destructive"
          onClick={handleBack}
          className="px-6 py-2"
        >
          {t('admin:centerDetails.goBack')}
        </Button>
      </div>
    );
  }

  const content = (
    <div className="space-y-6">
      {/* Header with Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="link"
          onClick={handleBack}
          className="gap-2 text-secondary-600 hover:text-secondary-900"
        >
          <ArrowLeft size={20} />
          <span>{t('admin:centerDetails.backToCenters')}</span>
        </Button>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            icon
            size="md"
            onClick={() => window.print()}
            title={t('admin:centerDetails.print')}
          >
            <Printer size={20} className="text-secondary-600" />
          </Button>
          <Button
            variant="ghost"
            icon
            size="md"
            title={t('admin:centerDetails.share')}
          >
            <Share2 size={20} className="text-secondary-600" />
          </Button>
          <Button
            variant="ghost"
            icon
            size="md"
            title={t('admin:centerDetails.more')}
          >
            <MoreVertical size={20} className="text-secondary-600" />
          </Button>
        </div>
      </div>

      {/* Center Header */}
      <div className="card p-6">
        <div className="flex flex-col md:flex-row md:items-center gap-6">
          {/* Logo */}
          <div className="w-24 h-24 rounded-2xl bg-linear-to-br from-blue-600 to-blue-800 flex items-center justify-center text-white overflow-hidden shrink-0">
            {center.logo ? (
              <img src={center.logo} alt={center.name} className="w-full h-full object-cover" />
            ) : (
              <Building2 size={40} />
            )}
          </div>

          {/* Basic Info */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-3xl font-bold text-secondary-900 break-words">{center.name}</h1>
                <div className="flex flex-wrap items-center gap-3 mt-2">
                  <span className="text-secondary-500">{center.licenseNumber}</span>
                  <span className="w-1 h-1 bg-secondary-300 rounded-full"></span>
                  <span className="text-secondary-500">{t('admin:centerDetails.centerIdLabel', { id: center.id.slice(0, 8) })}</span>
                </div>
              </div>
              <div className="flex w-full shrink-0 flex-col items-start gap-3 sm:w-auto sm:flex-row sm:items-center">
                {!center.isVerified && (
                  <Button
                    variant="ghost"
                    onClick={handleVerifyCenter}
                    disabled={verifying}
                    className="w-full justify-center bg-green-600 text-white hover:bg-green-700 sm:w-auto"
                  >
                    {verifying ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    ) : (
                      <Shield size={16} />
                    )}
                    {verifying ? t('admin:centerDetails.verifying') : t('admin:centerDetails.verifyCenter')}
                  </Button>
                )}
                <span className={cn(
                  "flex items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium",
                  center.isVerified
                    ? "bg-green-100 text-green-700"
                    : "bg-amber-100 text-amber-700"
                )}>
                  {center.isVerified ? <Verified size={16} /> : <AlertCircle size={16} />}
                  {center.isVerified ? t('admin:centerDetails.verified') : t('admin:centerDetails.pendingVerification')}
                </span>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mt-6">
              <div>
                <p className="text-sm text-secondary-500">{t('admin:centerDetails.quickStats.totalStudies')}</p>
                <p className="text-xl font-semibold text-secondary-900">{stats.totalStudies}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500">{t('admin:centerDetails.quickStats.active')}</p>
                <p className="text-xl font-semibold text-secondary-900">{stats.activeStudies}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500">{t('admin:centerDetails.quickStats.radiologists')}</p>
                <p className="text-xl font-semibold text-secondary-900">{stats.totalRadiologists}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500">{t('admin:centerDetails.quickStats.rating')}</p>
                <div className="flex items-center gap-1">
                  <Star size={18} className="text-amber-400 fill-amber-400" />
                  <span className="text-xl font-semibold text-secondary-900">{stats.averageRating}</span>
                </div>
              </div>
              <div>
                <p className="text-sm text-secondary-500">{t('admin:centerDetails.quickStats.totalSpent')}</p>
                <p className="text-xl font-semibold text-secondary-900">{formatCurrency(stats.totalSpent)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Description */}
        {center.description && (
          <p className="text-secondary-600 mt-6 pt-6 border-t border-secondary-100">
            {center.description}
          </p>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-secondary-200">
        <nav className="flex gap-6 overflow-x-auto pb-4">
          {([
            { id: 'overview', label: t('admin:centerDetails.tabs.overview'), icon: Eye },
            { id: 'pricing', label: t('admin:centerDetails.tabs.pricing'), icon: DollarSign },
            { id: 'contracts', label: t('admin:centerDetails.tabs.contracts'), icon: Briefcase },
            { id: 'room', label: t('admin:centerDetails.tabs.room'), icon: DoorOpen },
            { id: 'studies', label: t('admin:centerDetails.tabs.studies'), icon: FileText },
          ] as const).map((tab) => {
            const Icon = tab.icon;
            return (
              <Button
                key={tab.id}
                variant="ghost"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "gap-2 px-4 py-2 text-sm relative",
                  activeTab === tab.id
                    ? "text-blue-600 hover:bg-transparent"
                    : "text-secondary-500 hover:text-secondary-700 hover:bg-transparent"
                )}
              >
                <Icon size={18} />
                <span>{tab.label}</span>
                {activeTab === tab.id && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600"
                    initial={false}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  />
                )}
              </Button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="min-h-100">
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-6"
          >
            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="card p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Target className="text-blue-600" size={20} />
                  </div>
                  <span className="text-sm text-secondary-500">{t('admin:centerDetails.metrics.completionRate')}</span>
                </div>
                <p className="text-2xl font-bold text-secondary-900">
                  {stats.totalStudies > 0 ? Math.round((stats.completedStudies / stats.totalStudies) * 100) : 0}%
                </p>
              </div>

              <div className="card p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <Activity className="text-purple-600" size={20} />
                  </div>
                  <span className="text-sm text-secondary-500">{t('admin:centerDetails.metrics.activeStudies')}</span>
                </div>
                <p className="text-2xl font-bold text-secondary-900">{stats.activeStudies}</p>
              </div>

              <div className="card p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <TrendingUp className="text-green-600" size={20} />
                  </div>
                  <span className="text-sm text-secondary-500">{t('admin:centerDetails.metrics.completed')}</span>
                </div>
                <p className="text-2xl font-bold text-secondary-900">{stats.completedStudies}</p>
              </div>

              <div className="card p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-amber-100 rounded-lg">
                    <Award className="text-amber-600" size={20} />
                  </div>
                  <span className="text-sm text-secondary-500">{t('admin:centerDetails.metrics.radiologists')}</span>
                </div>
                <p className="text-2xl font-bold text-secondary-900">{stats.totalRadiologists}</p>
              </div>
            </div>

            {/* Contact Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="card p-6">
                <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                  <Info size={18} className="text-blue-600" />
                  {t('admin:centerDetails.contactInformation')}
                </h3>
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <MapPin size={18} className="text-secondary-400 mt-1 shrink-0" />
                    <span className="text-secondary-600">{center.address}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone size={18} className="text-secondary-400 shrink-0" />
                    <a href={`tel:${center.phone}`} className="text-blue-600 hover:underline">
                      {center.phone}
                    </a>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail size={18} className="text-secondary-400 shrink-0" />
                    <a href={`mailto:${center.email}`} className="text-blue-600 hover:underline">
                      {center.email}
                    </a>
                  </div>
                  {center.website && (
                    <div className="flex items-center gap-3">
                      <Globe size={18} className="text-secondary-400 shrink-0" />
                      <a href={center.website} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                        {center.website}
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Admin Information */}
              <div className="card p-6">
                <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                  <User size={18} className="text-purple-600" />
                  {t('admin:centerDetails.administrator')}
                </h3>
                <div className="space-y-3">
                  <p className="font-medium text-secondary-900">{center.admin?.name || t('studies:details.notAvailable')}</p>
                  <p className="text-secondary-600">{center.admin?.email || t('studies:details.notAvailable')}</p>
                  {center.admin?.phone && <p className="text-secondary-600">{center.admin.phone}</p>}
                </div>
                <div className="mt-4 pt-4 border-t border-secondary-100">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-secondary-500">{t('admin:centerDetails.joined')}</span>
                    <span className="text-secondary-900">{format(new Date(center.createdAt), 'MMM dd, yyyy', { locale: dateFnsLocale() })}</span>
                  </div>
                  {center.verifiedAt && (
                    <div className="flex items-center justify-between text-sm mt-2">
                      <span className="text-secondary-500">{t('admin:centerDetails.verifiedOn')}</span>
                      <span className="text-secondary-900">{format(new Date(center.verifiedAt), 'MMM dd, yyyy', { locale: dateFnsLocale() })}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Agent Key (support system) */}
            <div className="card p-6">
              <h3 className="font-semibold text-secondary-900 mb-1 flex items-center gap-2">
                <Key size={18} className="text-amber-600" />
                {t('admin:centerDetails.agentKey.title')}
              </h3>
              <p className="text-sm text-secondary-500 mb-4">
                {t('admin:centerDetails.agentKey.description')}
              </p>
              <div className="flex items-center gap-3 mb-3">
                <span className="text-sm text-secondary-600">{t('admin:centerDetails.agentKey.statusLabel')}</span>
                {agentKeyConfigured === null ? (
                  <span className="text-sm text-secondary-400">{t('admin:centerDetails.agentKey.checking')}</span>
                ) : agentKeyConfigured ? (
                  <span className="badge-success flex items-center gap-1"><Check size={12} /> {t('admin:centerDetails.agentKey.configured')}</span>
                ) : (
                  <span className="badge-warning">{t('admin:centerDetails.agentKey.notSet')}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={agentKeyInput}
                  onChange={(e) => setAgentKeyInput(e.target.value)}
                  placeholder={t('admin:centerDetails.agentKey.placeholder')}
                  className="min-w-0 flex-1 border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
                <Button variant="primary"
                  onClick={handleSaveAgentKey}
                  disabled={savingAgentKey || !agentKeyInput.trim()}
                  className="shrink-0 disabled:opacity-50"
                >
                  {savingAgentKey ? t('admin:centerDetails.agentKey.saving') : agentKeyConfigured ? t('admin:centerDetails.agentKey.replace') : t('admin:centerDetails.agentKey.save')}
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Pricing Tab */}
        {activeTab === 'pricing' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="card p-6"
          >
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">{t('admin:centerDetails.pricingTab.title')}</h3>

            {!center.pricing || center.pricing.length === 0 ? (
              <div className="text-center py-8 text-secondary-500">
                <DollarSign size={48} className="mx-auto mb-3 text-secondary-300" />
                <p>{t('admin:centerDetails.pricingTab.empty')}</p>
              </div>
            ) : (
              <>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full">
                  <thead className="bg-secondary-50">
                    <tr>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">{t('studies:list.modalityColumn')}</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">{t('studies:list.priceColumn')}</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">{t('studies:list.statusColumn')}</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">{t('admin:centerDetails.pricingTab.approvedAtColumn')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-secondary-100">
                    {center.pricing.map((price) => (
                      <tr key={price.id} className="hover:bg-secondary-50 transition-colors">
                        <td className="px-4 py-3 font-medium text-secondary-900">{price.modality}</td>
                        <td className="px-4 py-3 text-secondary-900">{formatCurrency(price.price)}</td>
                        <td className="px-4 py-3">
                          <span className={cn(
                            "px-2 py-1 rounded-full text-xs font-medium",
                            price.isApproved ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
                          )}>
                            {price.isApproved ? t('studies:upload.approved') : t('studies:list.statusPending')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-secondary-500">
                          {price.approvedAt ? format(new Date(price.approvedAt), 'MMM dd, yyyy', { locale: dateFnsLocale() }) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Cards — below sm, every column stays visible without horizontal scrolling */}
              <div className="divide-y divide-secondary-100 sm:hidden">
                {center.pricing.map((price) => (
                  <div key={price.id} className="space-y-2 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 truncate font-medium text-secondary-900">{price.modality}</p>
                      <span className={cn(
                        "shrink-0 rounded-full px-2 py-1 text-xs font-medium",
                        price.isApproved ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
                      )}>
                        {price.isApproved ? t('studies:upload.approved') : t('studies:list.statusPending')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-secondary-900">{formatCurrency(price.price)}</span>
                      <span className="text-xs text-secondary-500">
                        {price.approvedAt ? format(new Date(price.approvedAt), 'MMM dd, yyyy', { locale: dateFnsLocale() }) : '-'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              </>
            )}
          </motion.div>
        )}

        {/* Contracts Tab */}
        {activeTab === 'contracts' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="card p-6"
          >
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">{t('admin:centerDetails.contractsTab.title')}</h3>

            {!center.contracts || center.contracts.length === 0 ? (
              <div className="text-center py-8 text-secondary-500">
                <Briefcase size={48} className="mx-auto mb-3 text-secondary-300" />
                <p>{t('admin:centerDetails.contractsTab.empty')}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {center.contracts.map((contract) => (
                  <div key={contract.id} className="border border-secondary-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-semibold text-secondary-900">{contract.radiologistName}</h4>
                        <p className="text-sm text-secondary-500 mt-1">{contract.specialization?.join(', ') || t('admin:centerDetails.contractsTab.noSpecializations')}</p>
                      </div>
                      <span className={cn(
                        "px-2 py-1 rounded-full text-xs font-medium",
                        getStatusColor(contract.status)
                      )}>
                        {getStatusLabel(contract.status)}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 mt-3 text-sm text-secondary-500">
                      <div className="flex items-center gap-1">
                        <Calendar size={14} />
                        <span>{format(new Date(contract.startDate), 'MMM dd, yyyy', { locale: dateFnsLocale() })} - {format(new Date(contract.endDate), 'MMM dd, yyyy', { locale: dateFnsLocale() })}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* Room Tab */}
        {activeTab === 'room' && center && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <CenterRoom centerId={center.id} canManage isLead={false} />
          </motion.div>
        )}

        {/* Studies Tab */}
        {activeTab === 'studies' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="card p-6"
          >
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">{t('admin:centerDetails.studiesTab.title')}</h3>

            {!center.recentStudies || center.recentStudies.length === 0 ? (
              <div className="text-center py-8 text-secondary-500">
                <FileText size={48} className="mx-auto mb-3 text-secondary-300" />
                <p>{t('admin:centerDetails.studiesTab.empty')}</p>
              </div>
            ) : (
              <>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full">
                  <thead className="bg-secondary-50">
                    <tr>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">{t('admin:centerDetails.studiesTab.studyIdColumn')}</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">{t('studies:list.patientColumn')}</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">{t('studies:list.modalityColumn')}</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">{t('admin:centerDetails.studiesTab.dateColumn')}</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">{t('studies:list.statusColumn')}</th>
                      <th className="px-4 py-3 text-end text-sm font-medium text-secondary-600">{t('studies:list.priceColumn')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-secondary-100">
                    {center.recentStudies.map((study) => (
                      <tr key={study.id} className="hover:bg-secondary-50 transition-colors">
                        <td className="px-4 py-3 font-mono text-sm text-secondary-600">{study.studyId}</td>
                        <td className="px-4 py-3 font-medium text-secondary-900">{study.patientName}</td>
                        <td className="px-4 py-3 text-secondary-600">{study.modality}</td>
                        <td className="px-4 py-3 text-secondary-600">{format(new Date(study.date), 'MMM dd, HH:mm', { locale: dateFnsLocale() })}</td>
                        <td className="px-4 py-3">
                          <span className={cn(
                            "px-2 py-1 rounded-full text-xs font-medium",
                            getStatusColor(study.status)
                          )}>
                            {getStatusLabel(study.status)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-end font-medium text-secondary-900">{formatCurrency(study.price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Cards — below sm, every column stays visible without horizontal scrolling */}
              <div className="divide-y divide-secondary-100 sm:hidden">
                {center.recentStudies.map((study) => (
                  <div key={study.id} className="space-y-2 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-secondary-900">{study.patientName}</p>
                        <p className="font-mono text-xs text-secondary-500">{study.studyId}</p>
                      </div>
                      <span className={cn(
                        "shrink-0 rounded-full px-2 py-1 text-xs font-medium",
                        getStatusColor(study.status)
                      )}>
                        {getStatusLabel(study.status)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-secondary-600">{study.modality}</span>
                      <span className="font-medium text-secondary-900">{formatCurrency(study.price)}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary-500">
                      <span>{format(new Date(study.date), 'MMM dd, HH:mm', { locale: dateFnsLocale() })}</span>
                    </div>
                  </div>
                ))}
              </div>
              </>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );

  if (isModal) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="bg-slate-100 rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto overflow-x-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-6">
            {content}
          </div>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <div className="p-6">
      {confirmDialog}
      {content}
    </div>
  );
};

export default CenterDetails;