import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../../i18n';
import AvailableStudies from './AvailableStudies';

const getAvailableStudies = vi.hoisted(() => vi.fn());
vi.mock('../../api/slots', () => ({ getAvailableStudies }));
vi.mock('../../api/studies', () => ({ claimStudy: vi.fn() }));
vi.mock('../../hooks/useVerificationStatus', () => ({
  useVerificationStatus: () => ({
    status: { canClaimStudies: true, message: '' },
    loading: false,
  }),
}));

const study = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  patientName: 'AD',
  patientId: null,
  modality: 'CT',
  isUrgent: false,
  deadline: '2026-10-20T10:00:00.000Z',
  description: 'Head',
  ...over,
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <AvailableStudies />
    </MemoryRouter>,
  );

describe('AvailableStudies — radiologists see only their share', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });

  it("shows the radiologist's share and never the study's total price", async () => {
    getAvailableStudies.mockResolvedValue({
      totalAvailableSlots: 1,
      studies: [study({ myShare: 7000 })],
    });
    renderPage();
    expect(await screen.findByText(/Your share: SDG 7000/)).toBeInTheDocument();
    expect(screen.queryByText(/50000/)).not.toBeInTheDocument();
  });

  it('shows no amount at all while the backend has not sent a share', async () => {
    getAvailableStudies.mockResolvedValue({
      totalAvailableSlots: 1,
      studies: [study({ price: 50000 })],
    });
    renderPage();
    expect(await screen.findByText('AD')).toBeInTheDocument();
    expect(screen.queryByText(/SDG/)).not.toBeInTheDocument();
  });
});
