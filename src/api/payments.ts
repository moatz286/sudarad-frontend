/**
 * Client for the OTP-confirmed mobile-money payment flow used to pay for a
 * study, a second-opinion request, or a teaching-library subscription. Each
 * `initiate*` call starts a payment against a specific purpose and returns a
 * `Payment` in `PENDING_OTP` status; the caller then collects the OTP the
 * provider sends to the account and calls `confirmPayment`.
 */
import api from './axios';

export type PaymentPurpose = 'STUDY_PAYMENT' | 'SECOND_OPINION_FEE' | 'LIBRARY_SUBSCRIPTION' | 'CENTER_TOPUP';
export type PaymentStatus = 'PENDING_OTP' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface Payment {
  id: string;
  purpose: PaymentPurpose;
  amount: number;
  currency: string;
  status: PaymentStatus;
  maskedAccountId: string | null;
  referenceId: string | null;
  transactionId: string | null;
  lastResponseMessage: string | null;
  studyId: string | null;
  secondOpinionId: string | null;
  plan: 'MONTHLY' | 'YEARLY' | null;
  confirmAttempts: number;
  attemptsRemaining: number;
  paidAt: string | null;
  createdAt: string;
}

/** Unwraps the backend's `{ data: T }` envelope when present, otherwise returns the payload as-is. */
const extract = <T,>(payload: unknown): T =>
  (payload && typeof payload === 'object' && 'data' in payload ? (payload as { data: T }).data : payload) as T;

/** Saves the center's Bravo wallet number on its profile; every center payment then uses it. */
export const saveCenterWallet = (walletAccountId: string) => api.patch('/centers/my', { walletAccountId }).then(() => undefined);

/** Saves the radiologist's Bravo wallet on their profile; subscriptions are paid from it (and payouts credited to it). */
export const saveRadiologistWallet = (bravoWalletId: string) => api.patch('/radiologists/my-profile', { bravoWalletId }).then(() => undefined);

/** Starts proof of wallet ownership: Bravo sends a code to the wallet saved on the profile for a 1 SDG charge that is refunded as soon as the code is confirmed. */
export const initiateWalletVerification = () =>
  api.post<{ data: Payment }>('/payments/wallet/verify/initiate').then((r) => extract<Payment>(r.data));

export const paymentsApi = {
  /** Starts a payment to unlock a study's report. The center's saved wallet is debited — no wallet number is sent. */
  initiateStudyPayment: (studyId: string) =>
    api.post<{ data: Payment }>('/payments/study/initiate', { studyId }).then((r) => extract<Payment>(r.data)),

  /** Starts a payment to cover a requested second opinion's fee. */
  initiateSecondOpinionPayment: (secondOpinionId: string) =>
    api
      .post<{ data: Payment }>('/payments/second-opinion/initiate', { secondOpinionId })
      .then((r) => extract<Payment>(r.data)),

  /** Tops up the center's billing balance (centers with an approved payment period only). */
  initiateCenterTopup: (amount: number) =>
    api
      .post<{ data: Payment }>('/payments/center-topup/initiate', { amount })
      .then((r) => extract<Payment>(r.data)),

  /** Starts a payment for a teaching-library subscription plan. This is the only way to grant a subscription — there is no free-subscribe path. */
  initiateLibrarySubscriptionPayment: (plan: 'MONTHLY' | 'YEARLY') =>
    api
      .post<{ data: Payment }>('/payments/library-subscription/initiate', { plan })
      .then((r) => extract<Payment>(r.data)),

  /** Completes a payment by submitting the OTP the provider sent to the payer's account. Attempts are rate-limited server-side (see `attemptsRemaining` on the returned `Payment`). */
  confirmPayment: (paymentId: string, otp: string) =>
    api.post<{ data: Payment }>(`/payments/${paymentId}/confirm`, { otp }).then((r) => extract<Payment>(r.data)),

  /** Polls the payment provider for the latest status of a `PROCESSING` payment (used when confirmation is asynchronous). */
  checkPaymentStatus: (paymentId: string) =>
    api.post<{ data: Payment }>(`/payments/${paymentId}/check-status`).then((r) => extract<Payment>(r.data)),

  getPayment: (paymentId: string) => api.get<{ data: Payment }>(`/payments/${paymentId}`).then((r) => extract<Payment>(r.data)),

  /** Lists the current user's payment history, paginated and optionally filtered by purpose/status. */
  listMyPayments: (params?: { page?: number; limit?: number; purpose?: PaymentPurpose; status?: PaymentStatus }) =>
    api
      .get<{ data: Payment[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/payments/mine', {
        params,
      })
      .then((r) => r.data),
};
