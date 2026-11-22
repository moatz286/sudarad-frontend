import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileText, LoaderCircle, Trash2, Upload } from 'lucide-react';
import {
  deleteMyReportTemplate,
  getMyReportTemplate,
  uploadMyReportTemplate,
  type CenterReportTemplate,
} from '../../api/centers';
import { getErrorMessage } from '../../lib/utils';
import Button from '../common/Button';

const ACCEPT =
  '.png,.jpg,.jpeg,.pdf,.docx,image/png,image/jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/**
 * Lets a center admin upload the report template that carries the center's
 * logo / letterhead (PNG/JPG image, PDF or DOCX). Images are drawn at the top
 * of the center's patient report PDFs; text extracted from PDF/DOCX files is
 * used as the page header.
 */
const CenterReportTemplateUpload: React.FC = () => {
  const { t } = useTranslation(['settings']);
  const inputRef = useRef<HTMLInputElement>(null);
  const [template, setTemplate] = useState<CenterReportTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setTemplate(await getMyReportTemplate());
    } catch (err) {
      setError(getErrorMessage(err, t('settings:reportTemplate.loadError')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      setTemplate(await uploadMyReportTemplate(file));
    } catch (err) {
      setError(getErrorMessage(err, t('settings:reportTemplate.uploadError')));
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    setError('');
    try {
      await deleteMyReportTemplate();
      setTemplate({ hasTemplate: false, fileName: null, mimeType: null, text: null });
    } catch (err) {
      setError(getErrorMessage(err, t('settings:reportTemplate.removeError')));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="card p-6 flex justify-center">
        <LoaderCircle className="animate-spin text-secondary-400" size={20} />
      </div>
    );
  }

  return (
    <div className="card p-6 space-y-4">
      <div>
        <h2 className="font-semibold text-secondary-800">{t('settings:reportTemplate.title')}</h2>
        <p className="text-sm text-secondary-500 mt-1">{t('settings:reportTemplate.description')}</p>
      </div>

      <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={handleFile} />

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {template?.hasTemplate ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-2xl border border-secondary-200 p-4 max-w-md">
            <FileText size={22} className="text-blue-500 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-secondary-800 truncate">{template.fileName}</p>
              <p className="text-xs text-secondary-400">{template.mimeType}</p>
            </div>
            <Button type="button" variant="ghost" icon onClick={handleRemove} disabled={busy} aria-label={t('settings:reportTemplate.remove')}>
              <Trash2 size={16} className="text-red-500" />
            </Button>
          </div>
          {template.text && (
            <div>
              <p className="text-xs font-medium text-secondary-500 mb-1">{t('settings:reportTemplate.extractedText')}</p>
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-100 p-3 text-xs text-secondary-700">{template.text}</pre>
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm text-secondary-400">{t('settings:reportTemplate.none')}</p>
      )}

      <Button type="button" variant="ghost" onClick={() => inputRef.current?.click()} disabled={busy} className="gap-2 border border-secondary-200">
        {busy ? <LoaderCircle size={16} className="animate-spin" /> : <Upload size={16} />}
        <span className="text-sm">{template?.hasTemplate ? t('settings:reportTemplate.replace') : t('settings:reportTemplate.upload')}</span>
      </Button>
      <p className="text-xs text-secondary-400">{t('settings:reportTemplate.formats')}</p>
    </div>
  );
};

export default CenterReportTemplateUpload;
