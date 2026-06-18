import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import CenterOnboarding from '../centers/CenterOnboarding';
import RadiologistOnboarding from '../radiologists/RadiologistOnboarding';

const OnboardingGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const [checked, setChecked] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !user) { setChecked(true); return; }
    const dismissed = sessionStorage.getItem(`onboarding_dismissed_${user.id}`);
    if (dismissed) { setChecked(true); return; }
    const role = (user as any).role;
    if (role === 'MEDICAL_CENTER_ADMIN' || role === 'RADIOLOGIST') {
      setNeedsOnboarding(!(user as any).onboardingComplete);
    }
    setChecked(true);
  }, [isAuthenticated, user]);

  const dismiss = () => {
    if (user) sessionStorage.setItem(`onboarding_dismissed_${user.id}`, '1');
    setNeedsOnboarding(false);
  };

  if (!checked) return null;

  return (
    <>
      {children}
      <AnimatePresence>
        {needsOnboarding && user && (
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
