import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import i18n from '../../i18n';
import AccountantDashboard from './AccountantDashboard';
import { accountantApi } from '../../api/accountant';
import { toast } from 'react-toastify';
import type { AccountantDashboardStats } from '../../api/accountant';

vi.mock('../../api/accountant', () => ({
  accountantApi: { getDashboard: vi.fn() },
}));
vi.mock('react-toastify', () => ({
  toast: { error: vi.fn() },
}));

const stats: AccountantDashboardStats = {
  totalRevenue: 10000,
  platformShare: 2300,
  doctorsShare: 6600,
  platformPercent: 23,
  doctorsPercent: 66,
  totalPaidOut: 5000,
  pendingPayouts: 1600,
  completedStudies: 42,
  receiptStats: { total: 10, pending: 2, approved: 7, rejected: 1 },
};

describe('AccountantDashboard', () => {
  beforeAll(async () => {
    // Formatting (formatNumber) branches on the active i18n language —
    // pin it so "SDG 10,000.00"-style assertions are deterministic
    // regardless of the test runner's locale/navigator detection.
    await i18n.changeLanguage('en');
  });

  beforeEach(() => {
    vi.mocked(accountantApi.getDashboard).mockReset();
    vi.mocked(toast.error).mockReset();
  });

  it('loads and renders the revenue/payout stat cards on mount', async () => {
    vi.mocked(accountantApi.getDashboard).mockResolvedValue(stats);

    render(<AccountantDashboard />);

    expect(accountantApi.getDashboard).toHaveBeenCalledWith({ from: undefined, to: undefined });

    await waitFor(() => expect(screen.getByText('SDG 10,000.00')).toBeInTheDocument());
    expect(screen.getByText('SDG 2,300.00')).toBeInTheDocument();
    expect(screen.getByText('SDG 6,600.00')).toBeInTheDocument();
    expect(screen.getByText('SDG 5,000.00')).toBeInTheDocument();
    expect(screen.getByText('SDG 1,600.00')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
  });

  it('shows library subscriptions and second-opinion fees as platform-only income', async () => {
    vi.mocked(accountantApi.getDashboard).mockResolvedValue({
      ...stats,
      librarySubscriptionRevenue: 15000,
      librarySubscriptionCount: 3,
      secondOpinionRevenue: 4000,
      secondOpinionCount: 2,
      totalPlatformIncome: 21300,
    });

    render(<AccountantDashboard />);

    await waitFor(() => expect(screen.getByText('SDG 15,000.00')).toBeInTheDocument());
    expect(screen.getByText('Library Subscriptions (3) · 100% platform')).toBeInTheDocument();
    expect(screen.getByText('SDG 4,000.00')).toBeInTheDocument();
    expect(screen.getByText('SDG 21,300.00')).toBeInTheDocument();
  });

  it('re-fetches with the chosen date range only when Apply is clicked', async () => {
    vi.mocked(accountantApi.getDashboard).mockResolvedValue(stats);

    render(<AccountantDashboard />);
    await waitFor(() => expect(screen.getByText('SDG 10,000.00')).toBeInTheDocument());
    vi.mocked(accountantApi.getDashboard).mockClear();

    fireEvent.change(screen.getByLabelText(/from/i), { target: { value: '2026-01-01' } });
    fireEvent.change(screen.getByLabelText(/to/i), { target: { value: '2026-01-31' } });

    // Not applied yet — changing the inputs alone must not refetch.
    expect(accountantApi.getDashboard).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /apply/i }));

    await waitFor(() =>
      expect(accountantApi.getDashboard).toHaveBeenCalledWith({ from: '2026-01-01', to: '2026-01-31' }),
    );
  });

  it('shows a toast and stops loading (no crash) when the stats fetch fails', async () => {
    vi.mocked(accountantApi.getDashboard).mockRejectedValue(new Error('network down'));

    render(<AccountantDashboard />);

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    // No stale skeleton left spinning after a failed load.
    expect(document.querySelector('.animate-pulse')).not.toBeInTheDocument();
  });
});
