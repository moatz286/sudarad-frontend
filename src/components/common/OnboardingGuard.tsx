import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import { useLocation } from 'react-router-dom';
import CenterOnboarding from '../centers/CenterOnboarding';
import RadiologistOnboarding from '../radiologists/RadiologistOnboarding';

// Paths that are fully public — never show onboarding overlay on these
const PUBLIC_PATHS = ['/map', '/login', '/register', '/forgot-password', '/reset-password', '/verify-email', '/public'];

const OnboardingGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const [checked, setChecked] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const isPublicPage = PUBLIC_PATHS.some(p => location.pathname.startsWith(p));

  useEffect(() => {
    if (isPublicPage || !isAuthenticated || !user) { setChecked(true); return; }
    const dismissed = sessionStorage.getItem(`onboarding_dismissed_${user.id}`);
    if (dismissed) { setChecked(true); return; }
    const role = (user as any).role;
    if (role === 'MEDICAL_CENTER_ADMIN' || role === 'RADIOLOGIST') {
      setNeedsOnboarding(!(user as any).onboardingComplete);
    }
    setChecked(true);
  }, [isAuthenticated, user, isPublicPage]);

  const dismiss = () => {
    if (user) sessionStorage.setItem(`onboarding_dismissed_${user.id}`, '1');
    setNeedsOnboarding(false);
  };

  if (!checked) return null;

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
            {(user as any).role === 'MEDICAL_CENTER_ADMIN' && (
              <CenterOnboarding onComplete={dismiss} onSkip={dismiss} />
            )}
            {(user as any).role === 'RADIOLOGIST' && (
              <RadiologistOnboarding onComplete={dismiss} onSkip={dismiss} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default OnboardingGuard;
