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
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  referenceId?: string | null;
  paidAt?: string | null;
  radiologist?: { user?: { firstName: string; lastName: string } };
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

export const accountantApi = {
  // Dashboard
  getDashboard: (params?: { from?: string; to?: string; centerId?: string }): Promise<AccountantDashboardStats> =>
    api.get(`${BASE}/dashboard`, { params }).then(r => r.data?.data ?? r.data),

  // Receipts
  listReceipts: (params?: { status?: string; centerId?: string; from?: string; to?: string }): Promise<Receipt[]> =>
    api.get(`${BASE}/receipts`, { params }).then(r => r.data?.data ?? r.data),
  getReceipt: (id: string): Promise<Receipt> =>
    api.get(`${BASE}/receipts/${id}`).then(r => r.data?.data ?? r.data),
  uploadReceipt: (data: { amount: number; imageUrl: string; centerId?: string; studyId?: string; description?: string }): Promise<Receipt> =>
    api.post(`${BASE}/receipts`, data).then(r => r.data?.data ?? r.data),
  approveReceipt: (id: string): Promise<Receipt> =>
    api.patch(`${BASE}/receipts/${id}/approve`).then(r => r.data?.data ?? r.data),
  rejectReceipt: (id: string, reason: string): Promise<Receipt> =>
    api.patch(`${BASE}/receipts/${id}/reject`, { reason }).then(r => r.data?.data ?? r.data),

  // Payouts
  listPayouts: (params?: { status?: string; radiologistId?: string; from?: string; to?: string }): Promise<AccountantPayout[]> =>
    api.get(`${BASE}/payouts`, { params }).then(r => r.data?.data ?? r.data),
  createPayout: (data: { radiologistId: string; amount: number; studyId?: string; notes?: string; referenceId?: string }): Promise<AccountantPayout> =>
    api.post(`${BASE}/payouts`, data).then(r => r.data?.data ?? r.data),
  markPayoutComplete: (id: string, notes?: string): Promise<AccountantPayout> =>
    api.patch(`${BASE}/payouts/${id}/complete`, { notes }).then(r => r.data?.data ?? r.data),
  cancelPayout: (id: string): Promise<AccountantPayout> =>
    api.patch(`${BASE}/payouts/${id}/cancel`).then(r => r.data?.data ?? r.data),

  // Centers
  listCenters: (): Promise<MedicalCenter[]> =>
    api.get(`${BASE}/centers`).then(r => r.data?.data ?? r.data),
  toggleSuspend: (centerId: string): Promise<MedicalCenter> =>
    api.patch(`${BASE}/centers/${centerId}/suspend`).then(r => r.data?.data ?? r.data),
  updatePricing: (pricingId: string, price: number, reason?: string) =>
    api.patch(`${BASE}/pricing/${pricingId}`, { price, reason }).then(r => r.data?.data ?? r.data),

  // Radiologists
  listRadiologists: (): Promise<Radiologist[]> =>
    api.get(`${BASE}/radiologists`).then(r => r.data?.data ?? r.data),
  getEarnings: (radiologistId: string): Promise<EarningsSummary> =>
    api.get(`${BASE}/radiologists/${radiologistId}/earnings`).then(r => r.data?.data ?? r.data),

  // Audit log
  getAuditLog: (params?: { entityType?: string; from?: string; to?: string }): Promise<AccountantAuditEntry[]> =>
    api.get(`${BASE}/audit-log`, { params }).then(r => r.data?.data ?? r.data),

  // Messaging
  sendMessage: (targetUserId: string, title: string, message: string) =>
    api.post(`${BASE}/message`, { targetUserId, title, message }).then(r => r.data?.data ?? r.data),
};
