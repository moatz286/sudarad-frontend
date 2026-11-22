import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../../i18n';
import NotificationsPage from './NotificationsPage';

const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock('../../api/axios', () => ({ default: api }));

const consultationNotification = {
  id: 'n1',
  userId: 'u1',
  type: 'CONSULTATION_REQUEST',
  title: 'Consultation Request',
  message: 'Dr. Sara requests your consultation',
  data: { consultationId: 'c-1', studyId: 's-1' },
  isRead: false,
  createdAt: '2026-11-17T10:00:00.000Z',
};
const plainNotification = {
  id: 'n2',
  userId: 'u1',
  type: 'PAYMENT',
  title: 'Payment received',
  message: 'A payout was sent',
  data: {},
  isRead: true,
  createdAt: '2026-11-16T10:00:00.000Z',
};

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/notifications']}>
      <Routes>
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/radiologist/consultations/:id" element={<div>consultation-page</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe('NotificationsPage — consultation click-through', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });

  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((url: string) => {
      if (url === '/notifications/unread-count') return Promise.resolve({ data: { data: 1 } });
      return Promise.resolve({
        data: { data: [consultationNotification, plainNotification], meta: { total: 2, totalPages: 1 } },
      });
    });
    api.patch.mockResolvedValue({ data: {} });
  });

  it('opens the consultation and marks the notification read when a consultation row is clicked', async () => {
    renderPage();
    await userEvent.click(await screen.findByText('Dr. Sara requests your consultation'));

    expect(await screen.findByText('consultation-page')).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith('/notifications/n1/read');
  });

  it('only offers the open action on notifications that have a destination', async () => {
    renderPage();
    await screen.findByText('Payment received');

    expect(screen.getAllByText(/Open consultation/)).toHaveLength(1);
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('keeps the row controls independent of the row click', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /mark as read/i }));

    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/notifications/n1/read'));
    expect(screen.queryByText('consultation-page')).not.toBeInTheDocument();
  });

  it('does nothing when a non-consultation row is clicked', async () => {
    renderPage();
    await userEvent.click(await screen.findByText('A payout was sent'));

    expect(screen.queryByText('consultation-page')).not.toBeInTheDocument();
    expect(api.patch).not.toHaveBeenCalled();
  });
});
