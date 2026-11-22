import React, { useState } from 'react';
import type { User } from '../../types';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../hooks/useAuth';
import { useLocation } from 'react-router-dom';
import CenterOnboarding from '../centers/CenterOnboarding';
import RadiologistOnboarding from '../radiologists/RadiologistOnboarding';

// Paths that are fully public — never show onboarding overlay on these
const PUBLIC_PATHS = ['/map', '/shared', '/login', '/register', '/forgot-password', '/reset-password', '/verify-email', '/public'];

// Purely synchronous (sessionStorage read only, no I/O), so this is computed
// as derived state rather than in an effect.
const computeNeedsOnboarding = (isPublicPage: boolean, isAuthenticated: boolean, user: User | null): boolean => {
  if (isPublicPage || !isAuthenticated || !user) return false;
  if (sessionStorage.getItem(`onboarding_dismissed_${user.id}`)) return false;
  if (user.role === 'MEDICAL_CENTER_ADMIN' || user.role === 'RADIOLOGIST') {
    return !user.onboardingComplete;
  }
  return false;
};

/**
 * Wraps the whole app to overlay a role-specific onboarding flow
 * ({@link CenterOnboarding}/{@link RadiologistOnboarding}) over `children` when a
 * newly-registered center admin or radiologist hasn't completed it yet.
 * Dismissing (complete or skip) is remembered per-user in `sessionStorage`
 * so it doesn't reappear for the rest of that session even if
 * `onboardingComplete` hasn't updated on the backend yet.
 */
const OnboardingGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  const isPublicPage = PUBLIC_PATHS.some(p => location.pathname.startsWith(p));
  const authKey = `${isAuthenticated}:${user?.id ?? ''}:${isPublicPage}`;

  const [needsOnboarding, setNeedsOnboarding] = useState(() => computeNeedsOnboarding(isPublicPage, isAuthenticated, user));
  const [prevAuthKey, setPrevAuthKey] = useState(authKey);

  if (authKey !== prevAuthKey) {
    setPrevAuthKey(authKey);
    setNeedsOnboarding(computeNeedsOnboarding(isPublicPage, isAuthenticated, user));
  }

  const dismiss = () => {
    if (user) sessionStorage.setItem(`onboarding_dismissed_${user.id}`, '1');
    setNeedsOnboarding(false);
  };

  return (
    <>
      {children}
      <AnimatePresence>
        {needsOnboarding && user && !isPublicPage && (
          <motion.div
            className="fixed inset-0 z-[100]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {user.role === 'MEDICAL_CENTER_ADMIN' && (
              <CenterOnboarding onComplete={dismiss} onSkip={dismiss} />
            )}
            {user.role === 'RADIOLOGIST' && (
              <RadiologistOnboarding onComplete={dismiss} onSkip={dismiss} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default OnboardingGuard;
