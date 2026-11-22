import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../common/ConfirmDialog';
import {
  AlertCircle, Archive, ArchiveRestore, CheckCircle2, ChevronLeft, ChevronRight, FileText, LoaderCircle, MessageSquarePlus,
  X, Plus, Pencil, Trash2, BookTemplate, ChevronDown, Filter, Upload,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getErrorMessage } from '../../lib/utils';
import {
  approveReport, archiveReport, unarchiveReport, getReports, getCenterRadiologistOptions,
  type ReportListMeta, requestSecondOpinion, type RequestSecondOpinionData,
  listMyTemplates, createMyTemplate, updateMyTemplate, deleteMyTemplate, extractTemplateText,
  type SavedTemplate, type SavedTemplatePayload,
} from '../../api/reports';
import type { Report } from '../../types';
import Button from '../common/Button';
import { formatDate } from '../../lib/formatters';

/* ── Second Opinion Modal ─────────────────────────────────────────── */

interface SecondOpinionModalProps {
  report: Report;
  onClose: () => void;
  onSubmitted: () => void;
}

/** Form to request a paid second opinion on a report: reason, specific questions, priority, and an optional offered price for the consulting radiologist. */
const SecondOpinionModal: React.FC<SecondOpinionModalProps> = ({ report, onClose, onSubmitted }) => {
  const { t } = useTranslation(['reports', 'common']);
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
    } catch (err) {
      setError(getErrorMessage(err, t('reports:secondOpinionModal.submitError')));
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
        className="relative w-full max-w-lg rounded-2xl bg-slate-100 p-6 shadow-2xl"
      >
        <Button variant="link" onClick={onClose} className="absolute end-4 top-4 rounded-lg p-1 text-slate-400 hover:text-slate-700">
          <X size={18} />
        </Button>
        <h2 className="text-lg font-bold text-slate-900">{t('reports:secondOpinionModal.title')}</h2>
        <p className="mt-1 text-sm text-slate-500">
          {t('reports:secondOpinionModal.studyId')} <span className="font-medium text-slate-700">{report.studyId}</span>
        </p>
        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle size={15} className="shrink-0" />
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="second-opinion-reason" className="block text-xs font-medium text-slate-600 mb-1">{t('reports:secondOpinionModal.reasonLabel')}</label>
            <textarea
              id="second-opinion-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder={t('reports:secondOpinionModal.reasonPlaceholder')}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none"
            />
          </div>
          <div>
            <label htmlFor="second-opinion-questions" className="block text-xs font-medium text-slate-600 mb-1">{t('reports:secondOpinionModal.questionsLabel')}</label>
            <textarea
              id="second-opinion-questions"
              value={specificQuestions}
              onChange={(e) => setSpecificQuestions(e.target.value)}
              rows={2}
              placeholder={t('reports:secondOpinionModal.questionsPlaceholder')}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none"
            />
          </div>
          <div className="flex gap-4">
            <div className="flex-1">
              <label htmlFor="second-opinion-priority" className="block text-xs font-medium text-slate-600 mb-1">{t('reports:secondOpinionModal.priorityLabel')}</label>
              <select
                id="second-opinion-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'NORMAL' | 'URGENT')}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="NORMAL">{t('reports:secondOpinionModal.priorityNormal')}</option>
                <option value="URGENT">{t('reports:secondOpinionModal.priorityUrgent')}</option>
              </select>
            </div>
            <div className="flex-1">
              <label htmlFor="second-opinion-price" className="block text-xs font-medium text-slate-600 mb-1">{t('reports:secondOpinionModal.priceLabel')}</label>
              <input
                id="second-opinion-price"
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
            <Button variant="ghost" type="button" onClick={onClose} className="border border-slate-200 text-sm text-slate-600 hover:bg-slate-50">
              {t('common:actions.cancel')}
            </Button>
            <Button variant="primary" type="submit" disabled={submitting} className="text-sm flex items-center gap-2">
              {submitting && <LoaderCircle size={14} className="animate-spin" />}
              {t('reports:secondOpinionModal.submitRequest')}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

/* ── Template Form Modal ─────────────────────────────────────────── */

const MODALITIES = ['CT', 'MRI', 'X-Ray', 'Ultrasound', 'PET', 'SPECT', 'Mammography', 'Fluoroscopy', 'Angiography', 'Other'];

interface TemplateModalProps {
  initial?: SavedTemplate | null;
  onClose: () => void;
  onSaved: (t: SavedTemplate) => void;
}

const TemplateModal: React.FC<TemplateModalProps> = ({ initial, onClose, onSaved }) => {
  const { t } = useTranslation(['reports', 'common']);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [modality, setModality] = useState(initial?.modality ?? '');
  const [modalitySubtype, setModalitySubtype] = useState(initial?.modalitySubtype ?? '');
  const [content, setContent] = useState(initial?.content ?? '');
  const [impression, setImpression] = useState(initial?.impression ?? '');
  const [isDefault, setIsDefault] = useState(initial?.isDefault ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [extracting, setExtracting] = useState(false);

  // Fills the template body from a PDF / DOCX / TXT file (text is extracted
  // server-side). Appends to anything already typed; names an untitled
  // template after the file.
  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setExtracting(true);
    setError('');
    try {
      const { text } = await extractTemplateText(file);
      setContent((prev) => (prev.trim() ? `${prev.trim()}\n\n${text}` : text));
      setTitle((prev) => prev.trim() || file.name.replace(/\.[^.]+$/, ''));
    } catch (err) {
      setError(getErrorMessage(err, t('reports:templateModal.uploadFailed')));
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !modality.trim()) { setError(t('reports:templateModal.validationError')); return; }
    setSaving(true);
    setError('');
    try {
      const payload: SavedTemplatePayload = {
        title: title.trim(),
        modality: modality.trim(),
        modalitySubtype: modalitySubtype.trim() || undefined,
        content: content.trim(),
        impression: impression.trim() || undefined,
        isDefault,
      };
      const saved = initial
        ? await updateMyTemplate(initial.id, payload)
        : await createMyTemplate(payload);
      onSaved(saved);
    } catch (err) {
      setError(getErrorMessage(err, t('reports:templateModal.saveError')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-2xl rounded-2xl bg-slate-100 p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        <Button variant="link" onClick={onClose} className="absolute end-4 top-4 rounded-lg p-1 text-slate-400 hover:text-slate-700">
          <X size={18} />
        </Button>
        <h2 className="text-lg font-bold text-slate-900">{initial ? t('reports:templateModal.editTitle') : t('reports:templateModal.newTitle')}</h2>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle size={15} className="shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="template-title" className="block text-xs font-medium text-slate-600 mb-1">{t('reports:templateModal.titleLabel')}</label>
            <input
              id="template-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('reports:templateModal.titlePlaceholder')}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex gap-4">
            <div className="flex-1">
              <label htmlFor="template-modality" className="block text-xs font-medium text-slate-600 mb-1">{t('reports:templateModal.modalityLabel')}</label>
              <select
                id="template-modality"
                value={modality}
                onChange={(e) => setModality(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="">{t('reports:templateModal.modalityPlaceholder')}</option>
                {MODALITIES.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div className="flex-1">
              <label htmlFor="template-subtype" className="block text-xs font-medium text-slate-600 mb-1">{t('reports:templateModal.subtypeLabel')}</label>
              <input
                id="template-subtype"
                value={modalitySubtype}
                onChange={(e) => setModalitySubtype(e.target.value)}
                placeholder={t('reports:templateModal.subtypePlaceholder')}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label htmlFor="template-content" className="block text-xs font-medium text-slate-600">{t('reports:templateModal.contentLabel')}</label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                className="hidden"
                onChange={handleFile}
              />
              <Button
                type="button"
                variant="ghost"
                onClick={() => fileInputRef.current?.click()}
                disabled={extracting}
                title={t('reports:templateModal.uploadHint')}
                className="gap-1 border border-slate-200 text-xs"
              >
                {extracting ? <LoaderCircle size={14} className="animate-spin" /> : <Upload size={14} />}
                {t('reports:templateModal.uploadFile')}
              </Button>
            </div>
            <textarea
              id="template-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={6}
              placeholder={t('reports:templateModal.contentPlaceholder')}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-y"
            />
          </div>

          <div>
            <label htmlFor="template-impression" className="block text-xs font-medium text-slate-600 mb-1">{t('reports:templateModal.impressionLabel')}</label>
            <textarea
              id="template-impression"
              value={impression}
              onChange={(e) => setImpression(e.target.value)}
              rows={3}
              placeholder={t('reports:templateModal.impressionPlaceholder')}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-y"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-slate-700">{t('reports:templateModal.markDefault')}</span>
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" type="button" onClick={onClose} className="border border-slate-200 text-sm text-slate-600 hover:bg-slate-50">
              {t('common:actions.cancel')}
            </Button>
            <Button variant="primary" type="submit" disabled={saving} className="text-sm flex items-center gap-2">
              {saving && <LoaderCircle size={14} className="animate-spin" />}
              {initial ? t('reports:templateModal.saveChanges') : t('reports:templateModal.createTemplate')}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

/* ── Templates Tab ───────────────────────────────────────────────── */

const TemplatesTab: React.FC = () => {
  const { t } = useTranslation(['reports', 'common']);
  const [templates, setTemplates] = useState<SavedTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<SavedTemplate | null | undefined>(undefined);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setTemplates(await listMyTemplates());
    } catch {
      setError(t('reports:templates.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const handleSaved = (t: SavedTemplate) => {
    setTemplates(prev => {
      const idx = prev.findIndex(x => x.id === t.id);
      if (idx >= 0) { const next = [...prev]; next[idx] = t; return next; }
      return [t, ...prev];
    });
    setEditing(undefined);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t('reports:templates.deleteConfirm'))) return;
    setDeletingId(id);
    try {
      await deleteMyTemplate(id);
      setTemplates(prev => prev.filter(tpl => tpl.id !== id));
    } catch {
      setError(t('reports:templates.deleteError'));
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[30vh] items-center justify-center">
        <LoaderCircle className="animate-spin text-slate-400" size={22} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {t('reports:templates.savedCount', { count: templates.length })}
        </p>
        <Button variant="primary" onClick={() => setEditing(null)} className="text-sm flex items-center gap-2">
          <Plus size={15} />
          {t('reports:templates.newTemplate')}
        </Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          <AlertCircle size={15} className="shrink-0" />
          {error}
        </div>
      )}

      {templates.length === 0 && !error && (
        <div className="card flex flex-col items-center justify-center gap-3 py-14 text-center">
          <BookTemplate size={38} className="text-slate-300" />
          <p className="font-semibold text-slate-700">{t('reports:templates.emptyTitle')}</p>
          <p className="max-w-sm text-sm text-slate-500">
            {t('reports:templates.emptyDesc')}
          </p>
          <Button variant="primary" onClick={() => setEditing(null)} className="text-sm flex items-center gap-2 mt-1">
            <Plus size={15} />
            {t('reports:templates.createFirst')}
          </Button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {templates.map(tpl => (
          <div key={tpl.id} className="card min-w-0 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-slate-900 truncate">{tpl.title}</span>
                  {tpl.isDefault && (
                    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-300">{t('reports:templates.default')}</span>
                  )}
                </div>
                <div className="mt-1 flex items-center gap-2 flex-wrap">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{tpl.modality}</span>
                  {tpl.modalitySubtype && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">{tpl.modalitySubtype}</span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  variant="ghost"
                  icon
                  size="sm"
                  onClick={() => setEditing(tpl)}
                  className="rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                  title={t('common:actions.edit')}
                >
                  <Pencil size={15} />
                </Button>
                <Button
                  variant="ghost"
                  icon
                  size="sm"
                  onClick={() => handleDelete(tpl.id)}
                  disabled={deletingId === tpl.id}
                  className="rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                  title={t('common:actions.delete')}
                >
                  {deletingId === tpl.id ? <LoaderCircle size={15} className="animate-spin" /> : <Trash2 size={15} />}
                </Button>
              </div>
            </div>

            {tpl.content && (
              <p className="mt-3 text-sm text-slate-500 line-clamp-3">{tpl.content}</p>
            )}
            {tpl.impression && (
              <p className="mt-1 text-xs text-slate-400 line-clamp-2 italic">{tpl.impression}</p>
            )}
            <p className="mt-3 text-xs text-slate-300">
              {t('reports:templates.updated', { date: formatDate(tpl.updatedAt) })}
            </p>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {editing !== undefined && (
          <TemplateModal
            initial={editing}
            onClose={() => setEditing(undefined)}
            onSaved={handleSaved}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

/* ── Filters ─────────────────────────────────────────────────────── */

interface ReportFilters {
  status: string;
  dateFrom: string;
  dateTo: string;
  modality: string;
  radiologistId: string;
  archived: boolean;
}

const EMPTY_FILTERS: ReportFilters = {
  status: '', dateFrom: '', dateTo: '', modality: '', radiologistId: '', archived: false,
};

const PAGE_SIZE = 20;

// Filtering/pagination happen server-side (see FindReportsQueryDto on the
// backend) — filter changes are debounced before triggering a fetch so
// typing in the modality/date fields doesn't fire a request per keystroke.
const FILTER_DEBOUNCE_MS = 400;

/* ── Main Page ────────────────────────────────────────────────────── */

/**
 * List of reports for the current user's role (center sees their studies'
 * reports; radiologist sees their own), with filtering, a saved-templates
 * manager (create/edit/delete boilerplate used when drafting reports), and
 * radiologist-only actions to approve a registrar-drafted report or request
 * a second opinion via {@link SecondOpinionModal}.
 */
const ReportsPage: React.FC = () => {
  const { t } = useTranslation(['reports', 'common']);
  const { user } = useAuth();
  const [tab, setTab] = useState<'reports' | 'templates'>('reports');
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [approvedIds, setApprovedIds] = useState<Set<string>>(new Set());
  const [secondOpinionReport, setSecondOpinionReport] = useState<Report | null>(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [filters, setFilters] = useState<ReportFilters>(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<ReportListMeta>({ total: 0, page: 1, limit: PAGE_SIZE, totalPages: 0 });
  const [radiologistOptions, setRadiologistOptions] = useState<{ id: string; name: string }[]>([]);

  const role = user?.role ?? 'MEDICAL_CENTER_ADMIN';
  const isRadiologist = role === 'RADIOLOGIST';
  const isAdmin = role === 'SYSTEM_ADMIN';
  const isCenter = role === 'MEDICAL_CENTER_ADMIN';

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const endpoint = isAdmin ? '/reports' : isRadiologist ? '/reports/my' : '/reports/center';
      const { data: list, meta: pageMeta } = await getReports(endpoint, {
        page,
        limit: PAGE_SIZE,
        status: filters.status || undefined,
        startDate: filters.dateFrom || undefined,
        endDate: filters.dateTo || undefined,
        modality: filters.modality || undefined,
        radiologistId: filters.radiologistId || undefined,
        archived: filters.archived,
      });
      setReports(list);
      setMeta(pageMeta);
      const alreadyApproved = new Set(
        list.filter((r) => r.metadata?.approvedAt).map((r) => r.id)
      );
      setApprovedIds(alreadyApproved);
    } catch (err) {
      setError(getErrorMessage(err, t('reports:list.loadError')));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isRadiologist, page, filters, t]);

  // Debounced so typing in a text/date filter doesn't fire a request per keystroke.
  useEffect(() => {
    const timeout = setTimeout(fetchReports, FILTER_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [fetchReports]);

  // Any filter change starts back at page 1 — a stale page number from a
  // wider result set could otherwise land past the end of a narrower one.
  useEffect(() => {
    setPage(1);
  }, [filters.status, filters.dateFrom, filters.dateTo, filters.modality, filters.radiologistId, filters.archived]);

  // Radiologist dropdown options — fetched once, independent of the current
  // filters/page, so the list of choices doesn't shrink as filters narrow
  // the visible reports.
  useEffect(() => {
    if (!isCenter) return;
    getCenterRadiologistOptions().then(setRadiologistOptions).catch(() => {});
  }, [isCenter]);

  const { confirm, confirmDialog } = useConfirm();

  const handleApprove = async (report: Report) => {
    const ok = await confirm({
      title: t('common:confirm.approveReport.title'),
      message: t('common:confirm.approveReport.body'),
      confirmLabel: t('common:confirm.approveReport.action'),
      tone: 'primary',
    });
    if (!ok) return;
    setApprovingId(report.id);
    try {
      await approveReport(report.id);
      setApprovedIds((prev) => new Set(prev).add(report.id));
      showSuccess(t('reports:list.approveSuccess'));
    } catch (err) {
      setError(getErrorMessage(err, t('reports:list.approveError')));
    } finally {
      setApprovingId(null);
    }
  };

  const handleToggleArchive = async (report: Report) => {
    setArchivingId(report.id);
    try {
      const updated = report.archivedAt ? await unarchiveReport(report.id) : await archiveReport(report.id);
      setReports((prev) => prev.map((r) => (r.id === report.id ? { ...r, archivedAt: updated.archivedAt } : r)));
      showSuccess(report.archivedAt ? t('reports:list.unarchiveSuccess') : t('reports:list.archiveSuccess'));
    } catch (err) {
      setError(getErrorMessage(err, t('reports:list.archiveError')));
    } finally {
      setArchivingId(null);
    }
  };

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  const title = isAdmin ? t('reports:list.titleAdmin') : isRadiologist ? t('reports:list.titleRadiologist') : t('reports:list.titleCenter');
  const description = isAdmin
    ? t('reports:list.descriptionAdmin')
    : isRadiologist
    ? t('reports:list.descriptionRadiologist')
    : t('reports:list.descriptionCenter');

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

  const hasActiveFilters = Object.values(filters).some(Boolean);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
      {confirmDialog}
        <div className="flex items-center gap-3 text-slate-600">
          <LoaderCircle className="animate-spin" size={22} />
          <span className="text-sm font-medium">{t('reports:list.loading')}</span>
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

      {/* Tabs — only radiologist sees Templates */}
      {isRadiologist && (
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1 w-fit">
          {(['reports', 'templates'] as const).map(tabKey => (
            <Button
              key={tabKey}
              variant="ghost"
              size="xs"
              onClick={() => setTab(tabKey)}
              className={`rounded-lg capitalize ${
                tab === tabKey ? 'bg-slate-100 text-slate-900 shadow-sm hover:bg-slate-100' : 'text-slate-500 hover:text-slate-700 hover:bg-transparent'
              }`}
            >
              {tabKey === 'templates' ? t('reports:list.tabTemplates') : t('reports:list.tabReports')}
            </Button>
          ))}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={16} className="shrink-0" />
          <span className="flex-1">{error}</span>
          <Button variant="link" onClick={fetchReports} className="shrink-0 text-sm font-medium text-red-700 underline hover:text-red-800">
            {t('reports:list.retry')}
          </Button>
        </div>
      )}

      {successMessage && (
        <div className="flex items-center gap-3 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 size={16} className="shrink-0" />
          {successMessage}
        </div>
      )}

      {/* Templates Tab */}
      {tab === 'templates' && isRadiologist && <TemplatesTab />}

      {/* Reports Tab */}
      {tab === 'reports' && (
        <>
          {/* Filter bar */}
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="ghost"
              onClick={() => setShowFilters(v => !v)}
              className={`gap-2 rounded-xl border px-3 py-1.5 text-sm ${
                hasActiveFilters
                  ? 'border-blue-300 bg-blue-50 text-blue-300 hover:bg-blue-50'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Filter size={14} />
              {t('reports:list.filters.button')}
              {hasActiveFilters && (
                <span className="ms-0.5 rounded-full bg-blue-600 px-1.5 py-0.5 text-xs text-white leading-none">
                  {Object.values(filters).filter(Boolean).length}
                </span>
              )}
              <ChevronDown size={13} className={`transition-transform ${showFilters ? 'rotate-180' : ''}`} />
            </Button>

            {hasActiveFilters && (
              <Button
                variant="link"
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="text-xs text-slate-400 hover:text-slate-600 underline"
              >
                {t('reports:list.filters.clear')}
              </Button>
            )}

            <span className="ms-auto text-sm text-slate-400">
              {meta.total === 0
                ? t('reports:list.countEmpty')
                : t('reports:list.count', {
                    from: (meta.page - 1) * meta.limit + 1,
                    to: Math.min(meta.page * meta.limit, meta.total),
                    total: meta.total,
                  })}
            </span>
          </div>

          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="card p-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <div>
                    <label htmlFor="reports-filter-status" className="block text-xs font-medium text-slate-500 mb-1">{t('reports:list.filters.status')}</label>
                    <select
                      id="reports-filter-status"
                      value={filters.status}
                      onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-400 focus:outline-none"
                    >
                      <option value="">{t('reports:list.filters.statusAll')}</option>
                      <option value="DRAFT">{t('reports:list.filters.statusDraft')}</option>
                      <option value="FINAL">{t('reports:list.filters.statusFinal')}</option>
                      <option value="AMENDED">{t('reports:list.filters.statusAmended')}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reports-filter-modality" className="block text-xs font-medium text-slate-500 mb-1">{t('reports:list.filters.modality')}</label>
                    <input
                      id="reports-filter-modality"
                      value={filters.modality}
                      onChange={e => setFilters(f => ({ ...f, modality: e.target.value }))}
                      placeholder={t('reports:list.filters.modalityPlaceholder')}
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reports-filter-from" className="block text-xs font-medium text-slate-500 mb-1">{t('reports:list.filters.from')}</label>
                    <input
                      id="reports-filter-from"
                      type="date"
                      value={filters.dateFrom}
                      onChange={e => setFilters(f => ({ ...f, dateFrom: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reports-filter-to" className="block text-xs font-medium text-slate-500 mb-1">{t('reports:list.filters.to')}</label>
                    <input
                      id="reports-filter-to"
                      type="date"
                      value={filters.dateTo}
                      onChange={e => setFilters(f => ({ ...f, dateTo: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-400 focus:outline-none"
                    />
                  </div>
                  {!isRadiologist && (
                    <div>
                      <label htmlFor="reports-filter-radiologist" className="block text-xs font-medium text-slate-500 mb-1">{t('reports:list.filters.radiologist')}</label>
                      <select
                        id="reports-filter-radiologist"
                        value={filters.radiologistId}
                        onChange={e => setFilters(f => ({ ...f, radiologistId: e.target.value }))}
                        className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-400 focus:outline-none"
                      >
                        <option value="">{t('reports:list.filters.radiologistAll')}</option>
                        {radiologistOptions.map((rad) => (
                          <option key={rad.id} value={rad.id}>{rad.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  {!isRadiologist && (
                    <div className="flex items-end pb-1.5">
                      <label className="flex items-center gap-2 text-sm text-slate-600">
                        <input
                          type="checkbox"
                          checked={filters.archived}
                          onChange={e => setFilters(f => ({ ...f, archived: e.target.checked }))}
                        />
                        {t('reports:list.filters.showArchived')}
                      </label>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {reports.length === 0 && !error && (
            <div className="card flex flex-col items-center justify-center gap-3 py-16 text-center">
              <FileText size={40} className="text-slate-300" />
              <p className="text-lg font-semibold text-slate-700">
                {hasActiveFilters ? t('reports:list.emptyFilteredTitle') : t('reports:list.emptyDefaultTitle')}
              </p>
              <p className="max-w-sm text-sm text-slate-500">
                {hasActiveFilters
                  ? t('reports:list.emptyFilteredDesc')
                  : isRadiologist
                  ? t('reports:list.emptyDescRadiologist')
                  : t('reports:list.emptyDescOther')}
              </p>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            {reports.map((report) => {
              const isApproved = approvedIds.has(report.id);
              const isFinal = report.status === 'FINAL';

              return (
                <div key={report.id} className="card min-w-0 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{t('reports:list.card.reportId')}</p>
                      <p className="truncate font-medium text-secondary-900">{report.id}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {isApproved && (
                        <span className="flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-300">
                          <CheckCircle2 size={11} />
                          {t('reports:list.card.approved')}
                        </span>
                      )}
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClass(report.status)}`}>
                        {report.status}
                      </span>
                      {report.archivedAt && (
                        <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
                          <Archive size={11} />
                          {t('reports:list.card.archived')}
                        </span>
                      )}
                    </div>
                  </div>

                  <dl className="mt-4 space-y-1.5 text-sm">
                    <div className="flex gap-2">
                      <dt className="shrink-0 text-slate-400">{t('reports:list.card.study')}</dt>
                      <dd className="min-w-0 break-all font-medium text-slate-700">{report.studyId}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="shrink-0 text-slate-400">{t('reports:list.card.version')}</dt>
                      <dd className="font-medium text-slate-700">{report.version}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="shrink-0 text-slate-400">{t('reports:list.card.date')}</dt>
                      <dd className="font-medium text-slate-700">
                        {formatDate(report.createdAt)}
                      </dd>
                    </div>
                  </dl>

                  {report.content && (
                    <p className="mt-3 line-clamp-2 text-sm text-slate-500">{report.content}</p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Link to={buildReportLink(report.id)} className="btn-primary inline-block text-sm">
                      {t('reports:list.card.viewReport')}
                    </Link>

                    {isCenter && isFinal && (
                      <>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => handleApprove(report)}
                          disabled={isApproved || approvingId === report.id}
                          className={`gap-1.5 rounded-xl border ${
                            isApproved
                              ? 'border-blue-200 bg-blue-50 text-blue-600 cursor-default hover:bg-blue-50'
                              : 'border-green-200 text-green-700 hover:bg-green-50'
                          }`}
                        >
                          {approvingId === report.id ? (
                            <LoaderCircle size={13} className="animate-spin" />
                          ) : (
                            <CheckCircle2 size={13} />
                          )}
                          {isApproved ? t('reports:list.card.approved') : t('reports:list.card.approve')}
                        </Button>

                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setSecondOpinionReport(report)}
                          className="gap-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          <MessageSquarePlus size={13} />
                          {t('reports:list.card.secondOpinion')}
                        </Button>
                      </>
                    )}

                    {(isCenter || isAdmin) && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => handleToggleArchive(report)}
                        disabled={archivingId === report.id}
                        className="gap-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        {archivingId === report.id ? (
                          <LoaderCircle size={13} className="animate-spin" />
                        ) : report.archivedAt ? (
                          <ArchiveRestore size={13} />
                        ) : (
                          <Archive size={13} />
                        )}
                        {report.archivedAt ? t('reports:list.card.unarchive') : t('reports:list.card.archive')}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {meta.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={meta.page <= 1}
                className="gap-1 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft size={14} />
                {t('reports:list.pagination.prev')}
              </Button>
              <span className="text-sm text-slate-500">
                {t('reports:list.pagination.pageOf', { page: meta.page, totalPages: meta.totalPages })}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                disabled={meta.page >= meta.totalPages}
                className="gap-1 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                {t('reports:list.pagination.next')}
                <ChevronRight size={14} />
              </Button>
            </div>
          )}
        </>
      )}

      <AnimatePresence>
        {secondOpinionReport && (
          <SecondOpinionModal
            report={secondOpinionReport}
            onClose={() => setSecondOpinionReport(null)}
            onSubmitted={() => {
              setSecondOpinionReport(null);
              showSuccess(t('reports:list.secondOpinionSuccess'));
            }}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default ReportsPage;
