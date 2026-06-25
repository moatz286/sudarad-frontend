import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Banknote, Clock, Shield, Stethoscope, ZapOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';
import * as slotsApi from '../../api/slots';
import * as studiesApi from '../../api/studies';
import { useVerificationStatus } from '../../hooks/useVerificationStatus';
import type { Study } from '../../types';
import { format } from 'date-fns';
import Tooltip from '../common/Tooltip';

const AvailableStudies: React.FC = () => {
  const [studies, setStudies] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [claiming, setClaiming] = useState<string | null>(null);
  const [claimErrors, setClaimErrors] = useState<Record<string, string>>({});
  const { status, loading: statusLoading } = useVerificationStatus();
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    fetchAvailableStudies();
    return () => controller.abort();
  }, []);

  const fetchAvailableStudies = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await slotsApi.getAvailableStudies();
      setStudies(data);
    } catch (err: any) {
      if (err?.code !== 'ERR_CANCELED') setError('Failed to load available studies.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaim = async (studyId: string) => {
    if (!status.canClaimStudies) return;
    setClaiming(studyId);
    setClaimErrors(prev => ({ ...prev, [studyId]: '' }));
    try {
      await studiesApi.claimStudy(studyId);
      navigate(`/radiologist/studies/${studyId}`);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to claim study. Please try again.';
      setClaimErrors(prev => ({ ...prev, [studyId]: msg }));
      setClaiming(null);
    }
  };

  const renderStudyCard = (study: Study) => {
    const isClaiming = claiming === study.id;
    const cardError = claimErrors[study.id];

    return (
      <motion.div
        key={study.id}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="card flex flex-col gap-4 p-5"
      >
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-700">
            {study.modality}
          </span>
          {study.isUrgent && (
            <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-bold text-red-700">
              URGENT
            </span>
          )}
        </div>

        <div>
          <p className="font-semibold text-secondary-900">{study.patientName}</p>
          <p className="mt-0.5 text-xs text-secondary-500">ID: {study.patientId}</p>
          {study.description && (
            <p className="mt-2 line-clamp-2 text-sm text-secondary-600">{study.description}</p>
          )}
        </div>

        <div className="space-y-1.5 text-sm text-secondary-600">
          <div className="flex items-center gap-2">
            <Clock size={14} className="shrink-0" />
            <span>Deadline: {format(new Date(study.deadline), 'MMM d, HH:mm')}</span>
          </div>
          <div className="flex items-center gap-2">
            <Banknote size={14} className="shrink-0" />
            {(study as any).priceDiscount > 0 ? (
              <Tooltip content={`${(study as any).priceDiscount}% discount applied — previous radiologist cancelled this claim`} placement="top">
                <span className="flex items-center gap-1.5">
                  <span className="line-through text-secondary-400">SDG {study.price}</span>
                  <span className="text-emerald-600 font-medium">
                    SDG {(study.price * (1 - (study as any).priceDiscount / 100)).toFixed(0)}
                  </span>
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-xs font-bold text-amber-700">
                    -{(study as any).priceDiscount}%
                  </span>
                </span>
              </Tooltip>
            ) : (
              <span>SDG {study.price}</span>
            )}
          </div>
        </div>

        {cardError && (
          <p className="flex items-center gap-1 text-xs text-red-600">
            <AlertCircle size={12} />
            {cardError}
          </p>
        )}

        <Tooltip
          content={!status.canClaimStudies ? 'Complete profile verification to claim studies' : isClaiming ? 'Processing...' : 'Claim this study to start working on it'}
          placement="top"
        >
          <button
            onClick={() => handleClaim(study.id)}
            disabled={!status.canClaimStudies || isClaiming}
            className={cn(
              'mt-auto w-full rounded-xl py-2.5 text-sm font-medium transition-all',
              status.canClaimStudies
                ? 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60'
                : 'cursor-not-allowed bg-secondary-100 text-secondary-400'
            )}
          >
            {isClaiming ? (
              <span className="flex items-center justify-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Claiming...
              </span>
            ) : !status.canClaimStudies ? (
              <span className="flex items-center justify-center gap-1.5">
                <ZapOff size={14} />
                Verification Required
              </span>
            ) : (
              'Claim Study'
            )}
          </button>
        </Tooltip>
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
        <h1 className="text-3xl font-bold text-secondary-900">Available Studies</h1>
        {studies?.totalAvailableSlots != null && (
          <p className="mt-1 text-secondary-500">
            You have {studies.totalAvailableSlots} available slot
            {studies.totalAvailableSlots !== 1 ? 's' : ''}
          </p>
        )}
      </div>

      {!status.canClaimStudies && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <Shield className="mt-0.5 shrink-0 text-amber-600" size={20} />
          <div>
            <p className="font-medium text-amber-800">Verification required to claim studies</p>
            <p className="mt-1 text-sm text-amber-700">{status.message}</p>
          </div>
        </div>
      )}

      {!hasAny ? (
        <div className="card p-12 text-center">
          <Stethoscope size={48} className="mx-auto mb-4 text-secondary-300" />
          <h3 className="mb-2 text-xl font-semibold text-secondary-900">No Available Studies</h3>
          <p className="text-secondary-500">Check back later for new studies to claim.</p>
        </div>
      ) : (
        <>
          {contractedStudies.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold text-secondary-900">Contracted Center Studies</h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {contractedStudies.map(renderStudyCard)}
              </div>
            </section>
          )}

          {publicStudies.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold text-secondary-900">Public Marketplace</h2>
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
