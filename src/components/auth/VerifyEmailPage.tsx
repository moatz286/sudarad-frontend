import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, XCircle, Activity, ArrowLeft, LoaderCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { verifyEmail } from '../../api/auth';

type Status = 'verifying' | 'success' | 'error';

/** Confirms the `token` query param from an email-verification link against the backend and shows a verifying/success/error state accordingly. */
const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  // Computed directly in the initializer rather than set from inside the
  // effect below — token is derived from the URL and won't change after
  // mount, so there's no "no token" case to synchronize reactively; doing
  // it this way also avoids a one-frame flash of the "verifying" state.
  const [status, setStatus] = useState<Status>(token ? 'verifying' : 'error');
  const [error, setError] = useState(token ? '' : 'No verification token found.');

  useEffect(() => {
    if (!token) return;
    verifyEmail(token)
      .then(() => setStatus('success'))
      .catch((err: unknown) => {
        setStatus('error');
        setError(
          axios.isAxiosError(err) && err.response?.status === 400
            ? 'This verification link is invalid or has expired.'
            : 'Something went wrong. Please try again.'
        );
      });
  }, [token]);

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-blue-200 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-md w-full"
      >
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
            className="inline-flex items-center justify-center w-20 h-20 bg-linear-to-br from-blue-600 to-blue-800 rounded-3xl mb-4"
          >
            <Activity size={40} className="text-white" />
          </motion.div>
          <h1 className="text-4xl font-bold text-secondary-900">Sudarad</h1>
          <p className="text-secondary-500 mt-2">Medical Imaging Marketplace</p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-slate-100 rounded-3xl shadow-xl p-8 text-center"
        >
          {status === 'verifying' && (
            <>
              <LoaderCircle className="mx-auto text-blue-600 animate-spin mb-4" size={48} />
              <h2 className="text-xl font-bold text-secondary-900">Verifying your email…</h2>
            </>
          )}

          {status === 'success' && (
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <CheckCircle2 className="mx-auto text-emerald-500 mb-4" size={48} />
              <h2 className="text-xl font-bold text-secondary-900 mb-2">Email verified!</h2>
              <p className="text-secondary-500 text-sm mb-6">Your account is now fully verified.</p>
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 bg-linear-to-r from-blue-600 to-blue-800 text-white font-medium rounded-xl hover:from-blue-700 hover:to-blue-900 transition-all"
              >
                Continue to Sign In
              </Link>
            </motion.div>
          )}

          {status === 'error' && (
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <XCircle className="mx-auto text-rose-500 mb-4" size={48} />
              <h2 className="text-xl font-bold text-secondary-900 mb-2">Verification failed</h2>
              <p className="text-secondary-500 text-sm mb-6">{error}</p>
              <Link
                to="/login"
                className="inline-flex items-center gap-1 text-sm text-secondary-500 hover:text-secondary-700"
              >
                <ArrowLeft size={14} /> Back to Sign In
              </Link>
            </motion.div>
          )}
        </motion.div>
      </motion.div>
    </div>
  );
};

export default VerifyEmailPage;
