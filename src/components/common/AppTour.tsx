import React, { useEffect, useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { X, ArrowRight, ArrowLeft, Sparkles } from 'lucide-react';
import Button from './Button';

export type TourStep = {
  target: string;
  title: string;
  content: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
};

interface AppTourProps {
  /** Ordered steps, each targeting a `[data-tour]`-style CSS selector on the page. */
  steps: TourStep[];
  /** Distinguishes tours in localStorage so completing one tour doesn't mark a different one (e.g. on another page) as seen. */
  tourKey: string;
  onComplete?: () => void;
  /** Starts the tour immediately on mount rather than waiting for an explicit trigger (e.g. a "take a tour" button). */
  autoStart?: boolean;
}

interface Rect { top: number; left: number; width: number; height: number; }

const PAD = 12;
const CARD_W = 300;
const CARD_H = 200;
const SCROLL_SETTLE_MS = 420;

function getRect(selector: string): Rect | null {
  const el = document.querySelector(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

// Sticky page headers (Layout/AdminLayout/AccountantLayout, offset further by
// the email-verify banner) sit above the tour card in z-order (card z-[120] >
// header z-30/z-50), so a card clamped only to the viewport edge can render
// on top of and obscure the header's own controls. Treat the header's bottom
// edge as an additional top boundary, not just y=0.
function getHeaderSafeTop(): number {
  const header = document.querySelector('header');
  return header ? header.getBoundingClientRect().bottom + PAD : 0;
}

// Other tour-target panels on the same page (e.g. a neighboring dashboard
// card) aren't accounted for by pure viewport-fit math, so a placement that
// "fits the screen" can still land on top of one of them. Collect every
// other [data-tour] element's rect as an obstacle to steer clear of.
function getObstacles(excludeTarget: string): Rect[] {
  return Array.from(document.querySelectorAll('[data-tour]'))
    .filter((el) => !el.matches(excludeTarget))
    .map((el) => el.getBoundingClientRect());
}

function rectsOverlap(a: { top: number; left: number; width: number; height: number }, b: Rect): boolean {
  return a.left < b.left + b.width && a.left + a.width > b.left &&
         a.top  < b.top  + b.height && a.top  + a.height > b.top;
}

function candidatePos(rect: Rect, placement: NonNullable<TourStep['placement']>) {
  const cx = rect.left + rect.width / 2;
  const cy = rect.top  + rect.height / 2;
  switch (placement) {
    case 'bottom': return { top: rect.top + rect.height + PAD + 8, left: cx - CARD_W / 2 };
    case 'top':    return { top: rect.top - CARD_H - PAD - 8,     left: cx - CARD_W / 2 };
    case 'right':  return { top: cy - CARD_H / 2, left: rect.left + rect.width + PAD + 8 };
    case 'left':   return { top: cy - CARD_H / 2, left: rect.left - CARD_W - PAD - 8 };
  }
}

function getCardPos(rect: Rect, target: string, placement?: TourStep['placement']) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const headerSafeTop = getHeaderSafeTop();
  const clamp = (pos: { top: number; left: number }) => ({
    top:  Math.max(headerSafeTop + 8, Math.min(pos.top,  vh - CARD_H - 8)),
    left: Math.max(8, Math.min(pos.left, vw - CARD_W - 8)),
  });

  const order: NonNullable<TourStep['placement']>[] = ['bottom', 'top', 'right', 'left'];
  const candidates = placement ? [placement, ...order.filter((p) => p !== placement)] : order;
  const obstacles = getObstacles(target);

  // First pass: an on-screen placement that doesn't cover another tour panel.
  for (const p of candidates) {
    const clamped = clamp(candidatePos(rect, p));
    const card = { ...clamped, width: CARD_W, height: CARD_H };
    if (!obstacles.some((o) => rectsOverlap(card, o))) return clamped;
  }
  // Fall back to the originally-preferred (or first) placement, clamped —
  // still on-screen and below the header, just possibly touching a sibling.
  return clamp(candidatePos(rect, placement ?? 'bottom'));
}

/**
 * Guided-tour overlay that spotlights DOM elements by CSS selector (portal-
 * rendered so it can overlay anything on the page). Persists completion to
 * localStorage keyed by `tourKey` so a tour only auto-starts once per user.
 * Placement is computed dynamically each step, steering the card clear of
 * page headers ({@link getHeaderSafeTop}) and other `[data-tour]` targets
 * ({@link getObstacles}) rather than just clamping to the viewport edges,
 * since either alone can leave the card overlapping real UI.
 */
const AppTour: React.FC<AppTourProps> = ({ steps, tourKey, onComplete, autoStart = true }) => {
  const { t, i18n } = useTranslation('common');
  const isRtl = i18n.dir() === 'rtl';
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardVisible, setCardVisible] = useState(false);
  const rafRef  = useRef<number>(undefined);
  const activeRef = useRef(false); // used inside rAF to stop self-scheduling immediately
  const storageKey = `tour_done_${tourKey}`;

  useEffect(() => {
    if (autoStart && !localStorage.getItem(storageKey)) {
      const t = setTimeout(() => setActive(true), 900);
      return () => clearTimeout(t);
    }
  }, [autoStart, storageKey]);

  // Keep activeRef in sync so the rAF callback can stop itself without a stale closure
  useEffect(() => { activeRef.current = active; }, [active]);

  const trackRectRef = useRef<() => void>(undefined);
  const trackRect = useCallback(() => {
    if (!activeRef.current) return; // stop self-scheduling once tour finishes
    const r = getRect(steps[step]?.target);
    setRect(r);
    rafRef.current = requestAnimationFrame(() => trackRectRef.current?.());
  }, [step, steps]);
  useEffect(() => { trackRectRef.current = trackRect; }, [trackRect]);

  const [prevActive, setPrevActive] = useState(active);
  if (active !== prevActive) {
    setPrevActive(active);
    if (!active) setRect(null);
  }

  useEffect(() => {
    if (!active) return;
    rafRef.current = requestAnimationFrame(trackRect);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [active, trackRect]);

  // When step changes: hide card, scroll into view, reveal card after scroll settles.
  // setCardVisible(false) stays inside the effect (not hoisted to a render-time
  // adjustment like the rect reset above) because it must re-arm on every
  // active/step transition in lockstep with the scrollIntoView + settle timer
  // that follows it in the same effect run — splitting it out risks the two
  // falling out of sync.
  useEffect(() => {
    if (!active) return;
    setCardVisible(false);
    const el = document.querySelector(steps[step]?.target);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    const t = setTimeout(() => setCardVisible(true), SCROLL_SETTLE_MS);
    return () => clearTimeout(t);
  }, [active, step, steps]);

  const finish = () => {
    activeRef.current = false; // stop rAF before React state update
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setActive(false);
    setCardVisible(false);
    setRect(null);
    localStorage.setItem(storageKey, '1');
    onComplete?.();
  };

  const next = () => { if (step < steps.length - 1) setStep(s => s + 1); else finish(); };
  const prev = () => { if (step > 0) setStep(s => s - 1); };
  const startTour = () => { setStep(0); setActive(true); };

  const current = steps[step];
  const cardPos = rect && cardVisible && current ? getCardPos(rect, current.target, current.placement) : null;

  return (
    <>
      {/* Floating trigger — always visible */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={startTour}
        className="fixed bottom-20 right-6 z-[90] flex items-center gap-2 bg-gradient-to-r from-blue-600 to-blue-800 text-white text-sm font-semibold px-4 py-2.5 rounded-2xl shadow-lg hover:shadow-xl transition-shadow"
        title={t('tour.startTour')}
      >
        <Sparkles size={16} /> {t('tour.tourButton')}
      </motion.button>

      {createPortal(
        <AnimatePresence>
          {active && (
            /*
             * Single keyed motion.div wrapping EVERYTHING — this is critical.
             * AnimatePresence can only animate direct motion.* children.
             * Wrapping in a fragment broke exit: the fragment vanished
             * instantly and the box-shadow overlay stayed on screen.
             */
            <motion.div
              key="tour"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[110] pointer-events-none"
            >
              {/* Spotlight — its box-shadow IS the dark backdrop */}
              {rect ? (
                <motion.div
                  animate={{
                    top:    rect.top  - PAD,
                    left:   rect.left - PAD,
                    width:  rect.width  + PAD * 2,
                    height: rect.height + PAD * 2,
                  }}
                  transition={{ type: 'spring', damping: 28, stiffness: 280 }}
                  className="absolute rounded-2xl"
                  style={{ boxShadow: '0 0 0 9999px rgba(0,0,0,0.54)' }}
                />
              ) : (
                /* Fallback while spotlight is not yet positioned */
                <div className="absolute inset-0" style={{ backgroundColor: 'rgba(0,0,0,0.54)' }} />
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Step card — separate portal so z-index stacking is independent */}
      {createPortal(
        <AnimatePresence mode="wait">
          {cardPos && active && (
            <motion.div
              key={`card-${step}`}
              initial={{ opacity: 0, scale: 0.88, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 6 }}
              transition={{ type: 'spring', damping: 22, stiffness: 320 }}
              style={{ top: cardPos.top, left: cardPos.left, width: CARD_W }}
              className="fixed z-[120] bg-slate-100 rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="h-1 bg-gradient-to-r from-blue-500 to-blue-700" />
              <div className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-blue-400 bg-blue-50 px-2.5 py-1 rounded-full">
                    {t('tour.step', { current: step + 1, total: steps.length })}
                  </span>
                  <Button variant="link" onClick={finish} className="text-slate-400 hover:text-slate-600">
                    <X size={15} />
                  </Button>
                </div>

                <h3 className="text-base font-bold text-slate-900 mb-1.5">{current.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed mb-4">{current.content}</p>

                <div className="flex items-center gap-1.5 mb-4">
                  {steps.map((_, i) => (
                    <motion.div
                      key={i}
                      animate={{ width: i === step ? 20 : 6, backgroundColor: i === step ? 'var(--color-blue-500, #3b82f6)' : 'var(--color-slate-200, #e2e8f0)' }}
                      transition={{ duration: 0.22 }}
                      className="h-1.5 rounded-full"
                    />
                  ))}
                </div>

                <div className="flex items-center justify-between">
                  <Button
                    variant="link"
                    onClick={prev}
                    disabled={step === 0}
                    className="gap-1.5 text-sm text-slate-500 hover:text-slate-800 disabled:opacity-30"
                  >
                    {isRtl ? <ArrowRight size={14} /> : <ArrowLeft size={14} />} {t('tour.back')}
                  </Button>
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    onClick={next}
                    className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
                  >
                    {step === steps.length - 1 ? t('tour.finish') : t('tour.next')}
                    {step < steps.length - 1 && (isRtl ? <ArrowLeft size={14} /> : <ArrowRight size={14} />)}
                  </motion.button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
};

export default AppTour;
