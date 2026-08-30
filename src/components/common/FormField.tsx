import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HelpCircle, AlertCircle, CheckCircle2 } from 'lucide-react';
import Tooltip from './Tooltip';
import { cn } from '../../lib/utils';

interface FormFieldProps {
  id: string;                  // shared with the input via htmlFor/id/aria-describedby
  label: string;
  hint?: string;               // tooltip shown on ? icon
  helper?: string;             // static helper text below input
  error?: string;
  success?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Standard label + input wrapper wiring up accessibility associations
 * (`htmlFor`/`id`, `aria-describedby` pointing at whichever of
 * error/success/helper text is shown) so form fields across the app don't
 * each reimplement that plumbing. `children` is the actual input/select.
 */
const FormField: React.FC<FormFieldProps> = ({
  id,
  label,
  hint,
  helper,
  error,
  success,
  required,
  className,
  children,
}) => {
  const descriptionId = error || success || helper ? `${id}-description` : undefined;

  return (
  <div className={cn('space-y-1', className)}>
    <div className="flex items-center gap-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-secondary-700">
        {label}
        {required && <span className="text-rose-500 ml-0.5">*</span>}
      </label>
      {hint && (
        <Tooltip content={hint} placement="right" delay={150} maxWidth={260}>
          <button type="button" tabIndex={-1} className="text-secondary-400 hover:text-blue-500 transition-colors">
            <HelpCircle size={14} />
          </button>
        </Tooltip>
      )}
    </div>

    {children}

    <AnimatePresence mode="wait">
      {error ? (
        <motion.p
          key="error"
          id={descriptionId}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.15 }}
          className="flex items-center gap-1 text-xs text-rose-600 font-medium"
        >
          <AlertCircle size={12} /> {error}
        </motion.p>
      ) : success ? (
        <motion.p
          key="success"
          id={descriptionId}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.15 }}
          className="flex items-center gap-1 text-xs text-emerald-600 font-medium"
        >
          <CheckCircle2 size={12} /> {success}
        </motion.p>
      ) : helper ? (
        <motion.p
          key="helper"
          id={descriptionId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-xs text-secondary-400"
        >
          {helper}
        </motion.p>
      ) : null}
    </AnimatePresence>
  </div>
  );
};

export default FormField;
