import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle, CheckCircle2, FileText, LoaderCircle,
  MessageSquarePlus, Star, ThumbsUp, ThumbsDown, X, PlayCircle, Send,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getErrorMessage } from '../../lib/utils';
import Button from '../common/Button';
import PaymentOtpModal from '../common/PaymentOtpModal';
import { paymentsApi } from '../../api/payments';
import {
  getAvailableSecondOpinions,
  getMySecondOpinions,
  getCenterSecondOpinions,
  respondToSecondOpinion,
  startSecondOpinion,
  submitSecondOpinion,
  provideSecondOpinionFeedback,
  cancelSecondOpinion,
} from '../../api/reports';

interface SO {
  id: string;
  status: string;
  priority?: string;
  reason?: string;
  specificQuestions?: string;
  expiresAt?: string;
  price?: number;
  paymentId?: string | null;
  requesterRating?: number;
  offeredPrice?: number;
  originalReportId?: string;
  assignedRadiologist?: { id?: string; user?: { firstName?: string; lastName?: string } };
  requestingCenter?: { id?: string; name?: string };
  study?: { id?: string; modality?: string; patientName?: string };
  secondOpinionReport?: { id?: string; content?: string };
  user?: { firstName?: string; lastName?: string };
  createdAt?: string;
  [key: string]: unknown;
}

/* ── Status badge ─────────────────────────────────────────────────── */
const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const map: Record<string, string> = {
    PENDING: 'bg-amber-100 text-amber-700',
    ACCEPTED: 'bg-blue-100 text-blue-700',
    IN_PROGRESS: 'bg-indigo-100 text-indigo-700',
    COMPLETED: 'bg-green-100 text-green-700',
    REJECTED: 'bg-red-100 text-red-700',
    EXPIRED: 'bg-slate-100 text-slate-500',
  };
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${map[status] ?? 'bg-slate-100 text-slate-600'}`}>
      {status.replace('_', ' ')}
    </span>
  );
};

/* ── Respond Modal (accept / reject) ─────────────────────────────── */
const RespondModal: React.FC<{ so: SO; onClose: () => void; onDone: () => void }> = ({ so, onClose, onDone }) => {
  const [accept, setAccept] = useState(true);
  const [message, setMessage] = useState('');
  const [counterOffer, setCounterOffer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await respondToSecondOpinion(so.id, {
        accept,
        message: message.trim() || undefined,
        counterOffer: counterOffer ? parseFloat(counterOffer) : undefined,
      });
      onDone();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to respond.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-md rounded-2xl bg-slate-100 p-6 shadow-2xl"
      >
        <Button variant="link" onClick={onClose} className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:text-slate-700">
          <X size={18} />
        </Button>
        <h2 className="text-lg font-bold text-slate-900">Respond to Request</h2>
        <p className="mt-1 text-sm text-slate-500">{so.study?.modality} · {so.requestingCenter?.name}</p>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle size={15} className="shrink-0" />{error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setAccept(true)}
              className={`flex-1 gap-2 rounded-xl border py-2.5 text-sm ${accept ? 'border-green-400 bg-green-50 text-green-700 hover:bg-green-50' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
              <ThumbsUp size={15} /> Accept
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setAccept(false)}
              className={`flex-1 gap-2 rounded-xl border py-2.5 text-sm ${!accept ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-50' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
              <ThumbsDown size={15} /> Reject
            </Button>
          </div>

          {accept && (
            <div>
              <label htmlFor="so-counter-offer" className="block text-xs font-medium text-slate-600 mb-1">Counter-offer price (SDG, optional)</label>
              <input
                id="so-counter-offer"
                type="number" min="0" value={counterOffer}
                onChange={(e) => setCounterOffer(e.target.value)}
                placeholder={so.price ? String(so.price) : '0'}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          )}

          <div>
            <label htmlFor="so-message" className="block text-xs font-medium text-slate-600 mb-1">{accept ? 'Note (optional)' : 'Reason for rejection (optional)'}</label>
            <textarea
              id="so-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <Button variant="ghost" type="button" onClick={onClose} className="border border-slate-200 text-sm text-slate-600 hover:bg-slate-50">Cancel</Button>
            <Button
              type="submit" variant="ghost" disabled={submitting}
              className={`gap-2 rounded-xl text-white ${accept ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}`}
            >
              {submitting && <LoaderCircle size={14} className="animate-spin" />}
              {accept ? 'Accept' : 'Reject'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

/* ── Submit Modal (write the opinion) ────────────────────────────── */
const SubmitModal: React.FC<{ so: SO; onClose: () => void; onDone: () => void }> = ({ so, onClose, onDone }) => {
  const [content, setContent] = useState('');
  const [impression, setImpression] = useState('');
  const [agreement, setAgreement] = useState<'AGREE' | 'PARTIALLY_AGREE' | 'DISAGREE'>('AGREE');
  const [confidence, setConfidence] = useState(4);
  const [recommendations, setRecommendations] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) { setError('Report content is required.'); return; }
    setSubmitting(true);
    setError('');
    try {
      await submitSecondOpinion(so.id, {
        content: content.trim(),
        impression: impression.trim() || undefined,
        agreement,
        confidenceLevel: confidence,
        recommendations: recommendations.trim() || undefined,
      });
      onDone();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to submit.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-2xl rounded-2xl bg-slate-100 p-6 shadow-2xl overflow-y-auto max-h-[90vh]"
      >
        <Button variant="link" onClick={onClose} className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:text-slate-700">
          <X size={18} />
        </Button>
        <h2 className="text-lg font-bold text-slate-900">Submit Second Opinion</h2>
        <p className="mt-1 text-sm text-slate-500">{so.study?.modality} — {so.requestingCenter?.name}</p>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle size={15} className="shrink-0" />{error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="so-report-content" className="block text-xs font-medium text-slate-600 mb-1">Report Content <span className="text-red-500">*</span></label>
            <textarea
              id="so-report-content"
              value={content} onChange={(e) => setContent(e.target.value)} rows={6} required
              placeholder="Detailed findings and analysis…"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none"
            />
          </div>

          <div>
            <label htmlFor="so-impression" className="block text-xs font-medium text-slate-600 mb-1">Impression (optional)</label>
            <textarea
              id="so-impression"
              value={impression} onChange={(e) => setImpression(e.target.value)} rows={2}
              placeholder="Summary impression…"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none"
            />
          </div>

          <div className="flex gap-4">
            <div className="flex-1">
              <label htmlFor="so-agreement" className="block text-xs font-medium text-slate-600 mb-1">Agreement with original report</label>
              <select
                id="so-agreement"
                value={agreement} onChange={(e) => setAgreement(e.target.value as typeof agreement)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
              >
                <option value="AGREE">Agree</option>
                <option value="PARTIALLY_AGREE">Partially agree</option>
                <option value="DISAGREE">Disagree</option>
              </select>
            </div>
            <div className="flex-1">
              <label htmlFor="so-confidence" className="block text-xs font-medium text-slate-600 mb-1">Confidence level ({confidence}/5)</label>
              <input
                id="so-confidence"
                type="range" min={1} max={5} value={confidence}
                onChange={(e) => setConfidence(Number(e.target.value))}
                className="w-full mt-2 accent-blue-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="so-recommendations" className="block text-xs font-medium text-slate-600 mb-1">Recommendations (optional)</label>
            <textarea
              id="so-recommendations"
              value={recommendations} onChange={(e) => setRecommendations(e.target.value)} rows={2}
              placeholder="Follow-up recommendations…"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <Button variant="ghost" type="button" onClick={onClose} className="border border-slate-200 text-sm text-slate-600 hover:bg-slate-50">Cancel</Button>
            <Button
              type="submit" variant="primary" disabled={submitting}
              className="gap-2"
            >
              {submitting ? <LoaderCircle size={14} className="animate-spin" /> : <Send size={14} />}
              Submit Opinion
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

/* ── Feedback Modal (center admin) ───────────────────────────────── */
const FeedbackModal: React.FC<{ so: SO; onClose: () => void; onDone: () => void }> = ({ so, onClose, onDone }) => {
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await provideSecondOpinionFeedback(so.id, { rating, feedback: feedback.trim() || undefined });
      onDone();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to submit feedback.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-md rounded-2xl bg-slate-100 p-6 shadow-2xl"
      >
        <Button variant="link" onClick={onClose} className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:text-slate-700">
          <X size={18} />
        </Button>
        <h2 className="text-lg font-bold text-slate-900">Rate Second Opinion</h2>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle size={15} className="shrink-0" />{error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <fieldset className="border-0 p-0 m-0">
            <legend className="block text-xs font-medium text-slate-600 mb-2">Rating</legend>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <Button
                  key={star}
                  type="button"
                  variant="ghost"
                  className="p-0 hover:bg-transparent"
                  aria-label={`Rate ${star} star${star === 1 ? '' : 's'}`}
                  aria-pressed={star <= rating}
                  onClick={() => setRating(star)}
                >
                  <Star size={24} className={star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
                </Button>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="so-feedback" className="block text-xs font-medium text-slate-600 mb-1">Feedback (optional)</label>
            <textarea
              id="so-feedback"
              value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={3}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-1">
            <Button variant="ghost" type="button" onClick={onClose} className="border border-slate-200 text-sm text-slate-600 hover:bg-slate-50">Cancel</Button>
            <Button
              type="submit" variant="primary" disabled={submitting}
              className="gap-2"
            >
              {submitting && <LoaderCircle size={14} className="animate-spin" />}
              Submit Feedback
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

/* ── Card shared between both roles ──────────────────────────────── */
const SOCard: React.FC<{
  so: SO;
  role: 'radiologist' | 'center';
  onAction: () => void;
}> = ({ so, role, onAction }) => {
  const [acting, setActing] = useState(false);
  const [modal, setModal] = useState<'respond' | 'submit' | 'feedback' | 'pay' | null>(null);

  const handleStart = async () => {
    setActing(true);
    try {
      await startSecondOpinion(so.id);
      onAction();
    } catch { /* swallow */ }
    finally { setActing(false); }
  };

  const handleCancel = async () => {
    if (!confirm('Cancel this second opinion request?')) return;
    setActing(true);
    try {
      await cancelSecondOpinion(so.id);
      onAction();
    } catch { /* swallow */ }
    finally { setActing(false); }
  };

  const expiresAt = so.expiresAt ? new Date(so.expiresAt) : null;
  const isExpired = expiresAt && expiresAt < new Date();

  return (
    <>
      <div className="card p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              {so.study?.modality ?? '—'} · {so.requestingCenter?.name ?? so.requestingCenter?.id ?? '—'}
            </p>
            <p className="mt-0.5 text-sm font-medium text-secondary-900 truncate">
              {so.reason || 'No reason provided'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {so.priority === 'URGENT' && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">URGENT</span>
            )}
            <StatusBadge status={so.status} />
          </div>
        </div>

        {so.specificQuestions && (
          <p className="text-xs text-slate-500 italic">"{so.specificQuestions}"</p>
        )}

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
          {so.price && <span>Offered: <strong>{so.price} SDG</strong></span>}
          {expiresAt && (
            <span className={isExpired ? 'text-red-500' : ''}>
              {isExpired ? 'Expired' : `Expires ${expiresAt.toLocaleDateString()}`}
            </span>
          )}
          {so.assignedRadiologist && (
            <span>Assigned to: <strong>Dr. {so.assignedRadiologist.user?.lastName}</strong></span>
          )}
          {so.requesterRating && (
            <span className="flex items-center gap-1">
              <Star size={11} className="fill-amber-400 text-amber-400" />
              {so.requesterRating}/5
            </span>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2 pt-1">
          {role === 'radiologist' && so.status === 'PENDING' && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setModal('respond')}
              className="gap-1.5 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
            >
              <MessageSquarePlus size={13} /> Respond
            </Button>
          )}

          {role === 'radiologist' && so.status === 'ACCEPTED' && (
            <Button
              variant="ghost"
              size="xs"
              onClick={handleStart}
              disabled={acting}
              className="gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
            >
              {acting ? <LoaderCircle size={13} className="animate-spin" /> : <PlayCircle size={13} />}
              Start
            </Button>
          )}

          {role === 'radiologist' && so.status === 'IN_PROGRESS' && (
            <Button
              variant="primary"
              size="xs"
              onClick={() => setModal('submit')}
              className="gap-1.5"
            >
              <Send size={13} /> Submit Opinion
            </Button>
          )}

          {role === 'center' && so.status === 'COMPLETED' && !so.requesterRating && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setModal('feedback')}
              className="gap-1.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
            >
              <Star size={13} /> Rate
            </Button>
          )}

          {role === 'center' && !!so.price && !so.paymentId && (
            <Button
              variant="primary"
              size="xs"
              onClick={() => setModal('pay')}
              className="gap-1.5"
            >
              Pay {so.price} SDG
            </Button>
          )}

          {role === 'center' && (so.status === 'PENDING' || so.status === 'ACCEPTED') && (
            <Button
              variant="ghost"
              size="xs"
              onClick={handleCancel}
              disabled={acting}
              className="gap-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              {acting ? <LoaderCircle size={13} className="animate-spin" /> : <X size={13} />}
              Cancel
            </Button>
          )}

          {so.status === 'COMPLETED' && so.secondOpinionReport && (
            <span className="flex items-center gap-1 text-xs text-green-700">
              <CheckCircle2 size={13} /> Opinion submitted
            </span>
          )}
        </div>
      </div>

      <AnimatePresence>
        {modal === 'respond' && (
          <RespondModal so={so} onClose={() => setModal(null)} onDone={() => { setModal(null); onAction(); }} />
        )}
        {modal === 'submit' && (
          <SubmitModal so={so} onClose={() => setModal(null)} onDone={() => { setModal(null); onAction(); }} />
        )}
        {modal === 'feedback' && (
          <FeedbackModal so={so} onClose={() => setModal(null)} onDone={() => { setModal(null); onAction(); }} />
        )}
      </AnimatePresence>

      {modal === 'pay' && (
        <PaymentOtpModal
          open
          onClose={() => setModal(null)}
          title="Second Opinion Fee"
          amountLabel={`Pay ${so.price} SDG to send this request to a specialist.`}
          onInitiate={(accountId) => paymentsApi.initiateSecondOpinionPayment(so.id, accountId)}
          onSuccess={() => { setModal(null); onAction(); }}
        />
      )}
    </>
  );
};

/* ── Main Page ────────────────────────────────────────────────────── */

const SecondOpinionsPage: React.FC = () => {
  const { user } = useAuth();
  const isRadiologist = user?.role === 'RADIOLOGIST';
  const isCenter = user?.role === 'MEDICAL_CENTER_ADMIN';

  const [tab, setTab] = useState<'available' | 'mine'>('available');
  const [items, setItems] = useState<SO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetch = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let data: SO[] = [];
      if (isRadiologist) {
        data = tab === 'available'
          ? (await getAvailableSecondOpinions()) as SO[]
          : (await getMySecondOpinions()) as SO[];
      } else if (isCenter) {
        data = (await getCenterSecondOpinions()) as SO[];
      }
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load second opinions.'));
    } finally {
      setLoading(false);
    }
  }, [tab, isRadiologist, isCenter]);

  useEffect(() => { fetch(); }, [fetch]);

  const showSuccess = (msg: string) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 3000);
    fetch();
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-secondary-900">Second Opinions</h1>
        <p className="mt-1 text-secondary-500">
          {isRadiologist
            ? 'Browse available requests or manage opinions you have accepted.'
            : 'Track second opinion requests submitted by your center.'}
        </p>
      </div>

      {isRadiologist && (
        <div className="flex gap-2">
          {(['available', 'mine'] as const).map((t) => (
            <Button
              key={t}
              variant="ghost"
              onClick={() => setTab(t)}
              className={tab === t ? 'bg-blue-600 text-white hover:bg-blue-600' : 'border border-slate-200 text-slate-600 hover:bg-slate-50'}
            >
              {t === 'available' ? 'Available Requests' : 'My Opinions'}
            </Button>
          ))}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={16} className="shrink-0" />{error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-3 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 size={16} className="shrink-0" />{success}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center">
          <div className="flex items-center gap-3 text-slate-600">
            <LoaderCircle className="animate-spin" size={22} />
            <span className="text-sm font-medium">Loading…</span>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="card flex flex-col items-center justify-center gap-3 py-16 text-center">
          <FileText size={40} className="text-slate-300" />
          <p className="text-lg font-semibold text-slate-700">
            {isRadiologist && tab === 'available' ? 'No available requests' : 'No second opinions yet'}
          </p>
          <p className="max-w-sm text-sm text-slate-500">
            {isRadiologist && tab === 'available'
              ? 'New requests matching your specialization will appear here.'
              : isRadiologist
              ? 'Second opinions you accept will appear here.'
              : 'Submit a second opinion request from the Reports page.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((so) => (
            <SOCard
              key={so.id}
              so={so}
              role={isCenter ? 'center' : 'radiologist'}
              onAction={() => showSuccess('Updated successfully.')}
            />
          ))}
        </div>
      )}
    </motion.div>
  );
};

export default SecondOpinionsPage;
