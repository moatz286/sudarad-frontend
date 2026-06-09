import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, FileText, LoaderCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../api/axios';
import type { Report } from '../../types';

const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const role = user?.role ?? 'MEDICAL_CENTER_ADMIN';
  const isRadiologist = role === 'RADIOLOGIST';
  const isAdmin = role === 'SYSTEM_ADMIN';

  useEffect(() => {
    const fetchReports = async () => {
      try {
        setLoading(true);
        const endpoint = isAdmin ? '/reports' : isRadiologist ? '/reports/my' : '/reports/center';
        const response = await api.get(endpoint);
        const data = response.data?.data || response.data || [];
        setReports(Array.isArray(data) ? data : []);
      } catch (err: any) {
        setError(err?.response?.data?.message || 'Failed to load reports.');
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, [isAdmin, isRadiologist]);

  const title = isAdmin ? 'All Reports' : isRadiologist ? 'My Reports' : 'Center Reports';
  const description = isAdmin
    ? 'Review all reports across the platform.'
    : isRadiologist
    ? 'Review reports you have authored and manage outstanding cases.'
    : 'Review the latest reports for your center and track report progress.';

  const buildReportLink = (reportId: string) => {
    if (isRadiologist) return `/radiologist/reports/${reportId}`;
    if (isAdmin) return `/admin/reports/${reportId}`;
    return `/center/reports/${reportId}`;
  };

  const statusClass = (status: Report['status']) => {
    if (status === 'FINAL') return 'bg-green-100 text-green-700';
    if (status === 'DRAFT') return 'bg-amber-100 text-amber-700';
    return 'bg-slate-100 text-slate-600';
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="flex items-center gap-3 text-slate-600">
          <LoaderCircle className="animate-spin" size={22} />
          <span className="text-sm font-medium">Loading reports...</span>
        </div>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-secondary-900">{title}</h1>
        <p className="mt-1 text-secondary-500">{description}</p>
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={16} className="shrink-0" />
          {error}
        </div>
      )}

      {!error && reports.length === 0 && (
        <div className="card flex flex-col items-center justify-center gap-3 py-16 text-center">
          <FileText size={40} className="text-slate-300" />
          <p className="text-lg font-semibold text-slate-700">No reports yet</p>
          <p className="max-w-sm text-sm text-slate-500">
            {isRadiologist
              ? 'Reports you author will appear here once studies are completed.'
              : 'Reports for your center studies will appear here.'}
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {reports.map((report) => (
          <div key={report.id} className="card p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Report ID</p>
                <p className="truncate font-medium text-secondary-900">{report.id}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClass(report.status)}`}>
                {report.status}
              </span>
            </div>

            <dl className="mt-4 space-y-1.5 text-sm">
              <div className="flex gap-2">
                <dt className="text-slate-400">Study:</dt>
                <dd className="font-medium text-slate-700">{report.studyId}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-slate-400">Version:</dt>
                <dd className="font-medium text-slate-700">{report.version}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-slate-400">Date:</dt>
                <dd className="font-medium text-slate-700">
                  {new Date(report.createdAt).toLocaleDateString()}
                </dd>
              </div>
            </dl>

            {report.content && (
              <p className="mt-3 line-clamp-2 text-sm text-slate-500">{report.content}</p>
            )}

            <div className="mt-4">
              <Link to={buildReportLink(report.id)} className="btn-primary inline-block text-sm">
                View Report
              </Link>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
};

export default ReportsPage;
