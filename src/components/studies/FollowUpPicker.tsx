import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link2, Loader2, X } from 'lucide-react';
import { getFollowUpCandidates, type FollowUpCandidate } from '../../api/studies';
import { format } from '../../lib/dateTime';
import { dateFnsLocale } from '../../lib/formatters';

interface FollowUpPickerProps {
  /** Current patient id as typed so far — search only triggers once ≥3 chars. */
  patientId: string;
  value: string | null;
  onChange: (id: string | null) => void;
}

/**
 * Shown on the study request form when a patient id has been entered.
 * Lets the center admin choose whether the new scan is a follow-up of an
 * earlier study for that patient (e.g. the same exam repeated with contrast).
 * Only open main studies of this center are listed.
 */
const FollowUpPicker: React.FC<FollowUpPickerProps> = ({
  patientId,
  value,
  onChange,
}) => {
  const { t } = useTranslation(['studies', 'common']);
  const [candidates, setCandidates] = useState<FollowUpCandidate[]>([]);
  const [loading, setLoading] = useState(false);

  // Re-query whenever the (trimmed) patient id changes. The effect must not
  // set state that is also one of its own dependencies: that re-runs the
  // effect, whose cleanup then marks the in-flight request as cancelled and
  // leaves `loading` stuck on forever.
  const trimmedPatientId = patientId.trim();
  useEffect(() => {
    if (trimmedPatientId.length < 3) {
      setCandidates([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    getFollowUpCandidates(trimmedPatientId)
      .then((result) => { if (!cancelled) setCandidates(result); })
      .catch(() => { if (!cancelled) setCandidates([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [trimmedPatientId]);

  // Clear stale selection when the patient id changes.
  const [prevPatientId, setPrevPatientId] = useState(patientId);
  if (patientId !== prevPatientId) {
    setPrevPatientId(patientId);
    if (value) onChange(null);
  }

  if (candidates.length === 0 && !loading) return null;

  const selected = candidates.find((c) => c.id === value);

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-secondary-700">
        <span className="flex items-center gap-1.5">
          <Link2 size={14} />
          {t('studies:request.followUpLabel')}
        </span>
        <span className="mt-0.5 block text-xs font-normal text-secondary-500">
          {t('studies:request.followUpHint')}
        </span>
      </label>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-secondary-500">
          <Loader2 size={14} className="animate-spin" />
          {t('common:loading')}
        </div>
      ) : selected ? (
        <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-sm">
          <span className="text-blue-800">
            {selected.modality}
            {selected.modalitySubtype ? ` / ${selected.modalitySubtype}` : ''}{' '}
            &mdash;{' '}
            {format(new Date(selected.createdAt), 'dd MMM yyyy', {
              locale: dateFnsLocale(),
            })}
            {selected.description ? ` · ${selected.description}` : ''}
          </span>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="ml-2 rounded p-0.5 text-blue-500 hover:bg-blue-100"
            title={t('common:clear')}
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        <div className="max-h-48 space-y-1 overflow-y-auto">
          {candidates.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onChange(c.id)}
              className="w-full rounded-xl border border-secondary-200 px-3 py-2 text-left text-sm hover:border-blue-300 hover:bg-blue-50"
            >
              <span className="font-medium text-secondary-800">
                {c.modality}
                {c.modalitySubtype ? ` / ${c.modalitySubtype}` : ''}
              </span>
              <span className="ml-2 text-secondary-500">
                {format(new Date(c.createdAt), 'dd MMM yyyy', {
                  locale: dateFnsLocale(),
                })}
              </span>
              {c.description && (
                <span className="ml-2 text-secondary-500">{c.description}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default FollowUpPicker;
