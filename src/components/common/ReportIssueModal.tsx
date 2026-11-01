import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquareWarning, X, Send, CheckCircle } from 'lucide-react';
import api from '../../api/axios';
import { useModalA11y } from '../../hooks/useModalA11y';
import Button from './Button';

const CATEGORIES = ['Bug', 'UI/UX Issue', 'Performance', 'Data Error', 'Missing Feature', 'Other'];

/**
 * Self-contained "report an issue" trigger + modal (owns its own open state,
 * so it can be dropped into a layout with no props) for any logged-in user
 * to file a bug/feedback report via `POST /notifications/report-issue`.
 * Focus trap/Escape-to-close handled by {@link useModalA11y}.
 */
const ReportIssueModal: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('Bug');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setCategory('Bug');
    setTitle('');
    setDescription('');
    setError('');
    setSent(false);
  };

  const handleOpen = () => { reset(); setOpen(true); };
  const handleClose = () => setOpen(false);
  const modalRef = useModalA11y<HTMLDivElement>(open, handleClose);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setLoading(true);
    setError('');
    try {
      await api.post('/notifications/report-issue', { category, title: title.trim(), description: description.trim() });
      setSent(true);
    } catch {
      setError('Failed to send report. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating trigger button */}
      <Button
        variant="ghost"
        onClick={handleOpen}
        title="Report a problem"
        aria-label="Report a problem"
        style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' }}
        className="fixed right-6 z-40 w-12 h-12 p-0 rounded-full bg-rose-500 hover:bg-rose-600 text-white shadow-lg shadow-rose-500/30 hover:scale-110"
      >
        <MessageSquareWarning size={20} />
      </Button>

      {/* Modal */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm"
              onClick={handleClose}
            />
            <motion.div
              key="modal"
              ref={modalRef}
              role="dialog"
              aria-modal="true"
              aria-label="Report a Problem"
              tabIndex={-1}
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="fixed bottom-20 right-6 left-6 z-50 w-auto max-w-sm sm:left-auto sm:w-full bg-slate-100 rounded-2xl shadow-2xl border border-slate-100 overflow-hidden focus:outline-none"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <MessageSquareWarning size={18} className="text-rose-500" />
                  <span className="font-semibold text-slate-800 text-sm">Report a Problem</span>
                </div>
                <Button variant="link" onClick={handleClose} aria-label="Close" className="text-slate-400 hover:text-slate-600">
                  <X size={18} />
                </Button>
              </div>

              {sent ? (
                <div className="px-5 py-10 text-center space-y-3">
                  <CheckCircle size={40} className="text-green-500 mx-auto" />
                  <p className="font-medium text-slate-800">Report sent!</p>
                  <p className="text-sm text-slate-500">Our team has been notified and will look into this.</p>
                  <Button
                    variant="ghost"
                    onClick={handleClose}
                    className="mt-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm"
                  >
                    Close
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="p-5 space-y-4">
                  {/* Category */}
                  <div>
                    <label htmlFor="report-issue-category" className="block text-xs font-medium text-slate-600 mb-1">Category</label>
                    <select
                      id="report-issue-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
                    >
                      {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </div>

                  {/* Title */}
                  <div>
                    <label htmlFor="report-issue-title" className="block text-xs font-medium text-slate-600 mb-1">Title <span className="text-rose-500">*</span></label>
                    <input
                      id="report-issue-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Brief description of the issue"
                      maxLength={120}
                      required
                      className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
                    />
                  </div>

                  {/* Description */}
                  <div>
                    <label htmlFor="report-issue-details" className="block text-xs font-medium text-slate-600 mb-1">Details <span className="text-rose-500">*</span></label>
                    <textarea
                      id="report-issue-details"
                      rows={4}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="What happened? What did you expect? Steps to reproduce…"
                      required
                      className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
                    />
                  </div>

                  {error && <p className="text-xs text-rose-600">{error}</p>}

                  <Button
                    type="submit"
                    variant="ghost"
                    disabled={loading || !title.trim() || !description.trim()}
                    className="w-full gap-2 py-2.5 bg-rose-500 hover:bg-rose-600 text-white text-sm"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <><Send size={15} /> Send Report</>
                    )}
                  </Button>
                </form>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default ReportIssueModal;
