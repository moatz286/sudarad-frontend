import api from './axios';

const BASE = '/accountant';

export const accountantApi = {
  // Dashboard
  getDashboard: (params?: { from?: string; to?: string; centerId?: string }) =>
    api.get(`${BASE}/dashboard`, { params }).then(r => r.data?.data ?? r.data),

  // Receipts
  listReceipts: (params?: { status?: string; centerId?: string; from?: string; to?: string }) =>
    api.get(`${BASE}/receipts`, { params }).then(r => r.data?.data ?? r.data),
  getReceipt: (id: string) =>
    api.get(`${BASE}/receipts/${id}`).then(r => r.data?.data ?? r.data),
  uploadReceipt: (data: { amount: number; imageUrl: string; centerId?: string; studyId?: string; description?: string }) =>
    api.post(`${BASE}/receipts`, data).then(r => r.data?.data ?? r.data),
  approveReceipt: (id: string) =>
    api.patch(`${BASE}/receipts/${id}/approve`).then(r => r.data?.data ?? r.data),
  rejectReceipt: (id: string, reason: string) =>
    api.patch(`${BASE}/receipts/${id}/reject`, { reason }).then(r => r.data?.data ?? r.data),

  // Payouts
  listPayouts: (params?: { status?: string; radiologistId?: string; from?: string; to?: string }) =>
    api.get(`${BASE}/payouts`, { params }).then(r => r.data?.data ?? r.data),
  createPayout: (data: { radiologistId: string; amount: number; studyId?: string; notes?: string; referenceId?: string }) =>
    api.post(`${BASE}/payouts`, data).then(r => r.data?.data ?? r.data),
  markPayoutComplete: (id: string, notes?: string) =>
    api.patch(`${BASE}/payouts/${id}/complete`, { notes }).then(r => r.data?.data ?? r.data),
  cancelPayout: (id: string) =>
    api.patch(`${BASE}/payouts/${id}/cancel`).then(r => r.data?.data ?? r.data),

  // Centers
  listCenters: () =>
    api.get(`${BASE}/centers`).then(r => r.data?.data ?? r.data),
  toggleSuspend: (centerId: string) =>
    api.patch(`${BASE}/centers/${centerId}/suspend`).then(r => r.data?.data ?? r.data),
  updatePricing: (pricingId: string, price: number, reason?: string) =>
    api.patch(`${BASE}/pricing/${pricingId}`, { price, reason }).then(r => r.data?.data ?? r.data),

  // Radiologists
  listRadiologists: () =>
    api.get(`${BASE}/radiologists`).then(r => r.data?.data ?? r.data),
  getEarnings: (radiologistId: string) =>
    api.get(`${BASE}/radiologists/${radiologistId}/earnings`).then(r => r.data?.data ?? r.data),

  // Audit log
  getAuditLog: (params?: { entityType?: string; from?: string; to?: string }) =>
    api.get(`${BASE}/audit-log`, { params }).then(r => r.data?.data ?? r.data),

  // Messaging
  sendMessage: (targetUserId: string, title: string, message: string) =>
    api.post(`${BASE}/message`, { targetUserId, title, message }).then(r => r.data?.data ?? r.data),
};
