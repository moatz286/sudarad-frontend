import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../common/ConfirmDialog';
import { Plus, RefreshCw, FileText, UploadCloud, XCircle, Eye, Trash2, LoaderCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import { formatDate } from '../../lib/formatters';
import { cancelStudyRequest, getStudyRequests } from '../../api/study-requests';
import type { StudyRequest, StudyRequestStatus } from '../../types';
import Button from '../common/Button';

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

const PAGE_SIZE = 20;

/** A center's outgoing study requests, filterable by status, with a cancel action for still-pending ones. */
const StudyRequestList: React.FC = () => {
  const { t } = useTranslation(['studies', 'common']);
  const navigate = useNavigate();
  const [requests, setRequests] = useState<StudyRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<StudyRequestStatus | 'ALL'>('ALL');
  const [page, setPage] = useState(0);
  const [meta, setMeta] = useState({ total: 0, totalPages: 0 });
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState<string | null>(null);

  const STATUS_LABELS: Record<StudyRequestStatus, string> = {
    PENDING: t('studies:requestList.statusPending'),
    UPLOADED: t('studies:requestList.statusUploaded'),
    CANCELLED: t('studies:requestList.statusCancelled'),
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data, meta: pageMeta } = await getStudyRequests(filter === 'ALL' ? undefined : filter, page + 1, PAGE_SIZE);
      setRequests(data);
      setMeta(pageMeta);
    } catch {
      setError(t('studies:requestList.failedToLoad'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, page]);

  useEffect(() => { load(); }, [load]);

  // A filter change starts back at page 0 — a stale page number from a
  // wider result set could otherwise land past the end of a narrower one.
  useEffect(() => { setPage(0); }, [filter]);

  const { confirm, confirmDialog } = useConfirm();

  const handleCancel = async (id: string) => {
    const ok = await confirm({
      title: t('common:confirm.cancelRequest.title'),
      message: t('studies:requestList.confirmCancel'),
      confirmLabel: t('common:confirm.cancelRequest.action'),
    });
    if (!ok) return;
    setCancelling(id);
    try {
      await cancelStudyRequest(id);
      setRequests(rs => rs.map(r => r.id === id ? { ...r, status: 'CANCELLED' } : r));
    } catch {
      setError(t('studies:requestList.failedToCancel'));
    } finally {
      setCancelling(null);
    }
  };

  // Filtering/pagination happen server-side now.
  const visible = requests;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {confirmDialog}
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">{t('studies:requestList.title')}</h1>
          <p className="mt-1 text-secondary-500">{t('studies:requestList.subtitle')}</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="ghost" icon size="md" onClick={load} title={t('studies:requestList.refresh')}>
            <RefreshCw size={18} className="text-secondary-600" />
          </Button>
          <Button variant="primary"
            onClick={() => navigate('/center/study-requests/new')}
            className="inline-flex items-center gap-2"
          >
            <Plus size={16} />
            {t('studies:requestList.newRequest')}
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
          <Button
            key={s}
            variant="ghost"
            onClick={() => setFilter(s)}
            className={cn(
              'px-4 py-1.5 rounded-full text-sm',
              filter === s
                ? 'bg-blue-600 text-white hover:bg-blue-600'
                : 'bg-secondary-100 text-secondary-600 hover:bg-secondary-200',
            )}
          >
            {s === 'ALL' ? t('studies:requestList.all') : STATUS_LABELS[s]}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <LoaderCircle size={32} className="animate-spin text-blue-500" />
        </div>
      ) : visible.length === 0 ? (
        <div className="card p-12 text-center space-y-3">
          <FileText size={40} className="mx-auto text-secondary-300" />
          <p className="text-secondary-500">{t('studies:requestList.noRequestsFound')}</p>
          <Button variant="primary" onClick={() => navigate('/center/study-requests/new')} className="inline-flex items-center gap-2 mt-2">
            <Plus size={16} /> {t('studies:requestList.newRequest')}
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
                <p className="text-xs text-secondary-400 mt-1">{formatDate(req.createdAt)}</p>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 shrink-0">
                {/* Upload DICOM from this request */}
                {req.status === 'PENDING' && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => navigate(`/center/upload?requestId=${req.id}`)}
                    className="gap-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100"
                    title={t('studies:requestList.uploadTitle')}
                  >
                    <UploadCloud size={15} />
                    {t('studies:requestList.upload')}
                  </Button>
                )}

                {/* View uploaded study */}
                {req.status === 'UPLOADED' && req.studyId && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => navigate(`/center/studies/${req.studyId}`)}
                    className="gap-1.5 bg-green-50 text-green-600 hover:bg-green-100"
                  >
                    <Eye size={15} />
                    {t('studies:requestList.viewStudy')}
                  </Button>
                )}

                {/* Cancel */}
                {req.status === 'PENDING' && (
                  <Button
                    variant="ghost"
                    icon
                    size="md"
                    onClick={() => handleCancel(req.id)}
                    disabled={cancelling === req.id}
                    className="hover:bg-red-50 text-secondary-400 hover:text-red-500"
                    title={t('studies:requestList.cancelRequestTitle')}
                  >
                    {cancelling === req.id ? <LoaderCircle size={16} className="animate-spin" /> : <Trash2 size={16} />}
                  </Button>
                )}

                {req.status === 'CANCELLED' && (
                  <XCircle size={18} className="text-secondary-300" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="ghost"
            icon
            size="md"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="rounded-lg"
          >
            <ChevronLeft size={18} />
          </Button>
          <span className="px-4 py-2 bg-secondary-100 rounded-lg text-sm">
            {t('studies:requestList.pageOf', { current: page + 1, total: meta.totalPages })}
          </span>
          <Button
            variant="ghost"
            icon
            size="md"
            onClick={() => setPage((p) => p + 1)}
            disabled={page + 1 >= meta.totalPages}
            className="rounded-lg"
          >
            <ChevronRight size={18} />
          </Button>
        </div>
      )}
    </motion.div>
  );
};

export default StudyRequestList;
