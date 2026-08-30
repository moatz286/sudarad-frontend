import React, { useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import { Smartphone, ShieldCheck, CheckCircle2, XCircle } from 'lucide-react';
import Button from './Button';
import { getErrorMessage } from '../../lib/utils';
import { paymentsApi } from '../../api/payments';
import type { Payment } from '../../api/payments';

interface PaymentOtpModalProps {
  open: boolean;
  onClose: () => void;
  /** Human label for what's being paid for, e.g. "Study Payment", "Second Opinion Fee". */
  title: string;
  amountLabel: string;
  /** Starts the Bravo OTP flow for the given wallet number; returns the created/reused Payment row. */
  onInitiate: (accountId: string) => Promise<Payment>;
  /** Called once the payment reaches COMPLETED. */
  onSuccess: (payment: Payment) => void;
}

type Step = 'account' | 'otp' | 'success';

/** Bravo mobile-wallet OTP debit flow: enter wallet number -> request OTP -> enter
 *  OTP -> confirm. Generic across study/second-opinion/subscription payments —
 *  callers only supply how to initiate and what to do on success. */
const PaymentOtpModal: React.FC<PaymentOtpModalProps> = ({ open, onClose, title, amountLabel, onInitiate, onSuccess }) => {
  const [step, setStep] = useState<Step>('account');
  const [accountId, setAccountId] = useState('');
  const [otp, setOtp] = useState('');
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setStep('account');
    setAccountId('');
    setOtp('');
    setPayment(null);
    setError('');
  };

  const handleClose = () => {
    if (loading) return;
    reset();
    onClose();
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{9,15}$/.test(accountId)) {
      setError('Enter a valid wallet/phone number (9-15 digits).');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const p = await onInitiate(accountId);
      setPayment(p);
      setStep('otp');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not start the payment. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payment || !/^\d{4,8}$/.test(otp)) {
      setError('Enter the OTP you received.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const confirmed = await paymentsApi.confirmPayment(payment.id, otp);
      if (confirmed.status === 'COMPLETED') {
        setPayment(confirmed);
        setStep('success');
        onSuccess(confirmed);
      } else {
        setPayment(confirmed);
        setError(confirmed.lastResponseMessage || 'Payment could not be confirmed.');
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Could not confirm the payment. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} PaperProps={{ className: 'rounded-2xl p-1 w-full max-w-sm' }}>
      <DialogTitle className="flex items-center gap-2 pb-1">
        <Smartphone className="text-blue-600" size={22} />
        <span className="text-lg font-semibold">{title}</span>
      </DialogTitle>

      <DialogContent>
        <p className="text-sm text-secondary-500 mb-4">{amountLabel}</p>

        {step === 'account' && (
          <form id="payment-otp-account-form" onSubmit={handleRequestOtp} className="space-y-3">
            <div>
              <label htmlFor="payment-account-id" className="block text-xs font-medium text-secondary-600 mb-1">
                Wallet / phone number
              </label>
              <input
                id="payment-account-id"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value.trim())}
                placeholder="e.g. 0115979161"
                autoFocus
                className="w-full text-sm border border-secondary-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
              />
            </div>
            <p className="text-xs text-secondary-400">You'll receive a one-time code on this wallet to authorize the payment.</p>
          </form>
        )}

        {step === 'otp' && (
          <form id="payment-otp-confirm-form" onSubmit={handleConfirm} className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
              <ShieldCheck size={16} />
              Code sent to {payment?.maskedAccountId ?? 'your wallet'}
            </div>
            <div>
              <label htmlFor="payment-otp" className="block text-xs font-medium text-secondary-600 mb-1">
                One-time code
              </label>
              <input
                id="payment-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.trim())}
                placeholder="12345"
                autoFocus
                className="w-full text-sm border border-secondary-200 rounded-xl px-3 py-2.5 tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
              />
              {payment && payment.attemptsRemaining < 5 && (
                <p className="text-xs text-amber-600 mt-1">{payment.attemptsRemaining} attempt(s) remaining.</p>
              )}
            </div>
          </form>
        )}

        {step === 'success' && (
          <div className="text-center py-4 space-y-2">
            <CheckCircle2 size={40} className="text-emerald-500 mx-auto" />
            <p className="font-medium text-secondary-800">Payment successful</p>
            {payment?.transactionId && <p className="text-xs text-secondary-400">Ref: {payment.transactionId}</p>}
          </div>
        )}

        {error && step !== 'success' && (
          <p className="flex items-start gap-1.5 text-xs text-rose-600 mt-3">
            <XCircle size={14} className="mt-0.5 shrink-0" />
            {error}
          </p>
        )}
      </DialogContent>

      <DialogActions className="gap-2 px-6 pb-4">
        {step === 'success' ? (
          <Button variant="primary" onClick={handleClose} className="w-full">
            Done
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={handleClose} disabled={loading}>
              Cancel
            </Button>
            <Button
              type="submit"
              form={step === 'account' ? 'payment-otp-account-form' : 'payment-otp-confirm-form'}
              variant="primary"
              loading={loading}
            >
              {step === 'account' ? 'Send code' : 'Confirm payment'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default PaymentOtpModal;
