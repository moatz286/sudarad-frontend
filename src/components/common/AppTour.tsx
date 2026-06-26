import React, { useEffect, useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ArrowRight, ArrowLeft, Sparkles } from 'lucide-react';

export type TourStep = {
  target: string;
  title: string;
  content: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
};

interface AppTourProps {
  steps: TourStep[];
  tourKey: string;
  onComplete?: () => void;
  autoStart?: boolean;
}

interface Rect { top: number; left: number; width: number; height: number; }

const PAD = 12;
const CARD_W = 300;
const CARD_H = 200; // generous estimate
const SCROLL_SETTLE_MS = 420;

function getRect(selector: string): Rect | null {
  const el = document.querySelector(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

function bestPlacement(rect: Rect, preferred?: TourStep['placement']): TourStep['placement'] {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const spaceBelow = vh - (rect.top + rect.height);
  const spaceAbove = rect.top;
  const spaceRight = vw - (rect.left + rect.width);
  const spaceLeft = rect.left;

  const needH = CARD_H + PAD + 16;
  const needW = CARD_W + PAD + 16;

  const fits = {
    bottom: spaceBelow >= needH,
    top: spaceAbove >= needH,
    right: spaceRight >= needW,
    left: spaceLeft >= needW,
  };

  if (preferred && fits[preferred]) return preferred;
  // fallback order
  if (fits.bottom) return 'bottom';
  if (fits.top) return 'top';
  if (fits.right) return 'right';
  if (fits.left) return 'left';
  // if nothing fits perfectly, pick the side with most space
  const spaces = [
    { p: 'bottom' as const, s: spaceBelow },
    { p: 'top' as const, s: spaceAbove },
    { p: 'right' as const, s: spaceRight },
    { p: 'left' as const, s: spaceLeft },
  ];
  return spaces.sort((a, b) => b.s - a.s)[0].p;
}

function getCardPosition(rect: Rect, placement: TourStep['placement']) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const p = bestPlacement(rect, placement);

  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  let top = 0;
  let left = 0;

  switch (p) {
    case 'bottom':
      top = rect.top + rect.height + PAD + 8;
      left = cx - CARD_W / 2;
      break;
    case 'top':
      top = rect.top - CARD_H - PAD - 8;
      left = cx - CARD_W / 2;
      break;
    case 'right':
      top = cy - CARD_H / 2;
      left = rect.left + rect.width + PAD + 8;
      break;
    case 'left':
      top = cy - CARD_H / 2;
      left = rect.left - CARD_W - PAD - 8;
      break;
  }

  // clamp so the card stays fully on-screen
  top  = Math.max(8, Math.min(top,  vh - CARD_H - 8));
  left = Math.max(8, Math.min(left, vw - CARD_W - 8));

  return { top, left };
}

const AppTour: React.FC<AppTourProps> = ({ steps, tourKey, onComplete, autoStart = true }) => {
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardVisible, setCardVisible] = useState(false);
  const rafRef = useRef<number>();
  const storageKey = `tour_done_${tourKey}`;

  useEffect(() => {
    if (autoStart && !localStorage.getItem(storageKey)) {
      const t = setTimeout(() => setActive(true), 900);
      return () => clearTimeout(t);
    }
  }, [autoStart, storageKey]);

  // Track element position continuously
  const trackRect = useCallback(() => {
    const r = getRect(steps[step]?.target);
    setRect(r);
    rafRef.current = requestAnimationFrame(trackRect);
  }, [step, steps]);

  useEffect(() => {
    if (!active) return;
    rafRef.current = requestAnimationFrame(trackRect);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [active, trackRect]);

  // When step changes: hide card, scroll element into view, re-show card after scroll settles
  useEffect(() => {
    if (!active) return;
    setCardVisible(false);
    const el = document.querySelector(steps[step]?.target);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
    const t = setTimeout(() => setCardVisible(true), SCROLL_SETTLE_MS);
    return () => clearTimeout(t);
  }, [active, step, steps]);

  const finish = () => {
    setActive(false);
    setCardVisible(false);
    localStorage.setItem(storageKey, '1');
    onComplete?.();
  };

  const next = () => { if (step < steps.length - 1) setStep(s => s + 1); else finish(); };
  const prev = () => { if (step > 0) setStep(s => s - 1); };
  const startTour = () => { setStep(0); setActive(true); };

  const current = steps[step];
  const cardPos = rect && cardVisible ? getCardPosition(rect, current?.placement) : null;

  return (
    <>
      {/* Floating trigger */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={startTour}
        className="fixed bottom-20 right-6 z-[90] flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-semibold px-4 py-2.5 rounded-2xl shadow-lg hover:shadow-xl transition-shadow"
        title="Start guided tour"
      >
        <Sparkles size={16} /> Tour
      </motion.button>

      {createPortal(
        <AnimatePresence>
          {active && (
            <>
              {/* Semi-transparent backdrop */}
              <motion.div
                key="backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[110] pointer-events-none"
                style={{ backgroundColor: 'rgba(0,0,0,0.52)' }}
              />

              {/* Spotlight — follows the target element */}
              {rect && (
                <motion.div
                  key="spotlight"
                  animate={{
                    top: rect.top - PAD,
                    left: rect.left - PAD,
                    width: rect.width + PAD * 2,
                    height: rect.height + PAD * 2,
                  }}
                  transition={{ type: 'spring', damping: 28, stiffness: 280 }}
                  className="fixed z-[111] rounded-2xl pointer-events-none"
                  style={{ boxShadow: '0 0 0 9999px rgba(0,0,0,0.52)' }}
                />
              )}

              {/* Step card — only shown after scroll settles */}
              <AnimatePresence mode="wait">
                {cardPos && (
                  <motion.div
                    key={`card-${step}`}
                    initial={{ opacity: 0, scale: 0.88, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: 6 }}
                    transition={{ type: 'spring', damping: 22, stiffness: 320 }}
                    style={{ top: cardPos.top, left: cardPos.left, width: CARD_W }}
                    className="fixed z-[120] bg-white rounded-2xl shadow-2xl overflow-hidden"
                  >
                    <div className="h-1 bg-gradient-to-r from-blue-500 to-indigo-500" />
                    <div className="p-5">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
                          Step {step + 1} / {steps.length}
                        </span>
                        <button onClick={finish} className="text-slate-400 hover:text-slate-600 transition-colors">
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
                            transition={{ duration: 0.22 }}
                            className="h-1.5 rounded-full"
                          />
                        ))}
                      </div>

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
              </AnimatePresence>
            </>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
};

export default AppTour;
