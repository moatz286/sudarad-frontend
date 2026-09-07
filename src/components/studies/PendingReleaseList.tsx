import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { LoaderCircle, RefreshCw, Send } from 'lucide-react';
import { toast } from 'react-toastify';
import { formatDate } from '../../lib/formatters';
import { getErrorMessage } from '../../lib/utils';
import { bulkReleaseStudies, getPendingRelease } from '../../api/studies';
import type { PendingReleaseItem } from '../../types';
import Button from '../common/Button';

/** Center-scoped queue of finalized-but-not-yet-released studies, with a
 *  bulk release action. Individual release/revoke with the full confirm
 *  dialog lives on the study detail page (StudyDetails.tsx) — this list is
 *  for triage and batch clearing, not the primary release surface. */
const PendingReleaseList: React.FC = () => {
  const { t } = useTranslation(['studies', 'common']);
  const navigate = useNavigate();
  const [items, setItems] = useState<PendingReleaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkConsentConfirmed, setBulkConsentConfirmed] = useState(false);
  const [releasing, setReleasing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await getPendingRelease(1, 50);
      setItems(data);
      setSelected(new Set());
    } catch {
      setError(t('studies:pendingRelease.failedToLoad'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const toggle = (studyId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(studyId)) next.delete(studyId); else next.add(studyId);
      return next;
    });
  };

  const allSelectedHaveConsent = items
    .filter((i) => selected.has(i.studyId))
    .every((i) => i.consentCaptured);

  const handleBulkRelease = async () => {
    if (selected.size === 0) return;
    setReleasing(true);
    try {
      const results = await bulkReleaseStudies(Array.from(selected), bulkConsentConfirmed);
      const failed = results.filter((r) => !r.success);
      if (failed.length > 0) {
        toast.error(t('studies:pendingRelease.someFailed', { count: failed.length }), { position: 'top-center' });
      } else {
        toast.success(t('studies:pendingRelease.bulkReleaseSuccess', { count: results.length }), { position: 'top-center' });
      }
      setBulkConsentConfirmed(false);
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, t('studies:pendingRelease.bulkReleaseFailed')), { position: 'top-center' });
    } finally {
      setReleasing(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">{t('studies:pendingRelease.title')}</h1>
          <p className="mt-1 text-secondary-500">{t('studies:pendingRelease.subtitle')}</p>
        </div>
        <Button variant="ghost" icon size="md" onClick={load} title={t('studies:pendingRelease.refresh')}>
          <RefreshCw size={18} className="text-secondary-600" />
        </Button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      )}

      {selected.size > 0 && (
        <div className="card p-4 flex flex-col md:flex-row md:items-center gap-3 justify-between bg-blue-50/50">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-secondary-900">
              {t('studies:pendingRelease.selectedCount', { count: selected.size })}
            </span>
            {!allSelectedHaveConsent && (
              <label className="flex items-center gap-2 text-sm text-secondary-700">
                <input
                  type="checkbox"
                  checked={bulkConsentConfirmed}
                  onChange={(e) => setBulkConsentConfirmed(e.target.checked)}
                />
                {t('studies:pendingRelease.bulkConsentLabel')}
              </label>
            )}
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={handleBulkRelease}
            loading={releasing}
            disabled={!allSelectedHaveConsent && !bulkConsentConfirmed}
          >
            <Send size={14} className="me-1.5" />
            {t('studies:pendingRelease.releaseSelected')}
          </Button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <LoaderCircle size={32} className="animate-spin text-blue-500" />
        </div>
      ) : items.length === 0 ? (
        <div className="card p-12 text-center space-y-3">
          <Send size={40} className="mx-auto text-secondary-300" />
          <p className="text-secondary-500">{t('studies:pendingRelease.empty')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.studyId} className="card p-5 flex flex-col md:flex-row md:items-center gap-4">
              <input
                type="checkbox"
                checked={selected.has(item.studyId)}
                onChange={() => toggle(item.studyId)}
                className="shrink-0"
              />

              <div className="flex-1 min-w-0 cursor-pointer" onClick={() => navigate(`/center/studies/${item.studyId}`)}>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-sm text-secondary-900">{item.maskedPhone ?? '—'}</span>
                  <span className={item.consentCaptured
                    ? 'px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700'
                    : 'px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600'}>
                    {item.consentCaptured ? t('studies:details.consentCaptured') : t('studies:details.consentMissing')}
                  </span>
                  {item.recommendClinicalDelivery && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                      {t('studies:pendingRelease.recommendClinicalDeliveryBadge')}
                    </span>
                  )}
                </div>
                <p className="text-xs text-secondary-400 mt-1">
                  {item.finalizedAt ? formatDate(item.finalizedAt) : ''}
                </p>
              </div>

              <Button variant="secondary" size="sm" onClick={() => navigate(`/center/studies/${item.studyId}`)}>
                {t('studies:pendingRelease.review')}
              </Button>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
};

export default PendingReleaseList;
