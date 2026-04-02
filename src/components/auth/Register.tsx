import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail, Lock, User, Building2, Stethoscope,
  ArrowRight, ArrowLeft, Check, Activity
} from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';

const steps = [
  { id: 'account', title: 'Account Type', icon: User },
  { id: 'personal', title: 'Personal Info', icon: User },
  { id: 'credentials', title: 'Credentials', icon: Lock },
];

interface RegisterFormData {
  role: string;
  email: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  centerName: string;
  licenseNumber: string;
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
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const validateStep = () => {
    if (currentStep === 0) return true;

    if (currentStep === 1) {
      if (!formData.firstName || !formData.lastName) return false;
      if (formData.role === 'MEDICAL_CENTER_ADMIN' && !formData.centerName) return false;
      if (formData.role === 'RADIOLOGIST' && !formData.licenseNumber) return false;
      return true;
    }

    if (currentStep === 2) {
      if (!formData.email || !formData.password) return false;
      if (formData.password !== formData.confirmPassword) return false;
      if (formData.password.length < 8) return false;
      return true;
    }

    return true;
  };

  const handleNext = () => {
    if (validateStep()) {
      setCurrentStep(curr => curr + 1);
    }
  };

  const handleBack = () => {
    setCurrentStep(curr => curr - 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep()) return;

    setError('');
    setLoading(true);

    try {
      // Prepare payload for API - exclude confirmPassword
      const payload = {
        email: formData.email,
        password: formData.password,
        firstName: formData.firstName,
        lastName: formData.lastName,
        role: formData.role,
        centerName: formData.centerName,
        licenseNumber: formData.licenseNumber,
      };
      
      await register(payload);
      navigate('/login');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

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
            <label className="block text-sm font-medium text-secondary-700 mb-2">
              Select Account Type
            </label>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, role: 'RADIOLOGIST' })}
                className={cn(
                  "p-6 border-2 rounded-2xl text-center transition-all",
                  formData.role === 'RADIOLOGIST'
                    ? "border-blue-600 bg-blue-50"
                    : "border-secondary-200 hover:border-blue-300"
                )}
              >
                <Stethoscope size={32} className={cn(
                  "mx-auto mb-3",
                  formData.role === 'RADIOLOGIST' ? "text-blue-600" : "text-secondary-400"
                )} />
                <h3 className={cn(
                  "font-semibold",
                  formData.role === 'RADIOLOGIST' ? "text-blue-600" : "text-secondary-700"
                )}>
                  Radiologist
                </h3>
                <p className="text-xs text-secondary-500 mt-1">
                  I want to read and report studies
                </p>
              </button>

              <button
                type="button"
                onClick={() => setFormData({ ...formData, role: 'MEDICAL_CENTER_ADMIN' })}
                className={cn(
                  "p-6 border-2 rounded-2xl text-center transition-all",
                  formData.role === 'MEDICAL_CENTER_ADMIN'
                    ? "border-blue-600 bg-blue-50"
                    : "border-secondary-200 hover:border-blue-300"
                )}
              >
                <Building2 size={32} className={cn(
                  "mx-auto mb-3",
                  formData.role === 'MEDICAL_CENTER_ADMIN' ? "text-blue-600" : "text-secondary-400"
                )} />
                <h3 className={cn(
                  "font-semibold",
                  formData.role === 'MEDICAL_CENTER_ADMIN' ? "text-blue-600" : "text-secondary-700"
                )}>
                  Medical Center
                </h3>
                <p className="text-xs text-secondary-500 mt-1">
                  I want to upload and manage studies
                </p>
              </button>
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
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  First Name
                </label>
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
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  Last Name
                </label>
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
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  Center Name
                </label>
                <input
                  type="text"
                  name="centerName"
                  value={formData.centerName}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="Enter your medical center name"
                />
              </div>
            )}

            {formData.role === 'RADIOLOGIST' && (
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  License Number
                </label>
                <input
                  type="text"
                  name="licenseNumber"
                  value={formData.licenseNumber}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="Enter your medical license number"
                />
              </div>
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
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={20} />
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="Enter your email"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={20} />
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="Create a password"
                />
              </div>
              <p className="text-xs text-secondary-500 mt-1">
                Must be at least 8 characters
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={20} />
                <input
                  type="password"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-3 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="Confirm your password"
                />
              </div>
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
        {/* Logo */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
            className="inline-flex items-center justify-center w-20 h-20 bg-linear-to-br from-blue-600 to-indigo-600 rounded-3xl mb-4"
          >
            <Activity size={40} className="text-white" />
          </motion.div>
          <h1 className="text-4xl font-bold text-secondary-900">Create Account</h1>
          <p className="text-secondary-500 mt-2">Join Sudarad Medical Marketplace</p>
        </div>

        {/* Registration Card */}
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
                      "w-10 h-10 rounded-full flex items-center justify-center transition-all",
                      isActive ? "bg-blue-600 text-white" : "bg-secondary-100 text-secondary-400"
                    )}>
                      {isCompleted ? <Check size={18} /> : <StepIcon size={18} />}
                    </div>
                  </div>
                  {index < steps.length - 1 && (
                    <div className={cn(
                      "flex-1 h-1 mx-2 transition-all",
                      index < currentStep ? "bg-blue-600" : "bg-secondary-200"
                    )} />
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6"
            >
              <p className="text-red-600 text-sm">{error}</p>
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
                  "px-6 py-3 rounded-xl font-medium transition-all flex items-center gap-2",
                  currentStep === 0
                    ? "opacity-50 cursor-not-allowed bg-secondary-100 text-secondary-400"
                    : "bg-secondary-100 text-secondary-700 hover:bg-secondary-200"
                )}
              >
                <ArrowLeft size={18} />
                Back
              </button>

              {currentStep === steps.length - 1 ? (
                <button
                  type="submit"
                  disabled={loading || !validateStep()}
                  className="px-6 py-3 bg-linear-to-r from-blue-600 to-indigo-600 text-white font-medium rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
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
                  disabled={!validateStep()}
                  className="px-6 py-3 bg-linear-to-r from-blue-600 to-indigo-600 text-white font-medium rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all flex items-center gap-2 disabled:opacity-50"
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