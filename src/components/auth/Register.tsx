import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail, Lock, User, Building2, Stethoscope, GraduationCap,
  ArrowRight, ArrowLeft, Check, Activity, AlertCircle, Eye, EyeOff,
} from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';

const steps = [
  { id: 'account', title: 'Account Type', icon: User },
  { id: 'personal', title: 'Personal Info', icon: User },
  { id: 'credentials', title: 'Credentials', icon: Lock },
];

const roleRedirects: Record<string, string> = {
  MEDICAL_CENTER_ADMIN: '/center/dashboard',
  RADIOLOGIST: '/radiologist/dashboard',
  SYSTEM_ADMIN: '/admin/dashboard',
  REGISTRAR: '/registrar/dashboard',
};

interface RegisterFormData {
  role: string;
  email: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  centerName: string;
  licenseNumber: string;
  institution: string;
  graduationYear: string;
  agreesToTeach: boolean;
}

const Register: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState<RegisterFormData>({
    role: 'RADIOLOGIST',
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    centerName: '',
    licenseNumber: '',
    institution: '',
    graduationYear: '',
    agreesToTeach: false,
  });
  const [error, setError] = useState('');
  const [stepError, setStepError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setStepError('');
  };

  const getStepValidationError = (): string => {
    if (currentStep === 1) {
      if (!formData.firstName.trim() || !formData.lastName.trim()) {
        return 'Please enter both first and last name.';
      }
      if (formData.role === 'MEDICAL_CENTER_ADMIN' && !formData.centerName.trim()) {
        return 'Please enter your medical center name.';
      }
      if (formData.role === 'RADIOLOGIST' && !formData.licenseNumber.trim()) {
        return 'Please enter your medical license number.';
      }
    }
    if (currentStep === 2) {
      if (!formData.email.trim()) return 'Please enter your email address.';
      if (!formData.password) return 'Please create a password.';
      if (formData.password.length < 8) return 'Password must be at least 8 characters.';
      if (formData.password !== formData.confirmPassword) return 'Passwords do not match.';
    }
    return '';
  };


  const handleNext = () => {
    const err = getStepValidationError();
    if (err) {
      setStepError(err);
      return;
    }
    setStepError('');
    setCurrentStep(curr => curr + 1);
  };

  const handleBack = () => {
    setStepError('');
    setCurrentStep(curr => curr - 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = getStepValidationError();
    if (err) {
      setStepError(err);
      return;
    }

    setError('');
    setLoading(true);

    try {
      const payload = {
        email: formData.email,
        password: formData.password,
        firstName: formData.firstName,
        lastName: formData.lastName,
        role: formData.role,
        centerName: formData.centerName || undefined,
        licenseNumber: formData.licenseNumber || undefined,
        institution: formData.role === 'REGISTRAR' && formData.institution.trim() ? formData.institution.trim() : undefined,
        graduationYear: formData.role === 'REGISTRAR' && formData.graduationYear.trim() ? parseInt(formData.graduationYear) : undefined,
      };

      await register(payload);
      navigate(roleRedirects[formData.role] ?? '/login');
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message ||
        err.response?.data?.data?.message ||
        err.message ||
        'Registration failed. Please try again.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const passwordsMatch =
    formData.confirmPassword.length > 0 && formData.password === formData.confirmPassword;
  const passwordsMismatch =
    formData.confirmPassword.length > 0 && formData.password !== formData.confirmPassword;

  const renderStep = () => {
    switch (currentStep) {
      case 0:
        return (
          <motion.div
            key="step0"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-4"
          >
            <p className="text-sm font-medium text-secondary-700 mb-2">Select Account Type</p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { role: 'RADIOLOGIST', Icon: Stethoscope, title: 'Specialist', sub: 'Read & report studies' },
                { role: 'REGISTRAR', Icon: GraduationCap, title: 'Registrar', sub: 'Training under a specialist' },
                { role: 'MEDICAL_CENTER_ADMIN', Icon: Building2, title: 'Medical Center', sub: 'Upload & manage studies' },
              ].map(({ role, Icon, title, sub }) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setFormData({ ...formData, role })}
                  className={cn(
                    'p-5 border-2 rounded-2xl text-center transition-all',
                    formData.role === role
                      ? 'border-blue-600 bg-blue-50'
                      : 'border-secondary-200 hover:border-blue-300'
                  )}
                >
                  <Icon
                    size={28}
                    className={cn('mx-auto mb-2', formData.role === role ? 'text-blue-600' : 'text-secondary-400')}
                  />
                  <h3 className={cn('font-semibold text-sm', formData.role === role ? 'text-blue-600' : 'text-secondary-700')}>
                    {title}
                  </h3>
                  <p className="text-xs text-secondary-500 mt-1">{sub}</p>
                </button>
              ))}
            </div>

            <div className="rounded-xl bg-blue-50 border border-blue-100 px-4 py-3 text-sm text-blue-700">
              {formData.role === 'RADIOLOGIST'
                ? 'Specialist accounts must be verified by an admin before you can claim studies.'
                : formData.role === 'REGISTRAR'
                ? 'Registrar accounts allow you to write preliminary reports under a supervising specialist.'
                : 'Medical center accounts require admin approval before studies can be uploaded.'}
            </div>
          </motion.div>
        );

      case 1:
        return (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">First Name</label>
                <input
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="John"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">Last Name</label>
                <input
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="Doe"
                />
              </div>
            </div>

            {formData.role === 'MEDICAL_CENTER_ADMIN' && (
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">Center Name</label>
                <input
                  type="text"
                  name="centerName"
                  value={formData.centerName}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="e.g. Khartoum Radiology Center"
                />
                <p className="mt-1 text-xs text-secondary-500">
                  Enter the official registered name of your medical center.
                </p>
              </div>
            )}

            {formData.role === 'RADIOLOGIST' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">License Number</label>
                  <input
                    type="text"
                    name="licenseNumber"
                    value={formData.licenseNumber}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="e.g. RAD-2024-00123"
                  />
                  <p className="mt-1 text-xs text-secondary-500">
                    Your government-issued medical license number. Required for verification.
                  </p>
                </div>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.agreesToTeach}
                    onChange={e => setFormData({ ...formData, agreesToTeach: e.target.checked })}
                    className="mt-1 h-4 w-4 rounded border-secondary-300 text-blue-600"
                  />
                  <span className="text-sm text-secondary-600">
                    I agree to work on cases submitted by medical centers and to supervise registrars
                    assigned to me through the teaching program.
                  </span>
                </label>
              </>
            )}

            {formData.role === 'REGISTRAR' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">Institution (optional)</label>
                  <input
                    type="text"
                    name="institution"
                    value={formData.institution}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="e.g. Khartoum Teaching Hospital"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">Graduation Year (optional)</label>
                  <input
                    type="number"
                    name="graduationYear"
                    value={formData.graduationYear}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="e.g. 2022"
                    min={1990}
                    max={new Date().getFullYear()}
                  />
                </div>
              </>
            )}
          </motion.div>
        );

      case 2:
        return (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" size={20} />
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="you@example.com"
                />
              </div>
              <p className="mt-1 text-xs text-secondary-500">
                You'll use this to sign in and receive notifications.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" size={20} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full pl-10 pr-10 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="Create a strong password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary-400 hover:text-secondary-600"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <p className={cn(
                'mt-1 text-xs',
                formData.password.length > 0 && formData.password.length < 8
                  ? 'text-red-500'
                  : 'text-secondary-500'
              )}>
                Must be at least 8 characters
                {formData.password.length >= 8 && (
                  <span className="ml-1 text-green-600">✓</span>
                )}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">Confirm Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" size={20} />
                <input
                  type={showConfirm ? 'text' : 'password'}
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className={cn(
                    'w-full pl-10 pr-10 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:border-blue-500',
                    passwordsMismatch
                      ? 'border-red-400 focus:ring-red-500/20'
                      : passwordsMatch
                      ? 'border-green-400 focus:ring-green-500/20'
                      : 'border-secondary-200 focus:ring-blue-500/20'
                  )}
                  placeholder="Re-enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary-400 hover:text-secondary-600"
                  tabIndex={-1}
                >
                  {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {passwordsMismatch && (
                <p className="mt-1 text-xs text-red-500">Passwords do not match.</p>
              )}
              {passwordsMatch && (
                <p className="mt-1 text-xs text-green-600">Passwords match ✓</p>
              )}
            </div>
          </motion.div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-2xl w-full"
      >
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
            className="inline-flex items-center justify-center w-20 h-20 bg-linear-to-br from-blue-600 to-indigo-600 rounded-3xl mb-4"
          >
            <Activity size={40} className="text-white" />
          </motion.div>
          <h1 className="text-4xl font-bold text-secondary-900">Create Account</h1>
          <p className="text-secondary-500 mt-2">Join Sudarad Medical Marketplace</p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-white rounded-3xl shadow-xl p-8"
        >
          {/* Progress Steps */}
          <div className="flex items-center justify-between mb-8">
            {steps.map((step, index) => {
              const StepIcon = step.icon;
              const isActive = index <= currentStep;
              const isCompleted = index < currentStep;

              return (
                <div key={step.id} className="flex items-center flex-1">
                  <div className="relative">
                    <div className={cn(
                      'w-10 h-10 rounded-full flex items-center justify-center transition-all',
                      isActive ? 'bg-blue-600 text-white' : 'bg-secondary-100 text-secondary-400'
                    )}>
                      {isCompleted ? <Check size={18} /> : <StepIcon size={18} />}
                    </div>
                  </div>
                  {index < steps.length - 1 && (
                    <div className={cn(
                      'flex-1 h-1 mx-2 transition-all',
                      index < currentStep ? 'bg-blue-600' : 'bg-secondary-200'
                    )} />
                  )}
                </div>
              );
            })}
          </div>

          {/* API-level error */}
          {error && (
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl p-4 mb-6"
            >
              <AlertCircle size={16} className="shrink-0 text-red-500" />
              <p className="text-red-600 text-sm">{error}</p>
            </motion.div>
          )}

          {/* Step-level validation error */}
          {stepError && (
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6"
            >
              <AlertCircle size={16} className="shrink-0 text-amber-500" />
              <p className="text-amber-700 text-sm">{stepError}</p>
            </motion.div>
          )}

          <form onSubmit={handleSubmit}>
            <AnimatePresence mode="wait">
              {renderStep()}
            </AnimatePresence>

            <div className="flex justify-between mt-8">
              <button
                type="button"
                onClick={handleBack}
                disabled={currentStep === 0}
                className={cn(
                  'px-6 py-3 rounded-xl font-medium transition-all flex items-center gap-2',
                  currentStep === 0
                    ? 'opacity-50 cursor-not-allowed bg-secondary-100 text-secondary-400'
                    : 'bg-secondary-100 text-secondary-700 hover:bg-secondary-200'
                )}
              >
                <ArrowLeft size={18} />
                Back
              </button>

              {currentStep === steps.length - 1 ? (
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-3 bg-linear-to-r from-blue-600 to-indigo-600 text-white font-medium rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                      <span>Creating Account...</span>
                    </>
                  ) : (
                    <>
                      <span>Create Account</span>
                      <Check size={18} />
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-6 py-3 bg-linear-to-r from-blue-600 to-indigo-600 text-white font-medium rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all flex items-center gap-2"
                >
                  Next
                  <ArrowRight size={18} />
                </button>
              )}
            </div>
          </form>

          <p className="text-center text-secondary-500 text-sm mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-blue-600 hover:text-blue-700 font-medium">
              Sign in
            </Link>
          </p>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default Register;
