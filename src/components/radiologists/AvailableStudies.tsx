import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Banknote, Clock, Shield, Stethoscope, ZapOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { cn, getErrorMessage } from '../../lib/utils';
import { dateFnsLocale } from '../../lib/formatters';
import Button from '../common/Button';
import * as slotsApi from '../../api/slots';
import * as studiesApi from '../../api/studies';
import { useVerificationStatus } from '../../hooks/useVerificationStatus';
import type { Study } from '../../types';
import type { AvailableStudiesResponse } from '../../api/slots';
import { format } from '../../lib/dateTime';

/**
 * Marketplace of studies a radiologist can claim (contracted + public
 * buckets), gated behind `useVerificationStatus`'s `canClaimStudies`. Claim
 * errors are tracked per-study-id rather than as one global error, so a
 * failed claim on one card doesn't block interacting with others.
 */
const AvailableStudies: React.FC = () => {
  const { t } = useTranslation(['studies', 'common']);
  const [studies, setStudies] = useState<AvailableStudiesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [claiming, setClaiming] = useState<string | null>(null);
  const [claimErrors, setClaimErrors] = useState<Record<string, string>>({});
  const { status, loading: statusLoading } = useVerificationStatus();
  const navigate = useNavigate();

  const fetchAvailableStudies = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await slotsApi.getAvailableStudies();
      setStudies(data);
    } catch (err) {
      if (!axios.isAxiosError(err) || err.code !== 'ERR_CANCELED') setError(t('studies:available.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const controller = new AbortController();
    fetchAvailableStudies();
    return () => controller.abort();
  }, [fetchAvailableStudies]);

  const handleClaim = async (studyId: string) => {
    if (!status.canClaimStudies) return;
    setClaiming(studyId);
    setClaimErrors(prev => ({ ...prev, [studyId]: '' }));
    try {
      await studiesApi.claimStudy(studyId);
      navigate(`/radiologist/studies/${studyId}`);
    } catch (err) {
      const msg = getErrorMessage(err, t('studies:available.claimFailed'));
      setClaimErrors(prev => ({ ...prev, [studyId]: msg }));
      setClaiming(null);
    }
  };

  const renderStudyCard = (study: Study) => {
    const isClaiming = claiming === study.id;
    // Radiologists only see their own share of a study (computed by the backend
    // as `myShare`), never its total price. No share yet → show no amount.
    const myShare = study.myShare;
    const cardError = claimErrors[study.id];

    return (
      <motion.div
        key={study.id}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="card flex flex-col gap-4 p-5"
      >
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-300">
            {study.modality}
          </span>
          {study.isUrgent && (
            <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-bold text-red-700">
              {t('studies:list.urgent')}
            </span>
          )}
        </div>

        {study.shiftStage && study.shiftDeadlineAt && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {t(study.shiftStage === 'OWNER' ? 'studies:available.shiftReserved' : 'studies:available.shiftRoomOnly', {
              time: format(new Date(study.shiftDeadlineAt), 'MMM d, HH:mm', { locale: dateFnsLocale() }),
            })}
          </p>
        )}

        <div>
          <p className="font-semibold text-secondary-900">{study.patientName}</p>
          <p className="mt-0.5 text-xs text-secondary-500">{t('studies:list.patientIdPrefix', { id: study.patientId })}</p>
          {study.description && (
            <p className="mt-2 line-clamp-2 text-sm text-secondary-600">{study.description}</p>
          )}
        </div>

        <div className="space-y-1.5 text-sm text-secondary-600">
          <div className="flex items-center gap-2">
            <Clock size={14} className="shrink-0" />
            <span>{t('studies:list.deadlineColumn')}: {format(new Date(study.deadline), 'MMM d, HH:mm', { locale: dateFnsLocale() })}</span>
          </div>
          {myShare != null && (
            <div className="flex items-center gap-2">
              <Banknote size={14} className="shrink-0" />
              <span>{t('studies:available.yourShare', 'Your share')}: SDG {myShare}</span>
            </div>
          )}
        </div>

        {cardError && (
          <p className="flex items-center gap-1 text-xs text-red-600">
            <AlertCircle size={12} />
            {cardError}
          </p>
        )}

        <Button
          variant="ghost"
          onClick={() => handleClaim(study.id)}
          disabled={!status.canClaimStudies || isClaiming}
          title={!status.canClaimStudies ? t('studies:available.completeVerificationTitle') : undefined}
          className={cn(
            'mt-auto w-full py-2.5 text-sm',
            status.canClaimStudies
              ? 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60'
              : 'cursor-not-allowed bg-secondary-100 text-secondary-400 hover:bg-secondary-100'
          )}
        >
          {isClaiming ? (
            <span className="flex items-center justify-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              {t('studies:available.claiming')}
            </span>
          ) : !status.canClaimStudies ? (
            <span className="flex items-center justify-center gap-1.5">
              <ZapOff size={14} />
              {t('studies:available.verificationRequiredShort')}
            </span>
          ) : (
            t('studies:list.claimStudy')
          )}
        </Button>
      </motion.div>
    );
  };

  if (loading || statusLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
        <AlertCircle className="shrink-0 text-red-500" size={20} />
        <p className="text-red-700">{error}</p>
      </div>
    );
  }

  const contractedStudies: Study[] = studies?.contracted?.studies || [];
  const publicStudies: Study[] = studies?.public?.studies || [];
  const flatStudies: Study[] = studies?.studies || [];
  const hasAny = contractedStudies.length > 0 || publicStudies.length > 0 || flatStudies.length > 0;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-secondary-900">{t('studies:available.title')}</h1>
        {studies?.totalAvailableSlots != null && (
          <p className="mt-1 text-secondary-500">
            {t('studies:available.slotsAvailable', { count: studies.totalAvailableSlots })}
          </p>
        )}
      </div>

      {!status.canClaimStudies && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <Shield className="mt-0.5 shrink-0 text-amber-600" size={20} />
          <div>
            <p className="font-medium text-amber-800">{t('studies:details.verificationRequiredToClaim')}</p>
            <p className="mt-1 text-sm text-amber-700">{status.message}</p>
          </div>
        </div>
      )}

      {!hasAny ? (
        <div className="card p-12 text-center">
          <Stethoscope size={48} className="mx-auto mb-4 text-secondary-300" />
          <h3 className="mb-2 text-xl font-semibold text-secondary-900">{t('studies:available.emptyTitle')}</h3>
          <p className="text-secondary-500">{t('studies:available.emptySubtitle')}</p>
        </div>
      ) : (
        <>
          {contractedStudies.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold text-secondary-900">{t('studies:available.contractedSection')}</h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {contractedStudies.map(renderStudyCard)}
              </div>
            </section>
          )}

          {publicStudies.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold text-secondary-900">{t('studies:available.publicSection')}</h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {publicStudies.map(renderStudyCard)}
              </div>
            </section>
          )}

          {flatStudies.length > 0 && !studies?.contracted && !studies?.public && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {flatStudies.map(renderStudyCard)}
            </div>
          )}
        </>
      )}
    </motion.div>
  );
};

export default AvailableStudies;
