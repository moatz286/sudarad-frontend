import React, { useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { requestAccountDeletion } from '../../api/profiles';

const AccountDeletionSection: React.FC = () => {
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
      setError('Failed to submit request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6">
        <div className="flex items-start gap-4">
          <div className="shrink-0 rounded-xl bg-red-100 p-3 text-red-600">
            <Trash2 size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-semibold text-red-800">Delete Account</h3>
            <p className="mt-1 text-sm text-red-600 leading-relaxed">
              {submitted
                ? 'Your deletion request has been submitted. An administrator will process it and contact you if needed.'
                : 'Permanently remove your account and all associated data. This action cannot be undone.'}
            </p>
          </div>
          {!submitted && (
            <button
              onClick={() => setShowDialog(true)}
              className="shrink-0 rounded-xl border border-red-300 bg-slate-100 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 hover:border-red-400 transition-colors"
            >
              Request Deletion
            </button>
          )}
          {submitted && (
            <span className="shrink-0 rounded-xl bg-red-100 px-3 py-2 text-xs font-medium text-red-700">
              Request sent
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
                <h2 className="text-base font-semibold text-secondary-900">Confirm Deletion Request</h2>
              </div>
              <button
                onClick={() => { setShowDialog(false); setError(''); }}
                className="rounded-lg p-1.5 text-secondary-400 hover:bg-secondary-100 hover:text-secondary-600 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="px-6 pb-4 space-y-3">
              <p className="text-sm text-secondary-600 leading-relaxed">
                You are about to request permanent deletion of your account. This will:
              </p>
              <ul className="space-y-1.5 text-sm text-secondary-600">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                  Remove all your personal data and profile information
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                  Revoke access to all studies and reports
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                  Cancel any active subscriptions or pending payments
                </li>
              </ul>
              <p className="text-sm text-secondary-500">
                An administrator will review and process your request. You may be contacted for verification.
              </p>
              {error && (
                <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-600">
                  {error}
                </p>
              )}
            </div>

            <div className="flex gap-3 px-6 pb-6">
              <button
                onClick={() => { setShowDialog(false); setError(''); }}
                className="flex-1 rounded-xl border border-secondary-200 py-2.5 text-sm font-medium text-secondary-700 hover:bg-secondary-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirm}
                disabled={loading}
                className="flex-1 rounded-xl bg-red-600 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Trash2 size={15} />
                )}
                {loading ? 'Submitting…' : 'Submit Request'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AccountDeletionSection;
