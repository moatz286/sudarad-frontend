import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import i18n from '../../i18n';
import CenterRadiologists from './CenterRadiologists';
import api from '../../api/axios';
import { getMyCenter, terminateContract, createContract } from '../../api/centers';

vi.mock('../../api/axios', () => ({ default: { get: vi.fn() } }));
vi.mock('../../api/centers', () => ({
  getMyCenter: vi.fn(),
  createContract: vi.fn(),
  terminateContract: vi.fn(),
}));
vi.mock('../common/VerificationGuard', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const future = new Date(Date.now() + 200 * 86400000).toISOString();
const past = new Date(Date.now() - 86400000).toISOString();
const user = (first: string) => ({ firstName: first, lastName: 'Test', email: `${first}@x.io` });

const contracts = [
  { id: 'k1', radiologistId: 'r1', isActive: true, startDate: past, endDate: future, radiologist: { id: 'r1', user: user('Active') } },
  { id: 'k2', radiologistId: 'r2', isActive: false, startDate: past, endDate: future, radiologist: { id: 'r2', user: user('Ended') } },
];
const search = [
  { id: 'r1', workPreference: 'CONTRACTED', user: user('Active'), contractedCenter: { centerId: 'c1', isActive: true, endDate: future } },
  { id: 'r2', workPreference: 'CONTRACTED', user: user('Ended'), contractedCenter: { centerId: 'c1', isActive: false, endDate: future } },
  { id: 'r3', workPreference: 'CONTRACTED', user: user('Fresh'), contractedCenter: null },
  { id: 'r4', workPreference: 'PER_CASE', user: user('PerCase'), contractedCenter: null },
  { id: 'r5', workPreference: 'CONTRACTED', user: user('Pending'), contractedCenter: { centerId: 'other-center', isActive: false, status: 'PENDING', endDate: future } },
];

describe('CenterRadiologists', () => {
  beforeAll(async () => { await i18n.changeLanguage('en'); });
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getMyCenter).mockResolvedValue({ id: 'c1' } as never);
    vi.mocked(api.get).mockImplementation(async (url: string) =>
      ({ data: url.includes('/contracts') ? contracts : search }) as never);
  });

  it('loads once, resolving the center a single time', async () => {
    render(<CenterRadiologists />);
    await screen.findByText('Active Test');
    expect(getMyCenter).toHaveBeenCalledTimes(1);
    expect(vi.mocked(api.get).mock.calls.filter(([u]) => String(u).includes('/contracts'))).toHaveLength(1);
  });

  it('lists only running contracts, and offers everyone without one (not just per-case)', async () => {
    render(<CenterRadiologists />);
    await screen.findByText('Active Test');
    expect(screen.queryByText('Ended Test')).toBeNull();
    expect(vi.mocked(api.get)).toHaveBeenCalledWith('/radiologists/search', { params: { isVerified: true } });

    fireEvent.click(screen.getByText(/^available/));
    expect(await screen.findByText('Fresh Test')).toBeInTheDocument();
    expect(screen.getByText('PerCase Test')).toBeInTheDocument();
    expect(screen.getByText('Ended Test')).toBeInTheDocument(); // ended contract: can be invited again
    expect(screen.queryByText('Pending Test')).toBeNull();
    expect(screen.queryByText('Active Test')).toBeNull();
    expect(createContract).not.toHaveBeenCalled();
  });

  it('ends a contract after confirmation and reloads', async () => {
    vi.mocked(terminateContract).mockResolvedValue({} as never);
    render(<CenterRadiologists />);
    await screen.findByText('Active Test');

    fireEvent.click(screen.getByRole('button', { name: 'End contract' }));
    expect(terminateContract).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End contract' }));

    await waitFor(() => expect(terminateContract).toHaveBeenCalledWith('k1'));
    await waitFor(() =>
      expect(vi.mocked(api.get).mock.calls.filter(([u]) => String(u).includes('/contracts'))).toHaveLength(2));
  });
});
