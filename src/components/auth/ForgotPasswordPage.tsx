import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, Activity, ArrowLeft, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';
import Button from '../common/Button';
import LanguageSwitcher from '../common/LanguageSwitcher';
import { forgotPassword } from '../../api/auth';

/** "Forgot password" form: submits an email to `POST /auth/forgot-password` and shows a generic success state regardless of whether the email exists (standard practice to avoid leaking which emails are registered). */
const ForgotPasswordPage: React.FC = () => {
  const { t } = useTranslation(['auth', 'common']);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await forgotPassword(email);
      setSubmitted(true);
    } catch {
      setError(t('auth:login.genericError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-linear-to-br from-blue-50 to-blue-200 flex items-center justify-center p-4">
      <div className="absolute top-4 end-4 z-20">
        <LanguageSwitcher />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-md w-full"
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
            className="inline-flex items-center justify-center w-20 h-20 bg-linear-to-br from-blue-600 to-blue-800 rounded-3xl mb-4"
          >
            <Activity size={40} className="text-white" />
          </motion.div>
          <h1 className="text-4xl font-bold text-secondary-900">{t('common:app.name')}</h1>
          <p className="text-secondary-500 mt-2">{t('auth:forgotPassword.tagline')}</p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-slate-100 rounded-3xl shadow-xl p-8"
        >
          {submitted ? (
            <div className="text-center space-y-4">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-full mb-2">
                <CheckCircle size={32} className="text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-secondary-900">{t('auth:forgotPassword.checkEmailHeading')}</h2>
              <p className="text-secondary-500 text-sm leading-relaxed">
                {t('auth:forgotPassword.checkEmailPrefix')}{' '}
                <span className="font-medium text-secondary-700">{email}</span>
                {t('auth:forgotPassword.checkEmailSuffix')}
              </p>
              <p className="text-secondary-400 text-xs">
                {t('auth:forgotPassword.noEmailHint')}
              </p>
              <Button
                variant="link"
                onClick={() => { setSubmitted(false); setEmail(''); }}
                className="text-sm text-blue-600 hover:text-blue-400 font-medium"
              >
                {t('auth:forgotPassword.tryDifferentEmail')}
              </Button>
            </div>
          ) : (
            <>
              <h2 className="text-2xl font-bold text-secondary-900 mb-2">{t('auth:forgotPassword.heading')}</h2>
              <p className="text-secondary-500 text-sm mb-6">
                {t('auth:forgotPassword.subtitle')}
              </p>

              {error && (
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6"
                >
                  <p id="forgot-password-error" className="text-red-600 text-sm">{error}</p>
                </motion.div>
              )}

              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label htmlFor="forgot-password-email" className="block text-sm font-medium text-secondary-700 mb-2">
                    {t('auth:forgotPassword.emailLabel')}
                  </label>
                  <div className="relative">
                    <Mail className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={20} />
                    <input
                      id="forgot-password-email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      aria-describedby={error ? 'forgot-password-error' : undefined}
                      className="w-full ps-10 pe-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      placeholder={t('auth:forgotPassword.emailPlaceholder')}
                      required
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="ghost"
                  disabled={loading}
                  className={cn(
                    'w-full py-3 px-4 bg-linear-to-r from-blue-600 to-blue-800 text-white',
                    'hover:from-blue-700 hover:to-blue-900 transition-all duration-200'
                  )}
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                      <span>{t('auth:forgotPassword.sending')}</span>
                    </>
                  ) : (
                    <span>{t('auth:forgotPassword.sendResetLink')}</span>
                  )}
                </Button>
              </form>
            </>
          )}

          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1 text-sm text-secondary-500 hover:text-secondary-700"
            >
              <ArrowLeft size={14} />
              {t('auth:forgotPassword.backToSignIn')}
            </Link>
          </div>
        </motion.div>

        <p className="text-center text-secondary-400 text-sm mt-8">
          {t('common:footer.copyright', { year: new Date().getFullYear() })}
        </p>
      </motion.div>
    </div>
  );
};

export default ForgotPasswordPage;
