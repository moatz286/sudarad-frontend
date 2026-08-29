import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';

/** Brief full-screen blur/logo flash shown on every route change (350ms), masking the visual jump between pages rather than indicating real loading. */
const NavigationSplash: React.FC = () => {
  const location = useLocation();
  const [visible, setVisible] = useState(false);

  // setVisible(true) must re-arm on every navigation (even mid-splash) in
  // lockstep with the timer that hides it again — kept as a single effect
  // rather than split into a render-time adjustment + separate timer effect.
  useEffect(() => {
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 350);
    return () => clearTimeout(timer);
  }, [location.pathname]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-[200] flex flex-col items-center justify-center bg-white/70 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.p
            className="bg-linear-to-r from-blue-600 to-blue-800 bg-clip-text text-2xl font-bold text-transparent"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            Sudarad
          </motion.p>
          <div className="mt-3 flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="h-1.5 w-1.5 rounded-full bg-blue-500"
                animate={{ opacity: [0.25, 1, 0.25] }}
                transition={{ duration: 0.7, delay: i * 0.18, repeat: Infinity }}
              />
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default NavigationSplash;
