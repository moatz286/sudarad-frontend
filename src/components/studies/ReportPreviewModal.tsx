import React, { useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Printer, Send, ArrowLeft } from 'lucide-react';
import type { Study } from '../../types';
import type { ReportRadiologist } from '../reports/ReportDocument';
import ReportDocument from '../reports/ReportDocument';
import { useModalA11y } from '../../hooks/useModalA11y';
import Button from '../common/Button';

interface ReportPreviewModalProps {
  open: boolean;
  study: Study;
  draft: { content: string; impression: string };
  radiologist: ReportRadiologist;
  viewerUrl?: string;
  consultUrl?: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: () => void;
}

/**
 * Shows the report exactly as it will be printed/submitted (via
 * {@link ReportDocument}) before a radiologist finalizes it, with a real
 * print action that opens a separate print-formatted window rather than
 * printing the whole app page. `onSubmit` is left to the caller — this modal
 * only previews and confirms.
 */
const ReportPreviewModal: React.FC<ReportPreviewModalProps> = ({
  open,
  study,
  draft,
  radiologist,
  viewerUrl,
  consultUrl,
  submitting,
  onClose,
  onSubmit,
}) => {
  const printRef = useRef<HTMLDivElement>(null);
  const modalRef = useModalA11y<HTMLDivElement>(open, onClose);

  const handlePrint = useCallback(() => {
    const el = printRef.current;
    if (!el) return;

    // Collect page styles (Tailwind, etc.)
    const pageStyles = Array.from(document.styleSheets)
      .map((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((r) => r.cssText).join('\n');
        } catch {
          return '';
        }
      })
      .join('\n');

    const win = window.open('', '_blank', 'width=900,height=1100');
    if (!win) return;

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>Radiology Report — ${study.patientName}</title>
          <style>
            ${pageStyles}
            * { box-sizing: border-box; }
            body { margin: 0; background: white; }
            @page { size: A4; margin: 1.2cm 1.5cm; }
            @media print {
              body::before {
                content: "SUDARAD";
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%) rotate(-45deg);
                font-size: 120px;
                font-weight: 900;
                letter-spacing: 18px;
                color: rgba(59,130,246,0.05);
                pointer-events: none;
                user-select: none;
                white-space: nowrap;
                z-index: 0;
              }
              #__report_document { padding: 0 !important; }
            }
          </style>
        </head>
        <body>${el.outerHTML}</body>
      </html>
    `);

    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
      win.close();
    }, 600);
  }, [study.patientName]);

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-label="Report Preview"
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className="fixed inset-4 z-50 flex flex-col rounded-2xl bg-slate-100 shadow-2xl overflow-hidden md:inset-8 lg:inset-16 focus:outline-none"
          >
            {/* Toolbar */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-secondary-100 bg-slate-100 shrink-0">
              <div className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  icon
                  size="sm"
                  onClick={onClose}
                  aria-label="Back"
                  className="rounded-lg hover:bg-secondary-100 text-secondary-500"
                >
                  <ArrowLeft size={18} />
                </Button>
                <div>
                  <p className="text-sm font-semibold text-secondary-900">Report Preview</p>
                  <p className="text-xs text-secondary-400">Review before submitting — this cannot be undone</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  onClick={handlePrint}
                  className="gap-2 border border-secondary-200 text-secondary-700 text-sm hover:border-secondary-300 hover:bg-secondary-50"
                >
                  <Printer size={15} />
                  Print / Save PDF
                </Button>
                <Button
                  variant="primary"
                  onClick={onSubmit}
                  disabled={submitting}
                  className="gap-2 px-5 text-sm font-semibold"
                >
                  <Send size={15} />
                  {submitting ? 'Submitting…' : 'Submit Report'}
                </Button>
                <Button
                  variant="ghost"
                  icon
                  size="sm"
                  onClick={onClose}
                  aria-label="Close"
                  className="rounded-lg hover:bg-secondary-100 text-secondary-400 ml-1"
                >
                  <X size={18} />
                </Button>
              </div>
            </div>

            {/* Report content */}
            <div className="flex-1 overflow-y-auto bg-slate-100 py-8 px-4">
              <div className="shadow-xl rounded-lg overflow-hidden">
                <ReportDocument
                  study={study}
                  draft={draft}
                  radiologist={radiologist}
                  printRef={printRef}
                  viewerUrl={viewerUrl}
                  consultUrl={consultUrl}
                />
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default ReportPreviewModal;
