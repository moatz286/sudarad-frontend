import api from './axios';

export type PaymentPurpose = 'STUDY_PAYMENT' | 'SECOND_OPINION_FEE' | 'LIBRARY_SUBSCRIPTION';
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

const extract = <T,>(payload: unknown): T =>
  (payload && typeof payload === 'object' && 'data' in payload ? (payload as { data: T }).data : payload) as T;

export const paymentsApi = {
  initiateStudyPayment: (studyId: string, accountId: string) =>
    api.post<{ data: Payment }>('/payments/study/initiate', { studyId, accountId }).then((r) => extract<Payment>(r.data)),

  initiateSecondOpinionPayment: (secondOpinionId: string, accountId: string) =>
    api
      .post<{ data: Payment }>('/payments/second-opinion/initiate', { secondOpinionId, accountId })
      .then((r) => extract<Payment>(r.data)),

  initiateLibrarySubscriptionPayment: (plan: 'MONTHLY' | 'YEARLY', accountId: string) =>
    api
      .post<{ data: Payment }>('/payments/library-subscription/initiate', { plan, accountId })
      .then((r) => extract<Payment>(r.data)),

  confirmPayment: (paymentId: string, otp: string) =>
    api.post<{ data: Payment }>(`/payments/${paymentId}/confirm`, { otp }).then((r) => extract<Payment>(r.data)),

  checkPaymentStatus: (paymentId: string) =>
    api.post<{ data: Payment }>(`/payments/${paymentId}/check-status`).then((r) => extract<Payment>(r.data)),

  getPayment: (paymentId: string) => api.get<{ data: Payment }>(`/payments/${paymentId}`).then((r) => extract<Payment>(r.data)),

  listMyPayments: (params?: { page?: number; limit?: number; purpose?: PaymentPurpose; status?: PaymentStatus }) =>
    api
      .get<{ data: Payment[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/payments/mine', {
        params,
      })
      .then((r) => r.data),
};
