import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { requestAccountDeletion } from '../../api/profiles';
import Button from './Button';

/** Self-service "delete my account" panel: shows a confirmation dialog, then files a deletion request (not an immediate delete — see `requestAccountDeletion`) and reflects the submitted state so the button doesn't re-fire. Embedded in each role's profile page. */
const AccountDeletionSection: React.FC = () => {
  const { t } = useTranslation('common');
  const [showDialog, setShowDialog] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    setLoading(true);
    setError('');
    try {
      await requestAccountDeletion();
      setSubmitted(true);
      setShowDialog(false);
    } catch {
      setError(t('accountDeletion.submitFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-4">
            <div className="shrink-0 rounded-xl bg-red-100 p-3 text-red-600">
              <Trash2 size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-red-800">{t('accountDeletion.title')}</h3>
              <p className="mt-1 text-sm text-red-600 leading-relaxed">
                {submitted
                  ? t('accountDeletion.submittedMessage')
                  : t('accountDeletion.description')}
              </p>
            </div>
          </div>
          {!submitted && (
            <Button
              variant="ghost"
              onClick={() => setShowDialog(true)}
              className="shrink-0 border border-red-300 bg-slate-100 text-sm text-red-600 hover:bg-red-50 hover:border-red-400"
            >
              {t('accountDeletion.requestDeletion')}
            </Button>
          )}
          {submitted && (
            <span className="shrink-0 rounded-xl bg-red-100 px-3 py-2 text-xs font-medium text-red-700">
              {t('accountDeletion.requestSent')}
            </span>
          )}
        </div>
      </div>

      {/* Confirmation dialog */}
      {showDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-100 shadow-2xl">
            <div className="flex items-start justify-between p-6 pb-4">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-red-100 p-2.5 text-red-600">
                  <AlertTriangle size={20} />
                </div>
                <h2 className="text-base font-semibold text-secondary-900">{t('accountDeletion.confirmTitle')}</h2>
              </div>
              <Button
                variant="ghost"
                icon
                size="sm"
                onClick={() => { setShowDialog(false); setError(''); }}
                className="rounded-lg text-secondary-400 hover:bg-secondary-100 hover:text-secondary-600"
              >
                <X size={18} />
              </Button>
            </div>

            <div className="px-6 pb-4 space-y-3">
              <p className="text-sm text-secondary-600 leading-relaxed">
                {t('accountDeletion.confirmIntro')}
              </p>
              <ul className="space-y-1.5 text-sm text-secondary-600">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                  {t('accountDeletion.consequenceData')}
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                  {t('accountDeletion.consequenceAccess')}
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                  {t('accountDeletion.consequenceSubscriptions')}
                </li>
              </ul>
              <p className="text-sm text-secondary-500">
                {t('accountDeletion.reviewNotice')}
              </p>
              {error && (
                <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-600">
                  {error}
                </p>
              )}
            </div>

            <div className="flex gap-3 px-6 pb-6">
              <Button
                variant="ghost"
                onClick={() => { setShowDialog(false); setError(''); }}
                className="flex-1 border border-secondary-200 py-2.5 text-sm text-secondary-700 hover:bg-secondary-50"
              >
                {t('actions.cancel')}
              </Button>
              <Button
                variant="destructive"
                onClick={handleConfirm}
                disabled={loading}
                className="flex-1 gap-2 py-2.5 text-sm"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Trash2 size={15} />
                )}
                {loading ? t('accountDeletion.submitting') : t('accountDeletion.submitRequest')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AccountDeletionSection;
