import React, { useEffect, useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ArrowRight, ArrowLeft, Sparkles } from 'lucide-react';

export interface TourStep {
  target: string;          // CSS selector for the highlighted element
  title: string;
  content: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

interface AppTourProps {
  steps: TourStep[];
  tourKey: string;         // unique key stored in localStorage
  onComplete?: () => void;
  autoStart?: boolean;     // true = start automatically if not seen before
}

interface Rect { top: number; left: number; width: number; height: number; }

const PAD = 10;

function getRect(selector: string): Rect | null {
  const el = document.querySelector(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

function getCardPosition(rect: Rect, placement: TourStep['placement'], cardW: number, cardH: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const positions = {
    bottom: { top: rect.top + rect.height + PAD + 10, left: Math.min(rect.left + rect.width / 2 - cardW / 2, vw - cardW - 16) },
    top:    { top: rect.top - cardH - PAD - 10, left: Math.min(rect.left + rect.width / 2 - cardW / 2, vw - cardW - 16) },
    right:  { top: Math.min(rect.top + rect.height / 2 - cardH / 2, vh - cardH - 16), left: rect.left + rect.width + PAD + 10 },
    left:   { top: Math.min(rect.top + rect.height / 2 - cardH / 2, vh - cardH - 16), left: rect.left - cardW - PAD - 10 },
  };

  const p = placement ?? 'bottom';
  const pos = positions[p];
  return {
    top: Math.max(8, pos.top),
    left: Math.max(8, pos.left),
  };
}

const CARD_W = 300;
const CARD_H = 180;

const AppTour: React.FC<AppTourProps> = ({ steps, tourKey, onComplete, autoStart = true }) => {
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const rafRef = useRef<number>();

  const storageKey = `tour_done_${tourKey}`;

  useEffect(() => {
    if (autoStart && !localStorage.getItem(storageKey)) {
      // Small delay so the page has time to render
      const t = setTimeout(() => setActive(true), 800);
      return () => clearTimeout(t);
    }
  }, [autoStart, storageKey]);

  const updateRect = useCallback(() => {
    if (!active) return;
    const current = steps[step];
    const r = getRect(current.target);
    setRect(r);
    rafRef.current = requestAnimationFrame(updateRect);
  }, [active, step, steps]);

  useEffect(() => {
    if (active) {
      rafRef.current = requestAnimationFrame(updateRect);
      return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
    }
  }, [active, updateRect]);

  useEffect(() => {
    if (active) {
      const el = document.querySelector(steps[step]?.target);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [active, step, steps]);

  const finish = () => {
    setActive(false);
    localStorage.setItem(storageKey, '1');
    onComplete?.();
  };

  const next = () => {
    if (step < steps.length - 1) setStep(s => s + 1);
    else finish();
  };

  const prev = () => { if (step > 0) setStep(s => s - 1); };

  const startTour = () => { setStep(0); setActive(true); };

  const current = steps[step];
  const cardPos = rect ? getCardPosition(rect, current?.placement, CARD_W, CARD_H) : null;

  return (
    <>
      {/* Trigger button — always visible so users can restart the tour */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.96 }}
        onClick={startTour}
        className="fixed bottom-6 right-6 z-[90] flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-semibold px-4 py-2.5 rounded-2xl shadow-lg hover:shadow-xl transition-shadow"
        title="Start guided tour"
      >
        <Sparkles size={16} />
        Tour
      </motion.button>

      {createPortal(
        <AnimatePresence>
          {active && (
            <>
              {/* Backdrop */}
              <motion.div
                key="backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[110] pointer-events-none"
                style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}
              />

              {/* Spotlight cutout */}
              {rect && (
                <motion.div
                  key="spotlight"
                  animate={{
                    top: rect.top - PAD,
                    left: rect.left - PAD,
                    width: rect.width + PAD * 2,
                    height: rect.height + PAD * 2,
                  }}
                  transition={{ type: 'spring', damping: 26, stiffness: 300 }}
                  className="fixed z-[111] rounded-2xl pointer-events-none"
                  style={{ boxShadow: '0 0 0 9999px rgba(0,0,0,0.55)' }}
                />
              )}

              {/* Step card */}
              {cardPos && (
                <motion.div
                  key={`card-${step}`}
                  initial={{ opacity: 0, scale: 0.88, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.88, y: 8 }}
                  transition={{ type: 'spring', damping: 22, stiffness: 320 }}
                  style={{ top: cardPos.top, left: cardPos.left, width: CARD_W }}
                  className="fixed z-[120] bg-white rounded-2xl shadow-2xl overflow-hidden"
                >
                  {/* Top accent */}
                  <div className="h-1 bg-gradient-to-r from-blue-500 to-indigo-500" />

                  <div className="p-5">
                    {/* Step indicator */}
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
                        Step {step + 1} of {steps.length}
                      </span>
                      <button
                        onClick={finish}
                        className="text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        <X size={15} />
                      </button>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 mb-1.5">{current.title}</h3>
                    <p className="text-sm text-slate-500 leading-relaxed mb-4">{current.content}</p>

                    {/* Progress dots */}
                    <div className="flex items-center gap-1.5 mb-4">
                      {steps.map((_, i) => (
                        <motion.div
                          key={i}
                          animate={{ width: i === step ? 20 : 6, backgroundColor: i === step ? '#3b82f6' : '#e2e8f0' }}
                          transition={{ duration: 0.25 }}
                          className="h-1.5 rounded-full"
                        />
                      ))}
                    </div>

                    {/* Navigation */}
                    <div className="flex items-center justify-between">
                      <button
                        onClick={prev}
                        disabled={step === 0}
                        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      >
                        <ArrowLeft size={14} /> Back
                      </button>
                      <motion.button
                        whileTap={{ scale: 0.95 }}
                        onClick={next}
                        className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
                      >
                        {step === steps.length - 1 ? 'Finish' : 'Next'}
                        {step < steps.length - 1 && <ArrowRight size={14} />}
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              )}
            </>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
};

export default AppTour;
