import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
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
} from 'lucide-react';
import api from '../../api/axios';
import { format } from 'date-fns';
import { getAgentKeyStatus, setAgentKey as setAgentKeyApi } from '../../api/centers';
import { toast } from 'react-toastify';
import Button from '../common/Button';
import { formatCurrency, dateFnsLocale } from '../../lib/formatters';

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

const CenterDetails: React.FC<CenterDetailsProps> = ({ centerId, onClose, onVerified, isModal = false }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [center, setCenter] = useState<MedicalCenter | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'pricing' | 'contracts' | 'studies'>('overview');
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
      setError('Failed to load center details');
    } finally {
      setLoading(false);
    }
  }, [effectiveId]);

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
      toast.success('Agent key saved');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save agent key'));
    } finally {
      setSavingAgentKey(false);
    }
  };

  const handleVerifyCenter = async () => {
    if (!center) return;
    
    setVerifying(true);
    try {
      await api.post(`/centers/${center.id}/verify`);
      setCenter({ ...center, isVerified: true, verifiedAt: new Date().toISOString() });
      onVerified?.(center.id);
      setError('');
    } catch (err) {
      console.error('Failed to verify center:', err);
      setError('Failed to verify center. Please try again.');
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
        return 'bg-blue-100 text-blue-700';
    }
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
        <h3 className="text-xl font-semibold text-red-700 mb-2">Error Loading Center</h3>
        <p className="text-red-600 mb-4">{error || 'Center not found'}</p>
        <Button
          variant="destructive"
          onClick={handleBack}
          className="px-6 py-2"
        >
          Go Back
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
          <span>Back to Centers</span>
        </Button>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            icon
            size="md"
            onClick={() => window.print()}
            title="Print"
          >
            <Printer size={20} className="text-secondary-600" />
          </Button>
          <Button
            variant="ghost"
            icon
            size="md"
            title="Share"
          >
            <Share2 size={20} className="text-secondary-600" />
          </Button>
          <Button
            variant="ghost"
            icon
            size="md"
            title="More"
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
          <div className="flex-1">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-3xl font-bold text-secondary-900">{center.name}</h1>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-secondary-500">{center.licenseNumber}</span>
                  <span className="w-1 h-1 bg-secondary-300 rounded-full"></span>
                  <span className="text-secondary-500">ID: {center.id.slice(0, 8)}</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {!center.isVerified && (
                  <Button
                    variant="ghost"
                    onClick={handleVerifyCenter}
                    disabled={verifying}
                    className="bg-green-600 text-white hover:bg-green-700"
                  >
                    {verifying ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    ) : (
                      <Shield size={16} />
                    )}
                    {verifying ? 'Verifying...' : 'Verify Center'}
                  </Button>
                )}
                <span className={cn(
                  "px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2",
                  center.isVerified 
                    ? "bg-green-100 text-green-700" 
                    : "bg-amber-100 text-amber-700"
                )}>
                  {center.isVerified ? <Verified size={16} /> : <AlertCircle size={16} />}
                  {center.isVerified ? 'Verified' : 'Pending Verification'}
                </span>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mt-6">
              <div>
                <p className="text-sm text-secondary-500">Total Studies</p>
                <p className="text-xl font-semibold text-secondary-900">{stats.totalStudies}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500">Active</p>
                <p className="text-xl font-semibold text-secondary-900">{stats.activeStudies}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500">Radiologists</p>
                <p className="text-xl font-semibold text-secondary-900">{stats.totalRadiologists}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500">Rating</p>
                <div className="flex items-center gap-1">
                  <Star size={18} className="text-amber-400 fill-amber-400" />
                  <span className="text-xl font-semibold text-secondary-900">{stats.averageRating}</span>
                </div>
              </div>
              <div>
                <p className="text-sm text-secondary-500">Total Spent</p>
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
            { id: 'overview', label: 'Overview', icon: Eye },
            { id: 'pricing', label: 'Pricing', icon: DollarSign },
            { id: 'contracts', label: 'Contracts', icon: Briefcase },
            { id: 'studies', label: 'Recent Studies', icon: FileText },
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
                  <span className="text-sm text-secondary-500">Completion Rate</span>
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
                  <span className="text-sm text-secondary-500">Active Studies</span>
                </div>
                <p className="text-2xl font-bold text-secondary-900">{stats.activeStudies}</p>
              </div>

              <div className="card p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <TrendingUp className="text-green-600" size={20} />
                  </div>
                  <span className="text-sm text-secondary-500">Completed</span>
                </div>
                <p className="text-2xl font-bold text-secondary-900">{stats.completedStudies}</p>
              </div>

              <div className="card p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-amber-100 rounded-lg">
                    <Award className="text-amber-600" size={20} />
                  </div>
                  <span className="text-sm text-secondary-500">Radiologists</span>
                </div>
                <p className="text-2xl font-bold text-secondary-900">{stats.totalRadiologists}</p>
              </div>
            </div>

            {/* Contact Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="card p-6">
                <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                  <Info size={18} className="text-blue-600" />
                  Contact Information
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
                  Administrator
                </h3>
                <div className="space-y-3">
                  <p className="font-medium text-secondary-900">{center.admin?.name || 'N/A'}</p>
                  <p className="text-secondary-600">{center.admin?.email || 'N/A'}</p>
                  {center.admin?.phone && <p className="text-secondary-600">{center.admin.phone}</p>}
                </div>
                <div className="mt-4 pt-4 border-t border-secondary-100">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-secondary-500">Joined</span>
                    <span className="text-secondary-900">{format(new Date(center.createdAt), 'MMM dd, yyyy', { locale: dateFnsLocale() })}</span>
                  </div>
                  {center.verifiedAt && (
                    <div className="flex items-center justify-between text-sm mt-2">
                      <span className="text-secondary-500">Verified</span>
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
                Agent Key
              </h3>
              <p className="text-sm text-secondary-500 mb-4">
                Paste the key the sudarad-agent installer displayed at this center to enable scanner-agent health reporting.
              </p>
              <div className="flex items-center gap-3 mb-3">
                <span className="text-sm text-secondary-600">Status:</span>
                {agentKeyConfigured === null ? (
                  <span className="text-sm text-secondary-400">Checking…</span>
                ) : agentKeyConfigured ? (
                  <span className="badge-success flex items-center gap-1"><Check size={12} /> Configured</span>
                ) : (
                  <span className="badge-warning">Not set</span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={agentKeyInput}
                  onChange={(e) => setAgentKeyInput(e.target.value)}
                  placeholder="Paste agent key…"
                  className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
                <Button variant="primary"
                  onClick={handleSaveAgentKey}
                  disabled={savingAgentKey || !agentKeyInput.trim()}
                  className="disabled:opacity-50"
                >
                  {savingAgentKey ? 'Saving…' : agentKeyConfigured ? 'Replace' : 'Save'}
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
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">Pricing Configuration</h3>
            
            {!center.pricing || center.pricing.length === 0 ? (
              <div className="text-center py-8 text-secondary-500">
                <DollarSign size={48} className="mx-auto mb-3 text-secondary-300" />
                <p>No pricing configured for this center</p>
              </div>
            ) : (
              <>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full">
                  <thead className="bg-secondary-50">
                    <tr>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">Modality</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">Price</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">Status</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">Approved At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-secondary-100">
                    {center.pricing.map((price) => (
                      <tr key={price.id} className="hover:bg-secondary-50 transition-colors">
                        <td className="px-4 py-3 font-medium text-secondary-900">{price.modality}</td>
                        <td className="px-4 py-3 text-secondary-900">SDG {price.price}</td>
                        <td className="px-4 py-3">
                          <span className={cn(
                            "px-2 py-1 rounded-full text-xs font-medium",
                            price.isApproved ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
                          )}>
                            {price.isApproved ? 'Approved' : 'Pending'}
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
                        {price.isApproved ? 'Approved' : 'Pending'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-secondary-900">SDG {price.price}</span>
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
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">Active Contracts</h3>
            
            {!center.contracts || center.contracts.length === 0 ? (
              <div className="text-center py-8 text-secondary-500">
                <Briefcase size={48} className="mx-auto mb-3 text-secondary-300" />
                <p>No active contracts</p>
              </div>
            ) : (
              <div className="space-y-4">
                {center.contracts.map((contract) => (
                  <div key={contract.id} className="border border-secondary-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-semibold text-secondary-900">{contract.radiologistName}</h4>
                        <p className="text-sm text-secondary-500 mt-1">{contract.specialization?.join(', ') || 'No specializations'}</p>
                      </div>
                      <span className={cn(
                        "px-2 py-1 rounded-full text-xs font-medium",
                        getStatusColor(contract.status)
                      )}>
                        {contract.status}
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

        {/* Studies Tab */}
        {activeTab === 'studies' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="card p-6"
          >
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">Recent Studies</h3>
            
            {!center.recentStudies || center.recentStudies.length === 0 ? (
              <div className="text-center py-8 text-secondary-500">
                <FileText size={48} className="mx-auto mb-3 text-secondary-300" />
                <p>No recent studies</p>
              </div>
            ) : (
              <>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full">
                  <thead className="bg-secondary-50">
                    <tr>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">Study ID</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">Patient</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">Modality</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">Date</th>
                      <th className="px-4 py-3 text-start text-sm font-medium text-secondary-600">Status</th>
                      <th className="px-4 py-3 text-end text-sm font-medium text-secondary-600">Price</th>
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
                            {study.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-end font-medium text-secondary-900">SDG {study.price}</td>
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
                        {study.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-secondary-600">{study.modality}</span>
                      <span className="font-medium text-secondary-900">SDG {study.price}</span>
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
          className="bg-slate-100 rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"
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
      {content}
    </div>
  );
};

export default CenterDetails;