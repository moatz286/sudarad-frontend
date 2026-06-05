import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';
import {
  Star,
  School,
  Stethoscope,
  Clock,
  DollarSign,
  Award,
  FileText,
  Users,
  CheckCircle2,
  MessageSquare,
} from 'lucide-react';
import { getMyConsultations, respondToConsultation } from '../../api/collaboration';
import { useAuth } from '../../contexts/AuthContext';
import * as radiologistsApi from '../../api/radiologists';
import * as slotsApi from '../../api/slots';
import { useNavigate } from 'react-router-dom';
import { useVerificationStatus } from '../../hooks/useVerificationStatus';

interface PerformanceMetrics {
  totalReports: number;
  completedReports: number;
  completionRate: number;
  averageRating: number;
  totalEarnings: number;
  currentTier: string;
  availableSlots: number;
}

interface SlotUtilization {
  totalSlots: number;
  usedSlots: number;
  availableSlots: number;
  utilizationRate: number;
  activeStudies: any[];
  completedToday: number;
  tier: string;
}

const DEFAULT_METRICS: PerformanceMetrics = {
  totalReports: 0,
  completedReports: 0,
  completionRate: 0,
  averageRating: 0,
  totalEarnings: 0,
  currentTier: 'STARTING',
  availableSlots: 3,
};

const DEFAULT_UTILIZATION: SlotUtilization = {
  totalSlots: 3,
  usedSlots: 0,
  availableSlots: 3,
  utilizationRate: 0,
  activeStudies: [],
  completedToday: 0,
  tier: 'STARTING',
};

const RadiologistDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [utilization, setUtilization] = useState<SlotUtilization | null>(null);
  const [loading, setLoading] = useState(true);
  const [myConsultations, setMyConsultations] = useState<any[]>([]);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const { status, loading: statusLoading } = useVerificationStatus();

  useEffect(() => {
    fetchDashboardData();
    loadMyConsultations();
  }, []);

  const loadMyConsultations = async () => {
    try {
      const data = await getMyConsultations({ as: 'consultant' });
      // Show all non-resolved consultations (pending and active)
      const active = (Array.isArray(data) ? data : []).filter((c: any) => !c.isResolved);
      setMyConsultations(active);
    } catch (err) {
      console.error('Failed to load consultations:', err);
    }
  };

  const handleAcceptConsultation = async (consultationId: string) => {
    setAcceptingId(consultationId);
    try {
      await respondToConsultation(consultationId, { response: 'Accepted', isResolved: false });
      await loadMyConsultations();
    } catch (err) {
      console.error('Failed to accept consultation:', err);
    } finally {
      setAcceptingId(null);
    }
  };

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [perfData, slotData] = await Promise.all([
        radiologistsApi.getPerformance(),
        slotsApi.getSlotUtilization(),
      ]);
      setMetrics(perfData || DEFAULT_METRICS);
      setUtilization(slotData || DEFAULT_UTILIZATION);
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      setMetrics(DEFAULT_METRICS);
      setUtilization(DEFAULT_UTILIZATION);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  const activeStudies = utilization?.activeStudies || [];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {!statusLoading && !status.isVerified && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100 rounded-lg">
              <Clock className="text-amber-600" size={20} />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-amber-800">Profile Pending Verification</h3>
              <p className="text-sm text-amber-700 mt-1">
                Your radiologist profile is awaiting verification. During this time:
              </p>
              <ul className="mt-2 space-y-1 text-sm text-amber-600">
                <li>• You cannot claim new studies</li>
                <li>• You can view available studies but not claim them</li>
                <li>• You cannot submit reports for new studies</li>
              </ul>
              <p className="text-xs text-amber-500 mt-3">
                Please upload your certificate and contact support to complete verification.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">
            Welcome back, Dr. {user?.lastName || 'Radiologist'}
          </h1>
          <p className="mt-1 text-secondary-500">
            { 'Radiology Specialist'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'badge',
              utilization?.tier === 'PERFORMANCE' ? 'badge-success' : 'badge-info'
            )}
          >
            <Award size={14} className="inline mr-1" />
            {utilization?.tier || 'STARTING'} Tier
          </span>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* ✅ FIX: replaced empty <div> placeholder with real FileText icon */}
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-100 rounded-xl">
              <FileText className="text-blue-600" size={20} />
            </div>
            <span className="text-sm text-secondary-500">Reports</span>
          </div>
          <p className="text-3xl font-bold text-secondary-900">{metrics?.totalReports || 0}</p>
          <p className="text-xs text-secondary-500">{metrics?.completedReports || 0} completed</p>
        </div>

        <div className="stat-card">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-amber-100 rounded-xl">
              <Star className="text-amber-600" size={20} />
            </div>
            <span className="text-sm text-secondary-500">Rating</span>
          </div>
          <div className="flex items-center gap-2">
            <p className="text-3xl font-bold text-secondary-900">
              {metrics?.averageRating?.toFixed(1) || '0'}
            </p>
            <Star size={18} className="text-amber-400 fill-amber-400" />
          </div>
        </div>

        <div className="stat-card">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-purple-100 rounded-xl">
              <Clock className="text-purple-600" size={20} />
            </div>
            <span className="text-sm text-secondary-500">Slots</span>
          </div>
          <p className="text-3xl font-bold text-secondary-900">
            {utilization?.availableSlots || 0}/{utilization?.totalSlots || 3}
          </p>
          <p className="text-xs text-secondary-500">Available slots</p>
        </div>

        <div className="stat-card">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-green-100 rounded-xl">
              <DollarSign className="text-green-600" size={20} />
            </div>
            <span className="text-sm text-secondary-500">Earnings</span>
          </div>
          <p className="text-3xl font-bold text-secondary-900">
            ${metrics?.totalEarnings?.toLocaleString() || 0}
          </p>
          <p className="text-xs text-secondary-500">Total earned</p>
        </div>
      </div>

      {/* Active Studies */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Active Studies</h2>
            <button
              onClick={() => navigate('/radiologist/my-studies')}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              View All
            </button>
          </div>

          {activeStudies.length === 0 ? (
            <div className="text-center py-8">
              <Stethoscope size={48} className="mx-auto mb-3 text-secondary-300" />
              <p className="text-secondary-500">No active studies</p>
              <button
                onClick={() => navigate('/radiologist/available')}
                className="btn-primary mt-4 inline-block"
              >
                Browse Available Studies
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {activeStudies.map((claim: any) => (
                <div key={claim.id} className="p-4 bg-secondary-50 rounded-xl">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-secondary-900">
                        {claim.study?.patientName || 'Unknown Patient'}
                      </p>
                      <p className="text-sm text-secondary-500">
                        {claim.study?.modality || 'Unknown Modality'}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-secondary-600">
                        Deadline:{' '}
                        {claim.study?.deadline
                          ? new Date(claim.study.deadline).toLocaleString()
                          : 'N/A'}
                      </p>
                    </div>
                    <button
                      onClick={() => navigate(`/radiologist/studies/${claim.studyId}`)}
                      className="btn-primary text-sm py-2"
                    >
                      Continue
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          {/* Consultation Inbox (pending + active) */}
          {myConsultations.length > 0 && (
            <div className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-secondary-900 flex items-center gap-2">
                  <Users size={18} className="text-blue-600" />
                  Consultations
                </h2>
                <div className="flex items-center gap-1.5">
                  {myConsultations.filter((c) => !c.response).length > 0 && (
                    <span className="text-xs font-semibold bg-orange-100 text-orange-700 rounded-full px-2 py-0.5">
                      {myConsultations.filter((c) => !c.response).length} pending
                    </span>
                  )}
                  {myConsultations.filter((c) => c.response).length > 0 && (
                    <span className="text-xs font-semibold bg-green-100 text-green-700 rounded-full px-2 py-0.5">
                      {myConsultations.filter((c) => c.response).length} active
                    </span>
                  )}
                </div>
              </div>
              <div className="space-y-3">
                {myConsultations.map((c) => {
                  const accepted = !!c.response;
                  const requester = c.requestingRadiologist;
                  const firstName = requester?.user?.firstName || '';
                  const lastName = requester?.user?.lastName || '';
                  const initials = `${firstName[0] || ''}${lastName[0] || ''}`.toUpperCase() || 'DR';
                  return (
                    <div
                      key={c.id}
                      className={cn(
                        'rounded-2xl border shadow-sm overflow-hidden',
                        accepted ? 'border-blue-100 bg-white' : 'border-orange-100 bg-white'
                      )}
                    >
                      {/* Colored top accent bar */}
                      <div className={cn('h-1 w-full', accepted ? 'bg-blue-500' : 'bg-orange-400')} />

                      <div className="p-4">
                        {/* Header row: avatar + name + badge */}
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-10 h-10 rounded-full bg-linear-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-sm font-bold shrink-0 shadow-sm">
                            {initials}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-secondary-900 truncate">
                              Dr. {firstName} {lastName}
                            </p>
                            <p className="text-xs text-secondary-400 truncate">
                              {requester?.specialization?.join(', ') || 'Radiologist'}
                            </p>
                          </div>
                          <span className={cn(
                            'shrink-0 text-[11px] font-semibold rounded-full px-2.5 py-0.5',
                            accepted
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-orange-100 text-orange-700'
                          )}>
                            {accepted ? 'Active' : 'Pending'}
                          </span>
                        </div>

                        {/* Message preview */}
                        <p className="text-xs text-secondary-600 leading-relaxed mb-4 line-clamp-2 pl-[52px]">
                          {c.message}
                        </p>

                        {/* Actions */}
                        <div className="flex items-center gap-2 pl-[52px]">
                          {!accepted ? (
                            <button
                              onClick={() => handleAcceptConsultation(c.id)}
                              disabled={acceptingId === c.id}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition-colors"
                            >
                              <CheckCircle2 size={13} />
                              {acceptingId === c.id ? 'Accepting…' : 'Accept'}
                            </button>
                          ) : (
                            <button
                              onClick={() => navigate(`/radiologist/studies/${c.studyId}`)}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors"
                            >
                              <MessageSquare size={13} />
                              Open Chat
                            </button>
                          )}
                          <button
                            onClick={() => navigate(`/radiologist/studies/${c.studyId}`)}
                            className="px-3 py-1.5 border border-secondary-200 hover:border-secondary-300 text-secondary-600 rounded-lg text-xs font-medium transition-colors"
                          >
                            View Study
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-secondary-900 mb-4">Quick Actions</h2>
            <div className="space-y-3">
              <button
                onClick={() => navigate('/radiologist/available')}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                <Stethoscope size={16} />
                Browse Available Studies
              </button>
              <button
                onClick={() => navigate('/radiologist/teaching')}
                className="btn-secondary w-full flex items-center justify-center gap-2"
              >
                <School size={16} />
                Teaching Library
              </button>
              <button
                onClick={() => navigate('/radiologist/profile')}
                className="btn-secondary w-full flex items-center justify-center gap-2"
              >
                <FileText size={16} />
                Update Profile
              </button>
            </div>
          </div>

          {/* Performance Summary */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-secondary-900 mb-4">Performance</h2>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-secondary-500">Completion Rate</span>
                  <span className="font-medium text-secondary-900">
                    {metrics?.completionRate?.toFixed(1) || 0}%
                  </span>
                </div>
                <div className="h-2 bg-secondary-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${metrics?.completionRate || 0}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-secondary-100">
                <span className="text-secondary-500">Today's Completions</span>
                <span className="font-semibold text-secondary-900">
                  {utilization?.completedToday || 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-secondary-500">Slot Utilization</span>
                <span className="font-semibold text-secondary-900">
                  {utilization?.utilizationRate?.toFixed(0) || 0}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default RadiologistDashboard;