import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, Activity, ArrowLeft, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { forgotPassword } from '../../api/auth';

const ForgotPasswordPage: React.FC = () => {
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
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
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
            className="inline-flex items-center justify-center w-20 h-20 bg-linear-to-br from-blue-600 to-indigo-600 rounded-3xl mb-4"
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
          className="bg-slate-100 rounded-3xl shadow-xl p-8"
        >
          {submitted ? (
            <div className="text-center space-y-4">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-full mb-2">
                <CheckCircle size={32} className="text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-secondary-900">Check your email</h2>
              <p className="text-secondary-500 text-sm leading-relaxed">
                If an account exists for <span className="font-medium text-secondary-700">{email}</span>,
                a password reset link has been sent.
              </p>
              <p className="text-secondary-400 text-xs">
                Didn't receive it? Check your spam folder or request a new link.
              </p>
              <button
                onClick={() => { setSubmitted(false); setEmail(''); }}
                className="text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                Try a different email
              </button>
            </div>
          ) : (
            <>
              <h2 className="text-2xl font-bold text-secondary-900 mb-2">Forgot password?</h2>
              <p className="text-secondary-500 text-sm mb-6">
                Enter your email and we'll send you a reset link.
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
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" size={20} />
                    <input
                      id="forgot-password-email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      aria-describedby={error ? 'forgot-password-error' : undefined}
                      className="w-full pl-10 pr-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      placeholder="Enter your email"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className={cn(
                    'w-full py-3 px-4 bg-linear-to-r from-blue-600 to-indigo-600 text-white font-medium rounded-xl',
                    'hover:from-blue-700 hover:to-indigo-700 transition-all duration-200',
                    'disabled:opacity-50 disabled:cursor-not-allowed',
                    'flex items-center justify-center gap-2'
                  )}
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <span>Send Reset Link</span>
                  )}
                </button>
              </form>
            </>
          )}

          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1 text-sm text-secondary-500 hover:text-secondary-700"
            >
              <ArrowLeft size={14} />
              Back to Sign In
            </Link>
          </div>
        </motion.div>

        <p className="text-center text-secondary-400 text-sm mt-8">
          © {new Date().getFullYear()} Sudarad. All rights reserved.
        </p>
      </motion.div>
    </div>
  );
};

export default ForgotPasswordPage;
