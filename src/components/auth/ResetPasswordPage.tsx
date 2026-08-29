import React, { useState } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Lock, Activity, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';
import Button from '../common/Button';
import LanguageSwitcher from '../common/LanguageSwitcher';
import { resetPassword } from '../../api/auth';

/** Sets a new password using the `token` query param from the reset-password email link; distinguishes an expired/invalid token (`isInvalidToken`) from other errors so the UI can prompt the user to request a new link. */
const ResetPasswordPage: React.FC = () => {
  const { t } = useTranslation(['auth', 'common']);
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isInvalidToken, setIsInvalidToken] = useState(false);

  const validate = (): string | null => {
    if (newPassword.length < 8) return t('auth:validation.passwordTooShort');
    if (newPassword !== confirmPassword) return t('auth:validation.passwordsMismatch');
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsInvalidToken(false);

    const validationError = validate();
    if (validationError) { setError(validationError); return; }

    setLoading(true);
    try {
      await resetPassword(token, newPassword);
      toast.success(t('auth:resetPassword.successToast'));
      navigate('/login', { replace: true });
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      setIsInvalidToken(status === 400);
      setError(
        status === 400
          ? t('auth:resetPassword.invalidTokenError')
          : t('auth:login.genericError')
      );
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="relative min-h-screen bg-linear-to-br from-blue-50 to-blue-200 flex items-center justify-center p-4">
        <div className="absolute top-4 end-4 z-20">
          <LanguageSwitcher />
        </div>
        <div className="bg-slate-100 rounded-3xl shadow-xl p-8 max-w-md w-full text-center space-y-4">
          <p className="text-secondary-700 font-medium">{t('auth:resetPassword.noTokenFound')}</p>
          <p className="text-secondary-500 text-sm">
            {t('auth:resetPassword.noTokenHintPrefix')}{' '}
            <Link to="/forgot-password" className="text-blue-600 hover:text-blue-700 font-medium">
              {t('auth:resetPassword.requestNewOne')}
            </Link>.
          </p>
        </div>
      </div>
    );
  }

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
          <p className="text-secondary-500 mt-2">{t('auth:resetPassword.tagline')}</p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-slate-100 rounded-3xl shadow-xl p-8"
        >
          <h2 className="text-2xl font-bold text-secondary-900 mb-2">{t('auth:resetPassword.heading')}</h2>
          <p className="text-secondary-500 text-sm mb-6">
            {t('auth:resetPassword.subtitle')}
          </p>

          {error && (
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6"
            >
              <p id="reset-password-error" className="text-red-600 text-sm">{error}</p>
              {isInvalidToken && (
                <Link
                  to="/forgot-password"
                  className="inline-block mt-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                  {t('auth:resetPassword.requestNewLink')}
                </Link>
              )}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="reset-new-password" className="block text-sm font-medium text-secondary-700 mb-2">
                {t('auth:resetPassword.newPasswordLabel')}
              </label>
              <div className="relative">
                <Lock className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={20} />
                <input
                  id="reset-new-password"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  aria-describedby={error ? 'reset-password-error' : undefined}
                  className="w-full ps-10 pe-10 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder={t('auth:resetPassword.newPasswordPlaceholder')}
                  required
                  minLength={8}
                />
                <Button
                  type="button"
                  variant="link"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? t('auth:login.hidePassword') : t('auth:login.showPassword')}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-secondary-400 hover:text-secondary-600"
                  tabIndex={-1}
                >
                  {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
                </Button>
              </div>
            </div>

            <div>
              <label htmlFor="reset-confirm-password" className="block text-sm font-medium text-secondary-700 mb-2">
                {t('auth:resetPassword.confirmPasswordLabel')}
              </label>
              <div className="relative">
                <Lock className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={20} />
                <input
                  id="reset-confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  aria-describedby={confirmPassword.length > 0 ? 'reset-confirm-password-hint' : undefined}
                  className="w-full ps-10 pe-10 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder={t('auth:resetPassword.confirmPasswordPlaceholder')}
                  required
                />
                <Button
                  type="button"
                  variant="link"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? t('auth:login.hidePassword') : t('auth:login.showPassword')}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-secondary-400 hover:text-secondary-600"
                  tabIndex={-1}
                >
                  {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                </Button>
              </div>
              {/* Inline match indicator */}
              {confirmPassword.length > 0 && (
                <p
                  id="reset-confirm-password-hint"
                  className={cn(
                    'text-xs mt-1',
                    newPassword === confirmPassword ? 'text-green-600' : 'text-red-500'
                  )}
                >
                  {newPassword === confirmPassword ? t('auth:resetPassword.passwordsMatchHint') : t('auth:resetPassword.passwordsMismatchHint')}
                </p>
              )}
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
                  <span>{t('auth:resetPassword.updating')}</span>
                </>
              ) : (
                <span>{t('auth:resetPassword.updatePassword')}</span>
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1 text-sm text-secondary-500 hover:text-secondary-700"
            >
              <ArrowLeft size={14} />
              {t('auth:resetPassword.backToSignIn')}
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

export default ResetPasswordPage;
