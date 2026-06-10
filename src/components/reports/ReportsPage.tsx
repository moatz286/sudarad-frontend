import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, CheckCircle2, FileText, LoaderCircle, MessageSquarePlus, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../api/axios';
import { approveReport, requestSecondOpinion, type RequestSecondOpinionData } from '../../api/reports';
import type { Report } from '../../types';

/* ── Second Opinion Modal ─────────────────────────────────────────── */

interface SecondOpinionModalProps {
  report: Report;
  onClose: () => void;
  onSubmitted: () => void;
}

const SecondOpinionModal: React.FC<SecondOpinionModalProps> = ({ report, onClose, onSubmitted }) => {
  const [reason, setReason] = useState('');
  const [specificQuestions, setSpecificQuestions] = useState('');
  const [priority, setPriority] = useState<'NORMAL' | 'URGENT'>('NORMAL');
  const [offeredPrice, setOfferedPrice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload: RequestSecondOpinionData = {
        studyId: report.studyId,
        originalReportId: report.id,
        reason: reason.trim() || undefined,
        specificQuestions: specificQuestions.trim() || undefined,
        priority,
        offeredPrice: offeredPrice ? parseFloat(offeredPrice) : undefined,
      };
      await requestSecondOpinion(payload);
      onSubmitted();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:text-slate-700"
        >
          <X size={18} />
        </button>

        <h2 className="text-lg font-bold text-slate-900">Request Second Opinion</h2>
        <p className="mt-1 text-sm text-slate-500">
          Study ID: <span className="font-medium text-slate-700">{report.studyId}</span>
        </p>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle size={15} className="shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Reason</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="Why is a second opinion needed?"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Specific Questions (optional)</label>
            <textarea
              value={specificQuestions}
              onChange={(e) => setSpecificQuestions(e.target.value)}
              rows={2}
              placeholder="Any specific questions for the radiologist?"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none"
            />
          </div>

          <div className="flex gap-4">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-600 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'NORMAL' | 'URGENT')}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="NORMAL">Normal</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-600 mb-1">Offered Price (SDG, optional)</label>
              <input
                type="number"
                min="0"
                value={offeredPrice}
                onChange={(e) => setOfferedPrice(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary text-sm flex items-center gap-2"
            >
              {submitting && <LoaderCircle size={14} className="animate-spin" />}
              Submit Request
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

/* ── Main Page ────────────────────────────────────────────────────── */

const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [approvedIds, setApprovedIds] = useState<Set<string>>(new Set());
  const [secondOpinionReport, setSecondOpinionReport] = useState<Report | null>(null);
  const [successMessage, setSuccessMessage] = useState('');

  const role = user?.role ?? 'MEDICAL_CENTER_ADMIN';
  const isRadiologist = role === 'RADIOLOGIST';
  const isAdmin = role === 'SYSTEM_ADMIN';
  const isCenter = role === 'MEDICAL_CENTER_ADMIN';

  useEffect(() => {
    const fetchReports = async () => {
      try {
        setLoading(true);
        const endpoint = isAdmin ? '/reports' : isRadiologist ? '/reports/my' : '/reports/center';
        const response = await api.get(endpoint);
        const data = response.data?.data || response.data || [];
        const list: Report[] = Array.isArray(data) ? data : [];
        setReports(list);
        // Pre-populate already-approved reports from metadata
        const alreadyApproved = new Set(
          list
            .filter((r) => (r.metadata as any)?.approvedAt)
            .map((r) => r.id)
        );
        setApprovedIds(alreadyApproved);
      } catch (err: any) {
        setError(err?.response?.data?.message || 'Failed to load reports.');
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, [isAdmin, isRadiologist]);

  const handleApprove = async (report: Report) => {
    setApprovingId(report.id);
    try {
      await approveReport(report.id);
      setApprovedIds((prev) => new Set(prev).add(report.id));
      showSuccess('Report approved successfully.');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to approve report.');
    } finally {
      setApprovingId(null);
    }
  };

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 3000);
  };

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

      {successMessage && (
        <div className="flex items-center gap-3 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 size={16} className="shrink-0" />
          {successMessage}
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
        {reports.map((report) => {
          const isApproved = approvedIds.has(report.id);
          const isFinal = report.status === 'FINAL';

          return (
            <div key={report.id} className="card p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Report ID</p>
                  <p className="truncate font-medium text-secondary-900">{report.id}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {isApproved && (
                    <span className="flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                      <CheckCircle2 size={11} />
                      Approved
                    </span>
                  )}
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClass(report.status)}`}>
                    {report.status}
                  </span>
                </div>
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

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link to={buildReportLink(report.id)} className="btn-primary inline-block text-sm">
                  View Report
                </Link>

                {isCenter && isFinal && (
                  <>
                    <button
                      onClick={() => handleApprove(report)}
                      disabled={isApproved || approvingId === report.id}
                      className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-medium transition-colors ${
                        isApproved
                          ? 'border-blue-200 bg-blue-50 text-blue-600 cursor-default'
                          : 'border-green-200 text-green-700 hover:bg-green-50'
                      }`}
                    >
                      {approvingId === report.id ? (
                        <LoaderCircle size={13} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={13} />
                      )}
                      {isApproved ? 'Approved' : 'Approve'}
                    </button>

                    <button
                      onClick={() => setSecondOpinionReport(report)}
                      className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
                    >
                      <MessageSquarePlus size={13} />
                      2nd Opinion
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <AnimatePresence>
        {secondOpinionReport && (
          <SecondOpinionModal
            report={secondOpinionReport}
            onClose={() => setSecondOpinionReport(null)}
            onSubmitted={() => {
              setSecondOpinionReport(null);
              showSuccess('Second opinion request submitted successfully.');
            }}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default ReportsPage;
