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
} from 'lucide-react';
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

const RadiologistDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [utilization, setUtilization] = useState<SlotUtilization | null>(null);
  const [loading, setLoading] = useState(true);
  const { status, loading: statusLoading } = useVerificationStatus();

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [perfData, slotData] = await Promise.all([
        radiologistsApi.getPerformance(),
        slotsApi.getSlotUtilization(),
      ]);

      setMetrics(perfData || {
        totalReports: 0,
        completedReports: 0,
        completionRate: 0,
        averageRating: 0,
        totalEarnings: 0,
        currentTier: 'STARTING',
        availableSlots: 3,
      });

      setUtilization(slotData || {
        totalSlots: 3,
        usedSlots: 0,
        availableSlots: 3,
        utilizationRate: 0,
        activeStudies: [],
        completedToday: 0,
        tier: 'STARTING',
      });
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      // Set default values on error
      setMetrics({
        totalReports: 0,
        completedReports: 0,
        completionRate: 0,
        averageRating: 0,
        totalEarnings: 0,
        currentTier: 'STARTING',
        availableSlots: 3,
      });
      setUtilization({
        totalSlots: 3,
        usedSlots: 0,
        availableSlots: 3,
        utilizationRate: 0,
        activeStudies: [],
        completedToday: 0,
        tier: 'STARTING',
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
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
            {user?.radiologist?.specialization?.join(', ') || 'Radiology Specialist'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn(
            "badge",
            utilization?.tier === 'PERFORMANCE' ? "badge-success" : "badge-info"
          )}>
            <Award size={14} className="inline mr-1" />
            {utilization?.tier || 'STARTING'} Tier
          </span>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-100 rounded-xl">
              {/* <Assignment className="text-blue-600" size={20} /> */}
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
            <p className="text-3xl font-bold text-secondary-900">{metrics?.averageRating?.toFixed(1) || '0'}</p>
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
          <p className="text-3xl font-bold text-secondary-900">${metrics?.totalEarnings?.toLocaleString() || 0}</p>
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
                      <p className="font-medium text-secondary-900">{claim.study?.patientName || 'Unknown Patient'}</p>
                      <p className="text-sm text-secondary-500">{claim.study?.modality || 'Unknown Modality'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-secondary-600">
                        Deadline: {claim.study?.deadline ? new Date(claim.study.deadline).toLocaleString() : 'N/A'}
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
                {/* <Assignment size={16} /> */}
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
                  <span className="font-medium text-secondary-900">{metrics?.completionRate?.toFixed(1) || 0}%</span>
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
                <span className="font-semibold text-secondary-900">{utilization?.completedToday || 0}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-secondary-500">Slot Utilization</span>
                <span className="font-semibold text-secondary-900">{utilization?.utilizationRate?.toFixed(0) || 0}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default RadiologistDashboard;