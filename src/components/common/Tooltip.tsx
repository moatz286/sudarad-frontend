import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  className?: string;
  maxWidth?: number;
}

/** Hover tooltip that wraps a single child element, showing `content` after `delay` ms on hover, positioned on the given `placement` side. */
const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  placement = 'top',
  delay = 300,
  className,
  maxWidth = 220,
}) => {
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = () => {
    timerRef.current = setTimeout(() => setVisible(true), delay);
  };
  const hide = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setVisible(false);
  };

  const positionClasses: Record<string, string> = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2.5',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2.5',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2.5',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2.5',
  };

  const arrowClasses: Record<string, string> = {
    top: 'top-full left-1/2 -translate-x-1/2 border-t-[#1e293b] border-x-transparent border-b-transparent',
    bottom: 'bottom-full left-1/2 -translate-x-1/2 border-b-[#1e293b] border-x-transparent border-t-transparent',
    left: 'left-full top-1/2 -translate-y-1/2 border-l-[#1e293b] border-y-transparent border-r-transparent',
    right: 'right-full top-1/2 -translate-y-1/2 border-r-[#1e293b] border-y-transparent border-l-transparent',
  };

  const motionVariants = {
    top:    { initial: { opacity: 0, y: 6, scale: 0.92 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: 4, scale: 0.92 } },
    bottom: { initial: { opacity: 0, y: -6, scale: 0.92 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: -4, scale: 0.92 } },
    left:   { initial: { opacity: 0, x: 6, scale: 0.92 }, animate: { opacity: 1, x: 0, scale: 1 }, exit: { opacity: 0, x: 4, scale: 0.92 } },
    right:  { initial: { opacity: 0, x: -6, scale: 0.92 }, animate: { opacity: 1, x: 0, scale: 1 }, exit: { opacity: 0, x: -4, scale: 0.92 } },
  };

  const v = motionVariants[placement];

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      <AnimatePresence>
        {visible && content && (
          <motion.span
            role="tooltip"
            initial={v.initial}
            animate={v.animate}
            exit={v.exit}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            style={{ maxWidth }}
            className={cn(
              'pointer-events-none absolute z-50 rounded-xl bg-[#1e293b] px-3 py-2 text-xs font-medium text-white shadow-xl whitespace-normal text-center leading-relaxed',
              positionClasses[placement],
              className,
            )}
          >
            {content}
            <span className={cn('absolute border-4', arrowClasses[placement])} />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
};

export default Tooltip;
