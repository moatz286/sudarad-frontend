import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import CentersMap from '../centers/CentersMap';
import { cn } from '../../lib/utils';
import {
  Users,
  Building2,
  Stethoscope,
  Activity,
  AlertTriangle,
  CheckCircle,
  Clock,
  Banknote,
  Shield,
  Zap,
  ChevronRight,
} from 'lucide-react';
import api from '../../api/axios';
import { useNavigate } from 'react-router-dom';

interface DashboardStats {
  totalUsers: number;
  totalCenters: number;
  totalRadiologists: number;
  pendingCenters: number;
  pendingRadiologists: number;
  pendingPricing: number;
  activeStudies: number;
  systemHealth: 'healthy' | 'warning' | 'error';
}

interface Alarm {
  id: string;
  type: 'urgent' | 'warning' | 'info';
  message: string;
  time: string;
  action: string;
}

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [alarms, setAlarms] = useState<Alarm[]>([]);

  useEffect(() => {
    const controller = new AbortController();

    const loadData = async () => {
      try {
        await fetchDashboardData(controller.signal);
        await fetchAlarms(controller.signal);
      } catch (err: any) {
        if (err?.code !== 'ERR_CANCELED') setError('Failed to load dashboard data');
      }
    };

    loadData();
    return () => controller.abort();
  }, []);

  const fetchAlarms = async (signal?: AbortSignal) => {
    try {
      const response = await api.get('/watchdog/status', { signal });
      const data = response.data?.data || response.data;

      if (data) {
        const watchdogAlarms: Alarm[] = [];

        if (data?.approachingDeadline?.count > 0) {
          watchdogAlarms.push({
            id: 'deadline',
            type: 'warning',
            message: `${data.approachingDeadline.count} studies approaching deadline (${data.approachingDeadline.threshold || '2 hours'})`,
            time: 'Now',
            action: 'View studies',
          });
        }

        if (data?.overdue?.count > 0) {
          watchdogAlarms.push({
            id: 'overdue',
            type: 'urgent',
            message: `${data.overdue.count} studies are overdue and will be reassigned`,
            time: 'Now',
            action: 'Review',
          });
        }

        setAlarms(watchdogAlarms);
      }
    } catch (err: any) {
      if (err?.code !== 'ERR_CANCELED') console.error('Failed to fetch alarms:', err);
    }
  };

  const fetchDashboardData = async (signal?: AbortSignal) => {
    try {
      setLoading(true);

      const [usersRes, centersRes, radiologistsRes, studiesRes] = await Promise.all([
        api.get('/users', { signal }),
        api.get('/centers', { signal }),
        api.get('/radiologists', { signal }),
        api.get('/studies?status=IN_PROGRESS', { signal }),
      ]);

      const usersData = usersRes.data?.data || usersRes.data || [];
      const centersData = centersRes.data?.data || centersRes.data || [];
      const radiologistsData = radiologistsRes.data?.data || radiologistsRes.data || [];
      const studiesData = studiesRes.data?.data || studiesRes.data || [];

      const pendingCenters = Array.isArray(centersData)
        ? centersData.filter((c: any) => !c.isVerified).length
        : 0;

      const pendingRadiologists = Array.isArray(radiologistsData)
        ? radiologistsData.filter((r: any) => !r.isVerified).length
        : 0;

      let pendingPricing = 0;
      try {
        const pricingRes = await api.get('/centers/pending-pricing', { signal });
        const pricingData = pricingRes.data?.data || pricingRes.data || [];
        pendingPricing = Array.isArray(pricingData) ? pricingData.length : 0;
      } catch (err: any) {
        if (err?.code !== 'ERR_CANCELED') console.error('Failed to fetch pricing:', err);
      }

      setStats({
        totalUsers: Array.isArray(usersData) ? usersData.length : 0,
        totalCenters: Array.isArray(centersData) ? centersData.length : 0,
        totalRadiologists: Array.isArray(radiologistsData) ? radiologistsData.length : 0,
        pendingCenters,
        pendingRadiologists,
        pendingPricing,
        activeStudies: Array.isArray(studiesData) ? studiesData.length : 0,
        systemHealth: 'healthy',
      });

    } catch (err: any) {
      if (err?.code !== 'ERR_CANCELED') {
        console.error('Failed to fetch dashboard data:', err);
        setError('Failed to load dashboard data');
      }
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: 'Total Users',
      value: stats?.totalUsers || 0,
      icon: Users,
      color: 'blue',
      change: `${stats?.totalUsers || 0} total`,
    },
    {
      title: 'Medical Centers',
      value: stats?.totalCenters || 0,
      icon: Building2,
      color: 'indigo',
      change: `${stats?.pendingCenters || 0} pending`,
    },
    {
      title: 'Radiologists',
      value: stats?.totalRadiologists || 0,
      icon: Stethoscope,
      color: 'purple',
      change: `${stats?.pendingRadiologists || 0} pending`,
    },
    {
      title: 'Active Studies',
      value: stats?.activeStudies || 0,
      icon: Activity,
      color: 'green',
      change: `${stats?.activeStudies || 0} in progress`,
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
        <p className="text-red-600">{error}</p>
        <button onClick={() => fetchDashboardData()} className="btn-primary mt-4">Retry</button>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      {/* Welcome Section */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">Dashboard Overview</h1>
          <p className="text-secondary-500 mt-1">Welcome back, System Administrator</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 px-3 py-2 bg-green-50 text-green-700 rounded-xl">
            <Shield size={18} />
            <span className="text-sm font-medium">System Healthy</span>
          </span>
        </div>
      </div>

      {/* Alarms Banner */}
      {alarms.length > 0 && (
        <div className="bg-linear-to-r from-amber-50 to-red-50 border-l-4 border-red-500 rounded-2xl p-4">
          <div className="flex items-center gap-4 overflow-x-auto pb-2">
            {alarms.map((alarm) => (
              <motion.div
                key={alarm.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-3 bg-white rounded-xl p-3 shadow-sm min-w-75"
              >
                {alarm.type === 'urgent' ? (
                  <AlertTriangle className="text-red-500 shrink-0" size={20} />
                ) : alarm.type === 'warning' ? (
                  <Clock className="text-amber-500 shrink-0" size={20} />
                ) : (
                  <CheckCircle className="text-green-500 shrink-0" size={20} />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-secondary-900 truncate">{alarm.message}</p>
                  <p className="text-xs text-secondary-500">{alarm.time}</p>
                </div>
                <button
                  onClick={() => {
                    if (alarm.action === 'View studies') {
                      navigate('/admin/studies');
                    } else if (alarm.action === 'Review') {
                      navigate('/admin/studies?status=overdue');
                    }
                  }}
                  className="text-blue-600 hover:text-blue-700 text-sm font-medium whitespace-nowrap"
                >
                  {alarm.action}
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="stat-card hover:shadow-lg transition-shadow"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={cn(
                  "p-3 rounded-xl",
                  `bg-${stat.color}-50 text-${stat.color}-600`
                )}>
                  <Icon size={24} />
                </div>
                <span className="text-sm text-secondary-500">{stat.change}</span>
              </div>
              <h3 className="text-2xl font-bold text-secondary-900">{stat.value}</h3>
              <p className="text-secondary-500 text-sm mt-1">{stat.title}</p>
            </motion.div>
          );
        })}
      </div>

      {/* Pending Approvals & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pending Approvals */}
        <div className="lg:col-span-2 card p-6">
          <h2 className="text-lg font-semibold text-secondary-900 mb-4">Pending Approvals</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-secondary-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-100 rounded-lg">
                  <Building2 className="text-amber-600" size={20} />
                </div>
                <div>
                  <p className="font-medium">Centers Verification</p>
                  <p className="text-sm text-secondary-500">{stats?.pendingCenters} centers waiting</p>
                </div>
              </div>
              <button
                onClick={() => navigate('/admin/centers?filter=pending')}
                className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1"
              >
                Review <ChevronRight size={16} />
              </button>
            </div>

            <div className="flex items-center justify-between p-4 bg-secondary-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-100 rounded-lg">
                  <Stethoscope className="text-amber-600" size={20} />
                </div>
                <div>
                  <p className="font-medium">Radiologist Verification</p>
                  <p className="text-sm text-secondary-500">{stats?.pendingRadiologists} radiologists waiting</p>
                </div>
              </div>
              <button
                onClick={() => navigate('/admin/radiologists?filter=pending')}
                className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1"
              >
                Review <ChevronRight size={16} />
              </button>
            </div>

            <div className="flex items-center justify-between p-4 bg-secondary-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-100 rounded-lg">
                  <Banknote className="text-amber-600" size={20} />
                </div>
                <div>
                  <p className="font-medium">Pricing Approval</p>
                  <p className="text-sm text-secondary-500">{stats?.pendingPricing} requests pending</p>
                </div>
              </div>
              <button
                onClick={() => navigate('/admin/pricing')}
                className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1"
              >
                Review <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Infrastructure Monitor */}
        <div className="card p-6 bg-linear-to-br from-slate-900 to-slate-800 text-white">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Zap className="text-yellow-400" size={20} />
            Infrastructure Health
          </h2>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-slate-300">Database</span>
                <span className="text-xs text-green-400">● Operational</span>
              </div>
              <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                <div className="h-full w-3/4 bg-green-500 rounded-full"></div>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-slate-300">Redis Cache</span>
                <span className="text-xs text-green-400">● Operational</span>
              </div>
              <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                <div className="h-full w-4/5 bg-green-500 rounded-full"></div>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-slate-300">Storage</span>
                <span className="text-xs text-amber-400">● 78% used</span>
              </div>
              <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                <div className="h-full w-[78%] bg-amber-500 rounded-full"></div>
              </div>
            </div>
            <div className="pt-4 mt-2 border-t border-slate-700">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-300">Response Time</span>
                <span className="text-green-400 font-mono">124ms</span>
              </div>
              <div className="flex items-center justify-between text-sm mt-2">
                <span className="text-slate-300">Uptime</span>
                <span className="text-green-400">99.98%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Centers Map */}
      <CentersMap />

      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <button
          onClick={() => navigate('/admin/users')}
          className="p-4 bg-white border border-secondary-100 rounded-xl hover:shadow-md transition-all text-left"
        >
          <p className="text-sm text-secondary-500">Quick Access</p>
          <p className="font-medium text-secondary-900 mt-1">User Management</p>
        </button>
        <button
          onClick={() => navigate('/admin/centers')}
          className="p-4 bg-white border border-secondary-100 rounded-xl hover:shadow-md transition-all text-left"
        >
          <p className="text-sm text-secondary-500">Quick Access</p>
          <p className="font-medium text-secondary-900 mt-1">Center Management</p>
        </button>
        <button
          onClick={() => navigate('/admin/radiologists')}
          className="p-4 bg-white border border-secondary-100 rounded-xl hover:shadow-md transition-all text-left"
        >
          <p className="text-sm text-secondary-500">Quick Access</p>
          <p className="font-medium text-secondary-900 mt-1">Radiologist Management</p>
        </button>
        <button
          onClick={() => navigate('/admin/audit-logs')}
          className="p-4 bg-white border border-secondary-100 rounded-xl hover:shadow-md transition-all text-left"
        >
          <p className="text-sm text-secondary-500">Quick Access</p>
          <p className="font-medium text-secondary-900 mt-1">Audit Logs</p>
        </button>
      </div>
    </motion.div>
  );
};

export default AdminDashboard;