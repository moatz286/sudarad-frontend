import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import i18n from '../../i18n';
import CenterBilling from './CenterBilling';
import { billingApi } from '../../api/billing';
import type { BillingAccount } from '../../api/billing';

vi.mock('../../api/billing', async (orig) => ({
  ...(await orig<typeof import('../../api/billing')>()),
  billingApi: { getMyAccount: vi.fn(), getMyLedger: vi.fn(), requestPlan: vi.fn() },
}));
vi.mock('react-toastify', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const base: BillingAccount = {
  centerId: 'c1',
  centerName: 'Center',
  onPlan: true,
  billingPeriodDays: 7,
  requestedBillingPeriodDays: 7,
  billingPlanStatus: 'APPROVED',
  billingPlanRequestedAt: null,
  billingPlanReviewedAt: null,
  billingPlanRejectionReason: null,
  balance: 0,
  amountDue: 0,
  nextPaymentDueAt: '2026-09-30T05:00:00Z',
  paymentOverdueSince: null,
  uploadsBlockedFrom: null,
  uploadsBlocked: false,
  graceDays: 3,
};
const emptyPage = { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } };

describe('CenterBilling', () => {
  beforeAll(async () => { await i18n.changeLanguage('en'); });
  beforeEach(() => {
    vi.mocked(billingApi.getMyLedger).mockResolvedValue(emptyPage);
  });

  it('lets a center without a plan choose a 3/7/10-day period and submit it for approval', async () => {
    vi.mocked(billingApi.getMyAccount).mockResolvedValue({ ...base, onPlan: false, billingPeriodDays: null, billingPlanStatus: null });
    vi.mocked(billingApi.requestPlan).mockResolvedValue({ ...base, onPlan: false, billingPeriodDays: null, billingPlanStatus: 'PENDING_APPROVAL', requestedBillingPeriodDays: 10 });
    render(<CenterBilling />);

    await waitFor(() => expect(screen.getByText('Choose a payment period')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('radio', { name: 'Every 10 days' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit for approval' }));

    await waitFor(() => expect(billingApi.requestPlan).toHaveBeenCalledWith(10));
    expect(await screen.findByText(/waiting for approval/)).toBeInTheDocument();
  });

  it('warns about the grace deadline while an amount is due', async () => {
    vi.mocked(billingApi.getMyAccount).mockResolvedValue({
      ...base,
      balance: -2300,
      amountDue: 2300,
      paymentOverdueSince: '2026-09-20T05:00:00Z',
      uploadsBlockedFrom: '2026-09-23T05:00:00Z',
    });
    render(<CenterBilling />);
    expect(await screen.findByRole('status')).toHaveTextContent(/Uploads pause on/);
  });

  it('shows the paused-uploads alert once the grace period has passed', async () => {
    vi.mocked(billingApi.getMyAccount).mockResolvedValue({
      ...base,
      balance: -2300,
      amountDue: 2300,
      paymentOverdueSince: '2026-09-10T05:00:00Z',
      uploadsBlockedFrom: '2026-09-13T05:00:00Z',
      uploadsBlocked: true,
    });
    render(<CenterBilling />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Uploads are paused/);
  });
});
