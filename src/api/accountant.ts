/**
 * Client for the accountant role: reviewing/approving payment receipts,
 * managing manual radiologist payouts, pricing overrides, center
 * suspension, and the finance audit log. Manual payout creation here
 * (`createPayout`) coexists with the automated 23/14/9 revenue-split payout
 * job — this is the accountant's manual/override path (e.g. corrections,
 * ad-hoc payouts) rather than the primary payout mechanism.
 */
import api from './axios';
import type { MedicalCenter, Radiologist } from '../types';

const BASE = '/accountant';

export interface Receipt {
  id: string;
  amount: number;
  imageUrl: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  center?: { name: string };
  uploadedBy?: { firstName: string; lastName: string };
  rejectionReason?: string;
}

export interface AccountantPayout {
  id: string;
  createdAt: string;
  amount: number;
  /** PROCESSING = a Bravo wallet transfer is in flight or its outcome is unknown; settle it with checkPayoutBravoStatus. */
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';
  referenceId?: string | null;
  paidAt?: string | null;
  payoutMethod?: 'MANUAL' | 'BRAVO' | null;
  walletAccountId?: string | null;
  gatewayTransactionId?: string | null;
  lastResponseMessage?: string | null;
  radiologist?: { bravoWalletId?: string | null; user?: { firstName: string; lastName: string } };
}

export interface AccountantDashboardStats {
  totalRevenue: number;
  platformShare: number;
  doctorsShare: number;
  platformPercent: number;
  doctorsPercent: number;
  totalPaidOut: number;
  pendingPayouts: number;
  completedStudies: number;
  /** 100% platform income (no radiologist share). Optional for older backends. */
  librarySubscriptionRevenue?: number;
  librarySubscriptionCount?: number;
  secondOpinionRevenue?: number;
  secondOpinionCount?: number;
  /** Platform's study share + library subscriptions + second-opinion fees. */
  totalPlatformIncome?: number;
  receiptStats: { total: number; pending: number; approved: number; rejected: number };
}

export interface EarningsSummary {
  [key: string]: unknown;
}

export interface AccountantAuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  performedBy?: { firstName: string; lastName: string };
  oldValue?: unknown;
  newValue?: unknown;
}

export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Unwraps a paginated `{ data, meta }` response, tolerating a plain array
 *  (e.g. a mocked/older response with no envelope) by synthesizing a
 *  single-page meta so callers never have to branch on the shape. */
const unwrapPage = <T,>(
  r: { data: { data?: unknown; meta?: PageMeta } | unknown[] }
): { data: T[]; meta: PageMeta } => {
  const body = r.data;
  const payload = Array.isArray(body) ? body : (body?.data ?? body);
  const data: T[] = Array.isArray(payload) ? (payload as T[]) : [];
  const meta: PageMeta = (!Array.isArray(body) ? body?.meta : undefined) ?? { total: data.length, page: 1, limit: data.length || 20, totalPages: 1 };
  return { data, meta };
};

export const accountantApi = {
  // Dashboard
  /** Revenue/payout/receipt summary for the accountant dashboard, optionally scoped to a date range and/or center. */
  getDashboard: (params?: { from?: string; to?: string; centerId?: string }): Promise<AccountantDashboardStats> =>
    api.get(`${BASE}/dashboard`, { params }).then(r => r.data?.data ?? r.data),

  // Receipts
  listReceipts: (params?: { status?: string; centerId?: string; from?: string; to?: string; page?: number; limit?: number }): Promise<{ data: Receipt[]; meta: PageMeta }> =>
    api.get(`${BASE}/receipts`, { params }).then(unwrapPage<Receipt>),
  getReceipt: (id: string): Promise<Receipt> =>
    api.get(`${BASE}/receipts/${id}`).then(r => r.data?.data ?? r.data),
  /** Records a payment receipt (e.g. a bank transfer proof) for accountant review; `imageUrl` points to an already-uploaded image. */
  uploadReceipt: (data: { amount: number; imageUrl: string; centerId?: string; studyId?: string; description?: string }): Promise<Receipt> =>
    api.post(`${BASE}/receipts`, data).then(r => r.data?.data ?? r.data),
  approveReceipt: (id: string): Promise<Receipt> =>
    api.patch(`${BASE}/receipts/${id}/approve`).then(r => r.data?.data ?? r.data),
  rejectReceipt: (id: string, reason: string): Promise<Receipt> =>
    api.patch(`${BASE}/receipts/${id}/reject`, { reason }).then(r => r.data?.data ?? r.data),

  // Payouts
  listPayouts: (params?: { status?: string; radiologistId?: string; from?: string; to?: string; page?: number; limit?: number }): Promise<{ data: AccountantPayout[]; meta: PageMeta }> =>
    api.get(`${BASE}/payouts`, { params }).then(unwrapPage<AccountantPayout>),
  /** Manually creates a payout to a radiologist (ad hoc, outside the automated revenue-split job), optionally tied to a specific study. */
  createPayout: (data: { radiologistId: string; amount: number; studyId?: string; notes?: string; referenceId?: string }): Promise<AccountantPayout> =>
    api.post(`${BASE}/payouts`, data).then(r => r.data?.data ?? r.data),
  markPayoutComplete: (id: string, notes?: string): Promise<AccountantPayout> =>
    api.patch(`${BASE}/payouts/${id}/complete`, { notes }).then(r => r.data?.data ?? r.data),
  cancelPayout: (id: string): Promise<AccountantPayout> =>
    api.patch(`${BASE}/payouts/${id}/cancel`).then(r => r.data?.data ?? r.data),
  /** Sends a PENDING payout to the radiologist's Bravo wallet (creditWallet). A 504/409 means the outcome is unknown — reconcile with checkPayoutBravoStatus, never pay again. */
  payPayoutViaBravo: (id: string): Promise<AccountantPayout> =>
    api.post(`${BASE}/payouts/${id}/pay-bravo`).then(r => r.data?.data ?? r.data),
  /** Settles a PROCESSING Bravo payout from Bravo's checkStatus. */
  checkPayoutBravoStatus: (id: string): Promise<AccountantPayout> =>
    api.post(`${BASE}/payouts/${id}/bravo-status`).then(r => r.data?.data ?? r.data),

  // Centers
  listCenters: (): Promise<MedicalCenter[]> =>
    api.get(`${BASE}/centers`).then(r => r.data?.data ?? r.data),
  /** Toggles a center between active and suspended, blocking their ability to upload/use the platform while suspended. */
  toggleSuspend: (centerId: string): Promise<MedicalCenter> =>
    api.patch(`${BASE}/centers/${centerId}/suspend`).then(r => r.data?.data ?? r.data),
  /** Accountant override of a center's pricing row, bypassing the normal admin-approval flow (e.g. for billing corrections); `reason` is recorded to the audit log. */
  updatePricing: (pricingId: string, price: number, reason?: string) =>
    api.patch(`${BASE}/pricing/${pricingId}`, { price, reason }).then(r => r.data?.data ?? r.data),

  // Radiologists
  listRadiologists: (): Promise<Radiologist[]> =>
    api.get(`${BASE}/radiologists`).then(r => r.data?.data ?? r.data),
  getEarnings: (radiologistId: string): Promise<EarningsSummary> =>
    api.get(`${BASE}/radiologists/${radiologistId}/earnings`).then(r => r.data?.data ?? r.data),

  // Audit log
  /** Financial audit trail (receipt approvals, payouts, pricing overrides, suspensions), filterable by entity type and date range. */
  getAuditLog: (params?: { entityType?: string; from?: string; to?: string; page?: number; limit?: number }): Promise<{ data: AccountantAuditEntry[]; meta: PageMeta }> =>
    api.get(`${BASE}/audit-log`, { params }).then(unwrapPage<AccountantAuditEntry>),

  // Messaging
  /** Sends a direct in-app message/notification from the accountant to a specific user (e.g. a center admin about a rejected receipt). */
  sendMessage: (targetUserId: string, title: string, message: string) =>
    api.post(`${BASE}/message`, { targetUserId, title, message }).then(r => r.data?.data ?? r.data),
};
