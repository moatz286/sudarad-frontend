import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, RefreshCw, FileText, UploadCloud, XCircle, Eye, Trash2, LoaderCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import { cancelStudyRequest, getStudyRequests } from '../../api/study-requests';
import type { StudyRequest, StudyRequestStatus } from '../../types';
import Button from '../common/Button';

const STATUS_LABELS: Record<StudyRequestStatus, string> = {
  PENDING: 'Pending',
  UPLOADED: 'Uploaded',
  CANCELLED: 'Cancelled',
};

const STATUS_COLORS: Record<StudyRequestStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-700',
  UPLOADED: 'bg-green-100 text-green-700',
  CANCELLED: 'bg-secondary-100 text-secondary-500',
};

const MODALITY_COLORS: Record<string, string> = {
  CT: 'bg-cyan-500/15 text-cyan-300',
  MRI: 'bg-blue-500/15 text-blue-300',
  XRAY: 'bg-purple-500/15 text-purple-300',
  FLUOROSCOPY: 'bg-emerald-500/15 text-emerald-300',
};

const modalityClass = (modality: string) =>
  MODALITY_COLORS[modality] ?? 'bg-secondary-100 text-secondary-400';

const StudyRequestList: React.FC = () => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<StudyRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<StudyRequestStatus | 'ALL'>('ALL');
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getStudyRequests(filter === 'ALL' ? undefined : filter);
      setRequests(data);
    } catch {
      setError('Failed to load study requests.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const handleCancel = async (id: string) => {
    if (!confirm('Cancel this study request?')) return;
    setCancelling(id);
    try {
      await cancelStudyRequest(id);
      setRequests(rs => rs.map(r => r.id === id ? { ...r, status: 'CANCELLED' } : r));
    } catch {
      setError('Failed to cancel request.');
    } finally {
      setCancelling(null);
    }
  };

  const visible = requests.filter(r => filter === 'ALL' || r.status === filter);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">Study Requests</h1>
          <p className="mt-1 text-secondary-500">Clinical requests submitted before DICOM upload</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={load} className="p-2 hover:bg-secondary-100 rounded-xl transition-colors" title="Refresh">
            <RefreshCw size={18} className="text-secondary-600" />
          </button>
          <Button variant="primary"
            onClick={() => navigate('/center/study-requests/new')}
            className="inline-flex items-center gap-2"
          >
            <Plus size={16} />
            New Request
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex gap-2 flex-wrap">
        {(['ALL', 'PENDING', 'UPLOADED', 'CANCELLED'] as const).map(s => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={cn(
              'px-4 py-1.5 rounded-full text-sm font-medium transition-colors',
              filter === s
                ? 'bg-blue-600 text-white'
                : 'bg-secondary-100 text-secondary-600 hover:bg-secondary-200',
            )}
          >
            {s === 'ALL' ? 'All' : STATUS_LABELS[s]}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <LoaderCircle size={32} className="animate-spin text-blue-500" />
        </div>
      ) : visible.length === 0 ? (
        <div className="card p-12 text-center space-y-3">
          <FileText size={40} className="mx-auto text-secondary-300" />
          <p className="text-secondary-500">No study requests found.</p>
          <Button variant="primary" onClick={() => navigate('/center/study-requests/new')} className="inline-flex items-center gap-2 mt-2">
            <Plus size={16} /> New Request
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map(req => (
            <div key={req.id} className="card p-5 flex flex-col md:flex-row md:items-center gap-4">
              {/* Request image thumbnail */}
              {req.requestImageUrl && (
                <img
                  src={req.requestImageUrl}
                  alt="Request doc"
                  className="w-16 h-16 rounded-xl object-cover border border-secondary-100 shrink-0"
                />
              )}

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-secondary-900 truncate">{req.patientName}</span>
                  <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', STATUS_COLORS[req.status])}>
                    {STATUS_LABELS[req.status]}
                  </span>
                  <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', modalityClass(req.modality))}>{req.modality}</span>
                </div>
                <p className="text-sm text-secondary-500 mt-1 line-clamp-1">{req.clinicalQuestion}</p>
                <p className="text-xs text-secondary-400 mt-1">{new Date(req.createdAt).toLocaleDateString()}</p>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 shrink-0">
                {/* Upload DICOM from this request */}
                {req.status === 'PENDING' && (
                  <button
                    onClick={() => navigate(`/center/upload?requestId=${req.id}`)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-600 text-sm font-medium hover:bg-blue-100 transition-colors"
                    title="Upload DICOM for this request"
                  >
                    <UploadCloud size={15} />
                    Upload
                  </button>
                )}

                {/* View uploaded study */}
                {req.status === 'UPLOADED' && req.studyId && (
                  <button
                    onClick={() => navigate(`/center/studies/${req.studyId}`)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-green-50 text-green-600 text-sm font-medium hover:bg-green-100 transition-colors"
                  >
                    <Eye size={15} />
                    View Study
                  </button>
                )}

                {/* Cancel */}
                {req.status === 'PENDING' && (
                  <button
                    onClick={() => handleCancel(req.id)}
                    disabled={cancelling === req.id}
                    className="p-2 rounded-xl hover:bg-red-50 text-secondary-400 hover:text-red-500 transition-colors disabled:opacity-50"
                    title="Cancel request"
                  >
                    {cancelling === req.id ? <LoaderCircle size={16} className="animate-spin" /> : <Trash2 size={16} />}
                  </button>
                )}

                {req.status === 'CANCELLED' && (
                  <XCircle size={18} className="text-secondary-300" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
};

export default StudyRequestList;
