import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';
import {
  Building2,
  MapPin,
  Phone,
  Mail,
  Globe,
  Calendar,
  CheckCircle,
  XCircle,
  Star,
  FileText,
  DollarSign,
  Clock,
  Edit,
  ArrowLeft,
  Printer,
  Share2,
  MoreVertical,
  Activity,
  TrendingUp,
  Award,
  Briefcase,
  CreditCard,
  User,
  Verified,
  AlertCircle,
  Info,
  BarChart3,
  PieChart,
  Target,
  Eye,
  Plus,
} from 'lucide-react';
import api from '../../api/axios';
import { format } from 'date-fns';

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
  established?: string;
  type?: 'hospital' | 'clinic' | 'diagnostic_center';
  size?: 'small' | 'medium' | 'large';
  facilities?: string[];
  accreditations?: string[];
  
  stats: {
    totalStudies: number;
    activeStudies: number;
    completedStudies: number;
    totalRadiologists: number;
    totalSpent: number;
    averageRating: number;
    monthlyGrowth: number;
    satisfactionRate: number;
    avgResponseTime: number;
    revenue: {
      monthly: number;
      quarterly: number;
      yearly: number;
    };
  };
  
  admin: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    position?: string;
    avatar?: string;
    lastActive?: string;
  };
  
  pricing: Array<{
    id: string;
    modality: string;
    price: number;
    isApproved: boolean;
    approvedAt?: string;
    notes?: string;
    discount?: number;
    rushFee?: number;
    minimumOrder?: number;
  }>;
  
  contracts: Array<{
    id: string;
    radiologistId: string;
    radiologistName: string;
    radiologistAvatar?: string;
    specialization: string[];
    startDate: string;
    endDate: string;
    status: 'active' | 'expired' | 'pending' | 'terminated';
    type: 'full_time' | 'part_time' | 'per_case';
    rate: number;
    rateType: 'hourly' | 'per_case' | 'monthly';
    completedCases: number;
    rating: number;
    reviews: number;
  }>;
  
  recentStudies: Array<{
    id: string;
    studyId: string;
    patientName: string;
    modality: string;
    date: string;
    status: 'pending' | 'in_progress' | 'completed' | 'urgent';
    radiologist?: string;
    reportStatus?: 'draft' | 'final' | 'amended';
    turnaroundTime?: number;
    price: number;
  }>;
  
  payments: Array<{
    id: string;
    date: string;
    amount: number;
    status: 'completed' | 'pending' | 'failed';
    method: string;
    description: string;
    reference: string;
  }>;
  
  activityLog: Array<{
    id: string;
    action: string;
    user: string;
    timestamp: string;
    details: string;
    type: 'info' | 'success' | 'warning' | 'error';
  }>;
  
  performance: {
    monthlyStudies: Array<{
      month: string;
      count: number;
      revenue: number;
    }>;
    modalityBreakdown: Array<{
      modality: string;
      count: number;
      percentage: number;
    }>;
    radiologistPerformance: Array<{
      radiologistId: string;
      name: string;
      cases: number;
      avgTime: number;
      rating: number;
    }>;
  };
}

interface CenterDetailsProps {
  centerId?: string;
  onClose?: () => void;
  isModal?: boolean;
}

const CenterDetails: React.FC<CenterDetailsProps> = ({ centerId, onClose, isModal = false }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [center, setCenter] = useState<MedicalCenter | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'pricing' | 'contracts' | 'studies' | 'payments' | 'activity'>('overview');
  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const effectiveId = centerId || id;

  useEffect(() => {
    if (effectiveId) {
      fetchCenterDetails();
    }
  }, [effectiveId]);

  const fetchCenterDetails = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get(`/centers/${effectiveId}`);
      const centerData = response.data?.data || response.data;
      
      // Enhance with mock data for demonstration
      const enhancedCenter = {
        ...centerData,
        description: centerData.description || 'Leading medical center in the region providing comprehensive healthcare services with state-of-the-art imaging technology.',
        established: centerData.established || '2010',
        type: centerData.type || 'hospital',
        size: centerData.size || 'large',
        facilities: centerData.facilities || [
          '24/7 Emergency',
          'MRI Suite',
          'CT Scanner',
          'X-Ray',
          'Ultrasound',
          'Laboratory',
          'Pharmacy',
          'Parking'
        ],
        accreditations: centerData.accreditations || [
          'Joint Commission International',
          'ISO 9001:2015',
          'CAP Accredited'
        ],
        stats: {
          totalStudies: centerData.stats?.totalStudies || 1250,
          activeStudies: centerData.stats?.activeStudies || 45,
          completedStudies: centerData.stats?.completedStudies || 1180,
          totalRadiologists: centerData.stats?.totalRadiologists || 25,
          totalSpent: centerData.stats?.totalSpent || 450000,
          averageRating: centerData.stats?.averageRating || 4.8,
          monthlyGrowth: 12.5,
          satisfactionRate: 94,
          avgResponseTime: 4.2,
          revenue: {
            monthly: 125000,
            quarterly: 375000,
            yearly: 1500000,
          },
        },
        admin: {
          id: centerData.admin?.id || 'admin1',
          name: centerData.admin?.name || 'Ahmed Hassan',
          email: centerData.admin?.email || 'ahmed.hassan@center.com',
          phone: centerData.admin?.phone || '+249123456001',
          position: 'Administrative Director',
          avatar: centerData.admin?.avatar,
          lastActive: new Date().toISOString(),
        },
        pricing: centerData.pricing || [
          { id: 'p1', modality: 'CT', price: 550, isApproved: true, approvedAt: '2024-01-20T10:00:00Z', rushFee: 150, minimumOrder: 1 },
          { id: 'p2', modality: 'MRI', price: 850, isApproved: true, approvedAt: '2024-01-20T10:00:00Z', rushFee: 200, minimumOrder: 1 },
          { id: 'p3', modality: 'XRAY', price: 200, isApproved: true, approvedAt: '2024-01-20T10:00:00Z', rushFee: 50, minimumOrder: 2 },
          { id: 'p4', modality: 'FLUOROSCOPY', price: 350, isApproved: false, notes: 'Pending review' },
        ],
        contracts: centerData.contracts || [
          {
            id: 'c1',
            radiologistId: 'r1',
            radiologistName: 'Dr. Sarah Johnson',
            radiologistAvatar: 'https://randomuser.me/api/portraits/women/44.jpg',
            specialization: ['NEURORADIOLOGY', 'MSK'],
            startDate: '2024-01-01T00:00:00Z',
            endDate: '2024-12-31T00:00:00Z',
            status: 'active',
            type: 'full_time',
            rate: 120,
            rateType: 'hourly',
            completedCases: 234,
            rating: 4.9,
            reviews: 156,
          },
          {
            id: 'c2',
            radiologistId: 'r2',
            radiologistName: 'Dr. Michael Chen',
            radiologistAvatar: 'https://randomuser.me/api/portraits/men/32.jpg',
            specialization: ['CHEST', 'CARDIAC'],
            startDate: '2024-02-01T00:00:00Z',
            endDate: '2025-01-31T00:00:00Z',
            status: 'active',
            type: 'part_time',
            rate: 95,
            rateType: 'hourly',
            completedCases: 89,
            rating: 4.7,
            reviews: 62,
          },
        ],
        recentStudies: centerData.recentStudies || [
          { id: 's1', studyId: 'STD-2024-001', patientName: 'John Smith', modality: 'MRI', date: '2024-03-15T09:30:00Z', status: 'completed', radiologist: 'Dr. Sarah Johnson', reportStatus: 'final', turnaroundTime: 3.5, price: 850 },
          { id: 's2', studyId: 'STD-2024-002', patientName: 'Mary Johnson', modality: 'CT', date: '2024-03-15T10:45:00Z', status: 'in_progress', radiologist: 'Dr. Michael Chen', price: 550 },
          { id: 's3', studyId: 'STD-2024-003', patientName: 'Robert Davis', modality: 'XRAY', date: '2024-03-14T14:20:00Z', status: 'completed', radiologist: 'Dr. Sarah Johnson', reportStatus: 'final', turnaroundTime: 2.1, price: 200 },
          { id: 's4', studyId: 'STD-2024-004', patientName: 'Jennifer Lee', modality: 'MRI', date: '2024-03-14T11:15:00Z', status: 'urgent', radiologist: 'Dr. Emily Brown', price: 850 },
        ],
        payments: centerData.payments || [
          { id: 'p1', date: '2024-03-15T10:00:00Z', amount: 12500, status: 'completed', method: 'Bank Transfer', description: 'Monthly settlement - February 2024', reference: 'TRX-2024-001' },
          { id: 'p2', date: '2024-03-10T14:30:00Z', amount: 5000, status: 'pending', method: 'Credit Card', description: 'Prepayment for studies', reference: 'TRX-2024-002' },
          { id: 'p3', date: '2024-03-05T09:15:00Z', amount: 8750, status: 'completed', method: 'Bank Transfer', description: 'Weekly settlement - Week 9', reference: 'TRX-2024-003' },
        ],
        activityLog: centerData.activityLog || [
          { id: 'a1', action: 'Center verified', user: 'System Admin', timestamp: '2024-01-20T14:20:00Z', details: 'Center was verified and approved', type: 'success' },
          { id: 'a2', action: 'Pricing updated', user: 'Ahmed Hassan', timestamp: '2024-02-15T11:30:00Z', details: 'CT pricing updated from $500 to $550', type: 'info' },
          { id: 'a3', action: 'New contract added', user: 'System', timestamp: '2024-02-01T09:00:00Z', details: 'Contract with Dr. Michael Chen added', type: 'info' },
          { id: 'a4', action: 'Payment received', user: 'System', timestamp: '2024-03-15T10:00:00Z', details: 'Monthly payment of $12,500 received', type: 'success' },
        ],
        performance: {
          monthlyStudies: [
            { month: 'Jan', count: 98, revenue: 42000 },
            { month: 'Feb', count: 112, revenue: 48500 },
            { month: 'Mar', count: 125, revenue: 53500 },
          ],
          modalityBreakdown: [
            { modality: 'MRI', count: 450, percentage: 36 },
            { modality: 'CT', count: 380, percentage: 30.4 },
            { modality: 'XRAY', count: 320, percentage: 25.6 },
            { modality: 'FLUOROSCOPY', count: 100, percentage: 8 },
          ],
          radiologistPerformance: [
            { radiologistId: 'r1', name: 'Dr. Sarah Johnson', cases: 234, avgTime: 3.2, rating: 4.9 },
            { radiologistId: 'r2', name: 'Dr. Michael Chen', cases: 89, avgTime: 4.1, rating: 4.7 },
          ],
        },
      };
      
      setCenter(enhancedCenter);
    } catch (error) {
      console.error('Failed to fetch center details:', error);
      setError('Failed to load center details');
    } finally {
      setLoading(false);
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
      case 'success':
        return 'bg-green-100 text-green-700';
      case 'pending':
      case 'in_progress':
      case 'warning':
        return 'bg-amber-100 text-amber-700';
      case 'urgent':
      case 'failed':
      case 'error':
        return 'bg-red-100 text-red-700';
      case 'draft':
        return 'bg-gray-100 text-gray-700';
      default:
        return 'bg-blue-100 text-blue-700';
    }
  };

  const getTypeIcon = (type?: string) => {
    switch (type) {
      case 'hospital':
        return <Building2 className="text-blue-600" size={20} />;
      case 'clinic':
        return <Building2 className="text-green-600" size={20} />;
      default:
        return <Building2 className="text-purple-600" size={20} />;
    }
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
        <button
          onClick={handleBack}
          className="px-6 py-2 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors"
        >
          Go Back
        </button>
      </div>
    );
  }

  const content = (
    <div className="space-y-6">
      {/* Header with Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={handleBack}
          className="flex items-center gap-2 text-secondary-600 hover:text-secondary-900 transition-colors"
        >
          <ArrowLeft size={20} />
          <span>Back to Centers</span>
        </button>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsEditing(!isEditing)}
            className="p-2 hover:bg-secondary-100 rounded-xl transition-colors"
            title="Edit"
          >
            <Edit size={20} className="text-secondary-600" />
          </button>
          <button
            onClick={() => window.print()}
            className="p-2 hover:bg-secondary-100 rounded-xl transition-colors"
            title="Print"
          >
            <Printer size={20} className="text-secondary-600" />
          </button>
          <button
            className="p-2 hover:bg-secondary-100 rounded-xl transition-colors"
            title="Share"
          >
            <Share2 size={20} className="text-secondary-600" />
          </button>
          <button
            className="p-2 hover:bg-secondary-100 rounded-xl transition-colors"
            title="More"
          >
            <MoreVertical size={20} className="text-secondary-600" />
          </button>
        </div>
      </div>

      {/* Center Header */}
      <div className="card p-6">
        <div className="flex flex-col md:flex-row md:items-center gap-6">
          {/* Logo */}
          <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white overflow-hidden flex-shrink-0">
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
                  <span className="text-secondary-500">Est. {center.established}</span>
                  <span className="w-1 h-1 bg-secondary-300 rounded-full"></span>
                  <div className="flex items-center gap-1">
                    {getTypeIcon(center.type)}
                    <span className="text-secondary-600 capitalize">{center.type?.replace('_', ' ')}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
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
                <p className="text-xl font-semibold text-secondary-900">{center.stats.totalStudies}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500">Active</p>
                <p className="text-xl font-semibold text-secondary-900">{center.stats.activeStudies}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500">Radiologists</p>
                <p className="text-xl font-semibold text-secondary-900">{center.stats.totalRadiologists}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500">Rating</p>
                <div className="flex items-center gap-1">
                  <Star size={18} className="text-amber-400 fill-amber-400" />
                  <span className="text-xl font-semibold text-secondary-900">{center.stats.averageRating}</span>
                </div>
              </div>
              <div>
                <p className="text-sm text-secondary-500">Monthly Growth</p>
                <div className="flex items-center gap-1 text-green-600">
                  <TrendingUp size={18} />
                  <span className="text-xl font-semibold">+{center.stats.monthlyGrowth}%</span>
                </div>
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
          {[
            { id: 'overview', label: 'Overview', icon: Eye },
            { id: 'pricing', label: 'Pricing', icon: DollarSign },
            { id: 'contracts', label: 'Contracts', icon: Briefcase },
            { id: 'studies', label: 'Recent Studies', icon: FileText },
            { id: 'payments', label: 'Payments', icon: CreditCard },
            { id: 'activity', label: 'Activity', icon: Activity },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors relative",
                  activeTab === tab.id
                    ? "text-blue-600"
                    : "text-secondary-500 hover:text-secondary-700"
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
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="min-h-[400px]">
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
                  <span className="text-sm text-secondary-500">Satisfaction Rate</span>
                </div>
                <p className="text-2xl font-bold text-secondary-900">{center.stats.satisfactionRate}%</p>
                <p className="text-xs text-green-600 mt-1">↑ 5% from last month</p>
              </div>

              <div className="card p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <Clock className="text-purple-600" size={20} />
                  </div>
                  <span className="text-sm text-secondary-500">Avg Response Time</span>
                </div>
                <p className="text-2xl font-bold text-secondary-900">{center.stats.avgResponseTime}h</p>
                <p className="text-xs text-green-600 mt-1">↓ 0.5h improvement</p>
              </div>

              <div className="card p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <TrendingUp className="text-green-600" size={20} />
                  </div>
                  <span className="text-sm text-secondary-500">Monthly Revenue</span>
                </div>
                <p className="text-2xl font-bold text-secondary-900">${center.stats.revenue.monthly.toLocaleString()}</p>
                <p className="text-xs text-green-600 mt-1">↑ 12% from last month</p>
              </div>

              <div className="card p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-amber-100 rounded-lg">
                    <Award className="text-amber-600" size={20} />
                  </div>
                  <span className="text-sm text-secondary-500">Accreditations</span>
                </div>
                <p className="text-2xl font-bold text-secondary-900">{center.accreditations?.length || 0}</p>
                <p className="text-xs text-secondary-500 mt-1">3 international certifications</p>
              </div>
            </div>

            {/* Contact & Facilities */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Contact Information */}
              <div className="card p-6">
                <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                  <Info size={18} className="text-blue-600" />
                  Contact Information
                </h3>
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <MapPin size={18} className="text-secondary-400 mt-1 flex-shrink-0" />
                    <span className="text-secondary-600">{center.address}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone size={18} className="text-secondary-400 flex-shrink-0" />
                    <a href={`tel:${center.phone}`} className="text-blue-600 hover:underline">
                      {center.phone}
                    </a>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail size={18} className="text-secondary-400 flex-shrink-0" />
                    <a href={`mailto:${center.email}`} className="text-blue-600 hover:underline">
                      {center.email}
                    </a>
                  </div>
                  {center.website && (
                    <div className="flex items-center gap-3">
                      <Globe size={18} className="text-secondary-400 flex-shrink-0" />
                      <a href={center.website} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                        {center.website}
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Facilities */}
              <div className="card p-6">
                <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                  <Building2 size={18} className="text-purple-600" />
                  Facilities & Accreditations
                </h3>
                <div className="space-y-4">
                  <div>
                    <p className="text-sm font-medium text-secondary-700 mb-2">Facilities</p>
                    <div className="flex flex-wrap gap-2">
                      {center.facilities?.map((facility, index) => (
                        <span key={index} className="px-3 py-1 bg-secondary-100 rounded-lg text-sm text-secondary-600">
                          {facility}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-secondary-700 mb-2">Accreditations</p>
                    <div className="flex flex-wrap gap-2">
                      {center.accreditations?.map((accred, index) => (
                        <span key={index} className="px-3 py-1 bg-green-100 text-green-700 rounded-lg text-sm">
                          {accred}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Performance Charts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Monthly Studies */}
              <div className="card p-6">
                <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                  <BarChart3 size={18} className="text-blue-600" />
                  Monthly Studies
                </h3>
                <div className="h-48 flex items-end justify-between gap-2">
                  {center.performance.monthlyStudies.map((month, index) => (
                    <div key={month.month} className="flex-1 flex flex-col items-center gap-2">
                      <div 
                        className="w-full bg-blue-500 rounded-t-lg transition-all hover:bg-blue-600"
                        style={{ height: `${(month.count / 150) * 100}%` }}
                      />
                      <span className="text-sm font-medium text-secondary-600">{month.month}</span>
                      <span className="text-xs text-secondary-500">{month.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Modality Breakdown */}
              <div className="card p-6">
                <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                  <PieChart size={18} className="text-purple-600" />
                  Studies by Modality
                </h3>
                <div className="space-y-3">
                  {center.performance.modalityBreakdown.map((modality, index) => (
                    <div key={modality.modality}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="text-secondary-600">{modality.modality}</span>
                        <span className="font-medium text-secondary-900">{modality.percentage}%</span>
                      </div>
                      <div className="h-2 bg-secondary-100 rounded-full overflow-hidden">
                        <div 
                          className={cn(
                            "h-full rounded-full",
                            index === 0 ? "bg-blue-500" :
                            index === 1 ? "bg-purple-500" :
                            index === 2 ? "bg-green-500" : "bg-amber-500"
                          )}
                          style={{ width: `${modality.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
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
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-secondary-900">Pricing Configuration</h3>
              <button className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors flex items-center gap-2">
                <Plus size={18} />
                Add Pricing
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-secondary-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Modality</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Base Price</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Rush Fee</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Min Order</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Status</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Approved</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-secondary-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary-100">
                  {center.pricing.map((price) => (
                    <tr key={price.id} className="hover:bg-secondary-50 transition-colors">
                      <td className="px-4 py-3 font-medium text-secondary-900">{price.modality}</td>
                      <td className="px-4 py-3 text-secondary-600">${price.price}</td>
                      <td className="px-4 py-3 text-secondary-600">${price.rushFee || 0}</td>
                      <td className="px-4 py-3 text-secondary-600">{price.minimumOrder || 1}</td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          "px-2 py-1 rounded-full text-xs font-medium",
                          price.isApproved ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
                        )}>
                          {price.isApproved ? 'Active' : 'Pending'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-secondary-600">
                        {price.approvedAt ? format(new Date(price.approvedAt), 'MMM dd, yyyy') : '-'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button className="text-blue-600 hover:text-blue-700 mr-2">
                          <Edit size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {/* Contracts Tab */}
        {activeTab === 'contracts' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="card p-6"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-secondary-900">Active Contracts</h3>
              <button className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors flex items-center gap-2">
                <Plus size={18} />
                New Contract
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {center.contracts.map((contract) => (
                <div key={contract.id} className="border border-secondary-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-semibold overflow-hidden flex-shrink-0">
                      {contract.radiologistAvatar ? (
                        <img src={contract.radiologistAvatar} alt={contract.radiologistName} className="w-full h-full object-cover" />
                      ) : (
                        <User size={24} />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-semibold text-secondary-900">{contract.radiologistName}</h4>
                          <p className="text-sm text-secondary-500">{contract.specialization.join(', ')}</p>
                        </div>
                        <span className={cn(
                          "px-2 py-1 rounded-full text-xs font-medium",
                          contract.status === 'active' ? "bg-green-100 text-green-700" :
                          contract.status === 'pending' ? "bg-amber-100 text-amber-700" :
                          "bg-red-100 text-red-700"
                        )}>
                          {contract.status}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 mt-3">
                        <div>
                          <p className="text-xs text-secondary-500">Type</p>
                          <p className="text-sm font-medium text-secondary-900 capitalize">{contract.type.replace('_', ' ')}</p>
                        </div>
                        <div>
                          <p className="text-xs text-secondary-500">Rate</p>
                          <p className="text-sm font-medium text-secondary-900">${contract.rate}/{contract.rateType}</p>
                        </div>
                        <div>
                          <p className="text-xs text-secondary-500">Cases</p>
                          <p className="text-sm font-medium text-secondary-900">{contract.completedCases}</p>
                        </div>
                        <div>
                          <p className="text-xs text-secondary-500">Rating</p>
                          <div className="flex items-center gap-1">
                            <Star size={14} className="text-amber-400 fill-amber-400" />
                            <span className="text-sm font-medium text-secondary-900">{contract.rating}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-secondary-100">
                        <div className="flex items-center gap-1 text-xs text-secondary-500">
                          <Calendar size={12} />
                          <span>{format(new Date(contract.startDate), 'MMM dd, yyyy')} - {format(new Date(contract.endDate), 'MMM dd, yyyy')}</span>
                        </div>
                        <button className="text-blue-600 hover:text-blue-700 text-sm font-medium">
                          View Details
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Studies Tab */}
        {activeTab === 'studies' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="card p-6"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-secondary-900">Recent Studies</h3>
              <button className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors">
                View All
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-secondary-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Study ID</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Patient</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Modality</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Date</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Status</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Radiologist</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-secondary-600">Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary-100">
                  {center.recentStudies.map((study) => (
                    <tr key={study.id} className="hover:bg-secondary-50 transition-colors">
                      <td className="px-4 py-3 font-mono text-sm text-secondary-600">{study.studyId}</td>
                      <td className="px-4 py-3 font-medium text-secondary-900">{study.patientName}</td>
                      <td className="px-4 py-3 text-secondary-600">{study.modality}</td>
                      <td className="px-4 py-3 text-secondary-600">{format(new Date(study.date), 'MMM dd, HH:mm')}</td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          "px-2 py-1 rounded-full text-xs font-medium",
                          study.status === 'completed' ? "bg-green-100 text-green-700" :
                          study.status === 'in_progress' ? "bg-blue-100 text-blue-700" :
                          study.status === 'urgent' ? "bg-red-100 text-red-700" :
                          "bg-amber-100 text-amber-700"
                        )}>
                          {study.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-secondary-600">{study.radiologist || '-'}</td>
                      <td className="px-4 py-3 text-right font-medium text-secondary-900">${study.price}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {/* Payments Tab */}
        {activeTab === 'payments' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="card p-6"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-secondary-900">Payment History</h3>
              <button className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors">
                Export
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-secondary-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Date</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Description</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Method</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Reference</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-secondary-600">Status</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-secondary-600">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary-100">
                  {center.payments.map((payment) => (
                    <tr key={payment.id} className="hover:bg-secondary-50 transition-colors">
                      <td className="px-4 py-3 text-secondary-600">{format(new Date(payment.date), 'MMM dd, yyyy')}</td>
                      <td className="px-4 py-3 text-secondary-900">{payment.description}</td>
                      <td className="px-4 py-3 text-secondary-600">{payment.method}</td>
                      <td className="px-4 py-3 font-mono text-sm text-secondary-500">{payment.reference}</td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          "px-2 py-1 rounded-full text-xs font-medium",
                          payment.status === 'completed' ? "bg-green-100 text-green-700" :
                          payment.status === 'pending' ? "bg-amber-100 text-amber-700" :
                          "bg-red-100 text-red-700"
                        )}>
                          {payment.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-secondary-900">${payment.amount.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {/* Activity Tab */}
        {activeTab === 'activity' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="card p-6"
          >
            <h3 className="text-lg font-semibold text-secondary-900 mb-6">Activity Log</h3>

            <div className="space-y-4">
              {center.activityLog.map((log) => (
                <div key={log.id} className="flex items-start gap-3 p-3 bg-secondary-50 rounded-xl">
                  <div className={cn(
                    "p-2 rounded-lg",
                    log.type === 'success' ? "bg-green-100" :
                    log.type === 'warning' ? "bg-amber-100" :
                    log.type === 'error' ? "bg-red-100" :
                    "bg-blue-100"
                  )}>
                    {log.type === 'success' && <CheckCircle size={16} className="text-green-600" />}
                    {log.type === 'warning' && <AlertCircle size={16} className="text-amber-600" />}
                    {log.type === 'error' && <XCircle size={16} className="text-red-600" />}
                    {log.type === 'info' && <Info size={16} className="text-blue-600" />}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium text-secondary-900">{log.action}</p>
                        <p className="text-sm text-secondary-500 mt-1">{log.details}</p>
                      </div>
                      <span className="text-xs text-secondary-400">
                        {format(new Date(log.timestamp), 'HH:mm')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-2 text-xs text-secondary-500">
                      <User size={12} />
                      <span>{log.user}</span>
                      <Calendar size={12} className="ml-2" />
                      <span>{format(new Date(log.timestamp), 'MMM dd, yyyy')}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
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
          className="bg-white rounded-3xl max-w-6xl w-full max-h-[90vh] overflow-y-auto"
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