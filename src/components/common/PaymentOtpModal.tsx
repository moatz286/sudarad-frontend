import React, { useEffect, useRef, useState } from 'react';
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
  onInitiate: (accountId?: string) => Promise<Payment>;
  /** Centers pay from the wallet saved on their profile, so they are never asked for a number. Set false for them. */
  askAccount?: boolean;
  /** Centers only: saves a wallet number to the profile. Used once, when none is saved yet. */
  onSaveWallet?: (accountId: string) => Promise<void>;
  /** With onSaveWallet: proves the saved wallet is theirs by OTP before the first payment. */
  onInitiateVerification?: () => Promise<Payment>;
  /** Called once the payment reaches COMPLETED. */
  onSuccess: (payment: Payment) => void;
}

type Step = 'account' | 'otp' | 'success';

/** Bravo mobile-wallet OTP debit flow: enter wallet number -> request OTP -> enter
 *  OTP -> confirm. Generic across study/second-opinion/subscription payments —
 *  callers only supply how to initiate and what to do on success. */
const PaymentOtpModal: React.FC<PaymentOtpModalProps> = ({ open, onClose, title, amountLabel, onInitiate, onSuccess, askAccount = true, onSaveWallet, onInitiateVerification }) => {
  const [step, setStep] = useState<Step>('account');
  const [accountId, setAccountId] = useState('');
  const [otp, setOtp] = useState('');
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Centers: no wallet prompt unless the profile has none saved yet.
  const [needsWallet, setNeedsWallet] = useState(false);
  // 'verify' = the OTP step proves wallet ownership (1 SDG, refunded); 'pay' = the real payment.
  const [mode, setMode] = useState<'pay' | 'verify'>('pay');
  const [starting, setStarting] = useState(false);
  const autoStarted = useRef(false);
  const showAccountForm = step === 'account' && (askAccount || needsWallet);

  const startPayment = async (wallet?: string) => {
    setLoading(true);
    setStarting(true);
    setError('');
    try {
      const p = await onInitiate(wallet);
      setPayment(p);
      setNeedsWallet(false);
      setStep('otp');
    } catch (err) {
      const message = getErrorMessage(err, 'Could not start the payment. Please try again.');
      if (!askAccount && onSaveWallet && /wallet number/i.test(message)) {
        setNeedsWallet(true);
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
      setStarting(false);
    }
  };

  const startVerification = async () => {
    if (!onInitiateVerification) return;
    setLoading(true);
    setStarting(true);
    setError('');
    try {
      const p = await onInitiateVerification();
      setPayment(p);
      setMode('verify');
      setNeedsWallet(false);
      setStep('otp');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not send the verification code. Please try again.'));
    } finally {
      setLoading(false);
      setStarting(false);
    }
  };

  useEffect(() => {
    if (open && !askAccount && !autoStarted.current) {
      autoStarted.current = true;
      void startPayment();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, askAccount]);

  const reset = () => {
    autoStarted.current = false;
    setMode('pay');
    setNeedsWallet(false);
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
    if (!/^\d{8,15}$/.test(accountId)) {
      setError('Enter a valid wallet/phone number (8-15 digits).');
      return;
    }
    if (!askAccount && onSaveWallet) {
      setLoading(true);
      setError('');
      try {
        await onSaveWallet(accountId);
      } catch (err) {
        setError(getErrorMessage(err, 'Could not save the wallet number.'));
        setLoading(false);
        return;
      }
      setLoading(false);
      if (onInitiateVerification) {
        await startVerification();
      } else {
        await startPayment();
      }
      return;
    }
    await startPayment(accountId);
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
      if (confirmed.status === 'COMPLETED' && mode === 'verify') {
        // Wallet proven — now start the real payment (a second code).
        setOtp('');
        setPayment(null);
        setMode('pay');
        setStep('account');
        setLoading(false);
        await startPayment();
        return;
      } else if (confirmed.status === 'COMPLETED') {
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
        <span className="text-lg font-semibold text-gray-800">{title}</span>
      </DialogTitle>

      <DialogContent>
        <p className="text-sm text-gray-500 mb-4">{amountLabel}</p>

        {step === 'account' && starting && !needsWallet && (
          <p className="text-sm text-gray-500">Sending a one-time code to your saved wallet…</p>
        )}

        {showAccountForm && (
          <form id="payment-otp-account-form" onSubmit={handleRequestOtp} className="space-y-3">
            <div>
              <label htmlFor="payment-account-id" className="block text-xs font-medium text-gray-600 mb-1">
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
                className="w-full text-sm border border-gray-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
              />
            </div>
            <p className="text-xs text-gray-400">{askAccount
                ? "You'll receive a one-time code on this wallet to authorize the payment."
                : "Saved to your profile — you won't be asked again."}</p>
          </form>
        )}

        {step === 'otp' && (
          <form id="payment-otp-confirm-form" onSubmit={handleConfirm} className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
              <ShieldCheck size={16} />
              Code sent to {payment?.maskedAccountId ?? 'your wallet'}
            </div>
            {mode === 'verify' && (
              <p className="text-xs text-gray-500">
                Confirming this code proves the wallet is yours. 1 SDG is charged and refunded straight away.
              </p>
            )}
            <div>
              <label htmlFor="payment-otp" className="block text-xs font-medium text-gray-600 mb-1">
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
                className="w-full text-sm border border-gray-300 rounded-xl px-3 py-2.5 tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
              />
              {payment && payment.attemptsRemaining < 5 && (
                <p className="text-xs text-amber-800 mt-1">{payment.attemptsRemaining} attempt(s) remaining.</p>
              )}
            </div>
          </form>
        )}

        {step === 'success' && (
          <div className="text-center py-4 space-y-2">
            <CheckCircle2 size={40} className="text-emerald-500 mx-auto" />
            <p className="font-medium text-gray-800">Payment successful</p>
            {payment?.transactionId && <p className="text-xs text-gray-400">Ref: {payment.transactionId}</p>}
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
            {(step === 'otp' || showAccountForm) && <Button
              type="submit"
              form={step === 'account' ? 'payment-otp-account-form' : 'payment-otp-confirm-form'}
              variant="primary"
              loading={loading}
            >
              {step === 'account' ? (askAccount ? 'Send code' : 'Save & send code') : 'Confirm payment'}
            </Button>}
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default PaymentOtpModal;
