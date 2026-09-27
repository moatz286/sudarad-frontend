/**
 * Client for prepaid center billing (backend `src/modules/billing`): a center
 * picks a 3/7/10-day payment period at onboarding, a system admin approves
 * it, and from then on each uploaded case is charged to the center balance.
 * Also the system-admin radiologist rates ("promotions") screen.
 */
import api from './axios';

export type BillingPlanStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
export type BillingPeriodDays = 3 | 7 | 10;
export const BILLING_PERIOD_OPTIONS: BillingPeriodDays[] = [3, 7, 10];

export interface BillingAccount {
  centerId: string;
  centerName: string;
  /** True once a payment period is approved — cases are then charged to the balance. */
  onPlan: boolean;
  billingPeriodDays: number | null;
  requestedBillingPeriodDays: number | null;
  billingPlanStatus: BillingPlanStatus | null;
  billingPlanRequestedAt: string | null;
  billingPlanReviewedAt: string | null;
  billingPlanRejectionReason: string | null;
  /** Negative = the center owes the platform. */
  balance: number;
  amountDue: number;
  nextPaymentDueAt: string | null;
  /** The payment day a negative balance has been due since. */
  paymentOverdueSince: string | null;
  uploadsBlockedFrom: string | null;
  uploadsBlocked: boolean;
  graceDays: number;
}

export type LedgerType = 'TOPUP' | 'ADJUSTMENT' | 'STUDY_CHARGE' | 'STUDY_REFUND' | 'SECOND_OPINION_CHARGE';

export interface LedgerEntry {
  id: string;
  type: LedgerType;
  /** Signed: positive = credit, negative = charge. */
  amount: number;
  balanceAfter: number;
  studyId: string | null;
  secondOpinionId: string | null;
  paymentId: string | null;
  settledAt: string | null;
  note: string | null;
  createdAt: string;
}

export interface PageMeta { total: number; page: number; limit: number; totalPages: number }

export interface RadiologistRates {
  radiologistId: string;
  name: string;
  email: string;
  tier: string;
  isVerified: boolean;
  specialization: string[];
  credentialBoard: string | null;
  studySharePercent: number;
  studyShareIsCustom: boolean;
  secondOpinionSharePercent: number;
  isSubspecialist: boolean;
  subspecialtyCertificate: string | null;
}

export interface RatesPolicy {
  study: { defaultPercent: number; minPercent: number; maxPercent: number; centerCommissionPercent: number };
  secondOpinion: {
    generalMinPercent: number;
    generalMaxPercent: number;
    subspecialistPercent: number;
    platformPercent: number;
    subspecialtyModalities: string[];
  };
}

export interface RateChange {
  id: string;
  changedById: string;
  reason: string | null;
  previous: Partial<RadiologistRates>;
  next: Partial<RadiologistRates>;
  createdAt: string;
}

export interface UpdateRatesPayload {
  studySharePercent?: number;
  secondOpinionSharePercent?: number;
  isSubspecialist?: boolean;
  subspecialtyCertificate?: string;
  reason?: string;
}

const unwrap = <T,>(r: { data: unknown }): T => {
  const d = r.data as { data?: unknown };
  return (d && typeof d === 'object' && 'data' in d && !('meta' in d) ? d.data : r.data) as T;
};

export const billingApi = {
  // Center admin
  getMyAccount: (): Promise<BillingAccount> => api.get('/billing/center/me').then(unwrap<BillingAccount>),
  getMyLedger: (page = 1): Promise<{ data: LedgerEntry[]; meta: PageMeta }> =>
    api.get('/billing/center/me/ledger', { params: { page } }).then(unwrap<{ data: LedgerEntry[]; meta: PageMeta }>),
  /** Choose a payment period; takes effect once a system admin approves it. */
  requestPlan: (periodDays: BillingPeriodDays): Promise<BillingAccount> =>
    api.post('/billing/center/me/plan', { periodDays }).then(unwrap<BillingAccount>),

  // System admin / accountant
  listAccounts: (planStatus?: BillingPlanStatus): Promise<BillingAccount[]> =>
    api.get('/billing/centers', { params: { planStatus } }).then(unwrap<BillingAccount[]>),
  getLedger: (centerId: string, page = 1): Promise<{ data: LedgerEntry[]; meta: PageMeta }> =>
    api.get(`/billing/centers/${centerId}/ledger`, { params: { page } }).then(unwrap<{ data: LedgerEntry[]; meta: PageMeta }>),
  approvePlan: (centerId: string): Promise<BillingAccount> =>
    api.post(`/billing/centers/${centerId}/plan/approve`).then(unwrap<BillingAccount>),
  rejectPlan: (centerId: string, reason: string): Promise<BillingAccount> =>
    api.post(`/billing/centers/${centerId}/plan/reject`, { reason }).then(unwrap<BillingAccount>),
  /** Positive credits the center (e.g. bank transfer received), negative charges it. */
  adjustBalance: (centerId: string, amount: number, note: string): Promise<LedgerEntry> =>
    api.post(`/billing/centers/${centerId}/adjustments`, { amount, note }).then(unwrap<LedgerEntry>),

  // System admin: radiologist rates
  listRates: (): Promise<{ policy: RatesPolicy; rates: RadiologistRates[] }> =>
    api.get('/billing/radiologist-rates').then(unwrap<{ policy: RatesPolicy; rates: RadiologistRates[] }>),
  updateRates: (radiologistId: string, payload: UpdateRatesPayload): Promise<RadiologistRates> =>
    api.patch(`/billing/radiologist-rates/${radiologistId}`, payload).then(unwrap<RadiologistRates>),
  rateHistory: (radiologistId: string): Promise<RateChange[]> =>
    api.get(`/billing/radiologist-rates/${radiologistId}/history`).then(unwrap<RateChange[]>),
};
