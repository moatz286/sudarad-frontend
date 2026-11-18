import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../../i18n';
import ConsultationPage from './ConsultationPage';
import type { Consultation } from '../../api/collaboration';

const apiMocks = vi.hoisted(() => ({
  getConsultation: vi.fn(),
  respondToConsultation: vi.fn(),
  resolveConsultation: vi.fn(),
  rateConsultation: vi.fn(),
}));
vi.mock('../../api/collaboration', () => apiMocks);

const markRead = vi.hoisted(() => vi.fn().mockResolvedValue(0));
vi.mock('../../lib/notificationRoute', () => ({ markConsultationNotificationsRead: markRead }));

const collab = vi.hoisted(() => ({
  connected: true,
  messages: [] as Array<{ consultationId: string; message: { text: string; sentAt: string }; senderId: string; senderUserId?: string }>,
  consultationUpdate: null,
  error: null as string | null,
  sendMessage: vi.fn(),
}));
vi.mock('../../hooks/useCollaboration', () => ({ useCollaboration: () => collab }));

const auth = vi.hoisted(() => ({ userId: 'u-consultant', email: 'consultant@x.com' }));
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: auth.userId, email: auth.email, role: 'RADIOLOGIST' } }),
}));

vi.mock('../common/OHIFViewer', () => ({
  OHIFViewer: ({ studyId }: { studyId: string }) => <div>ohif-viewer:{studyId}</div>,
}));

const consultation = (over: Partial<Consultation> = {}): Consultation => ({
  id: 'c-1',
  studyId: 'study-1',
  message: 'Is this a meningioma?',
  isResolved: false,
  createdAt: '2026-11-17T10:00:00.000Z',
  requestingRadiologist: { id: 'rad-req', user: { id: 'u-requester', email: 'req@x.com', firstName: 'Sara', lastName: 'Osman' } },
  consultingRadiologist: { id: 'rad-con', user: { id: 'u-consultant', email: 'consultant@x.com', firstName: 'Omar', lastName: 'Hassan' } },
  study: { id: 'study-1', modality: 'MRI', center: { name: 'Nile Imaging' }, patientAge: 54, patientGender: 'F' },
  ...over,
});

const renderPage = (hash = '') =>
  render(
    <MemoryRouter initialEntries={[`/radiologist/consultations/c-1${hash}`]}>
      <Routes>
        <Route path="/radiologist/consultations/:id" element={<ConsultationPage />} />
        <Route path="/radiologist/dashboard" element={<div>dashboard</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe('ConsultationPage', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });

  beforeEach(() => {
    vi.clearAllMocks();
    auth.userId = 'u-consultant';
    auth.email = 'consultant@x.com';
    collab.messages = [];
    collab.connected = true;
    collab.error = null;
    apiMocks.respondToConsultation.mockResolvedValue({});
    apiMocks.resolveConsultation.mockResolvedValue({});
    apiMocks.rateConsultation.mockResolvedValue({});
    apiMocks.getConsultation.mockResolvedValue(consultation());
  });

  describe('as the consulting radiologist who never claimed the study', () => {
    it('shows the original request, the case and the accept action, and clears the unread notifications', async () => {
      renderPage();

      expect(await screen.findByText('Is this a meningioma?')).toBeInTheDocument();
      expect(screen.getByText('Request from Dr. Sara Osman', { exact: false })).toBeInTheDocument();
      expect(screen.getByText('MRI')).toBeInTheDocument();
      expect(screen.getByText('Nile Imaging')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /accept & start chat/i })).toBeInTheDocument();
      expect(markRead).toHaveBeenCalledWith('c-1');
    });

    it('opens the DICOM viewer for the consulted study on demand', async () => {
      renderPage();
      expect(screen.queryByText(/ohif-viewer/)).not.toBeInTheDocument();

      await userEvent.click(await screen.findByRole('button', { name: /view images/i }));

      expect(screen.getByText('ohif-viewer:study-1')).toBeInTheDocument();
    });

    it('opens the viewer straight away when linked with #case', async () => {
      renderPage('#case');
      expect(await screen.findByText('ohif-viewer:study-1')).toBeInTheDocument();
    });

    it('accepts by responding "Accepted" without resolving', async () => {
      renderPage();
      await userEvent.click(await screen.findByRole('button', { name: /accept & start chat/i }));

      expect(apiMocks.respondToConsultation).toHaveBeenCalledWith('c-1', { response: 'Accepted', isResolved: false });
    });

    it('chats once accepted, attributing history to the right side', async () => {
      apiMocks.getConsultation.mockResolvedValue(consultation({ response: 'Accepted' }));
      collab.messages = [
        { consultationId: 'c-1', message: { text: 'Looks like a dural tail', sentAt: '2026-11-17T10:05:00.000Z' }, senderId: 'rad-con', senderUserId: 'u-consultant' },
        { consultationId: 'c-1', message: { text: 'Thanks, any follow-up?', sentAt: '2026-11-17T10:06:00.000Z' }, senderId: 'rad-req', senderUserId: 'u-requester' },
      ];
      renderPage();

      expect(await screen.findByText('Looks like a dural tail')).toBeInTheDocument();
      expect(screen.getByText('Thanks, any follow-up?')).toBeInTheDocument();

      await userEvent.type(screen.getByLabelText('Type a message…'), 'Short-interval MRI');
      await userEvent.click(screen.getByRole('button', { name: 'Send' }));
      expect(collab.sendMessage).toHaveBeenCalledWith('Short-interval MRI');
    });

    it('sends a final answer and resolves in one call', async () => {
      apiMocks.getConsultation.mockResolvedValue(consultation({ response: 'Accepted' }));
      renderPage();

      await userEvent.type(await screen.findByLabelText('Send a final answer'), 'Likely meningioma, WHO I.');
      await userEvent.click(screen.getByRole('button', { name: /send answer & resolve/i }));

      expect(apiMocks.respondToConsultation).toHaveBeenCalledWith('c-1', {
        response: 'Likely meningioma, WHO I.',
        isResolved: true,
      });
    });

    it('loses image access once the consultation is resolved', async () => {
      apiMocks.getConsultation.mockResolvedValue(consultation({ response: 'Accepted', isResolved: true }));
      renderPage('#case');

      expect(await screen.findByText(/image access ended/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /view images/i })).not.toBeInTheDocument();
      expect(screen.queryByText(/ohif-viewer/)).not.toBeInTheDocument();
    });

    it('does not offer the requester-only resolve action', async () => {
      apiMocks.getConsultation.mockResolvedValue(consultation({ response: 'Accepted' }));
      renderPage();

      await screen.findByLabelText('Send a final answer');
      expect(screen.queryByRole('button', { name: /mark as resolved/i })).not.toBeInTheDocument();
    });
  });

  describe('as the requesting radiologist', () => {
    beforeEach(() => {
      auth.userId = 'u-requester';
      auth.email = 'req@x.com';
    });

    it('waits for the consultant and cannot accept', async () => {
      renderPage();

      expect(await screen.findByText(/awaiting response/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /accept & start chat/i })).not.toBeInTheDocument();
    });

    it('can resolve an active consultation', async () => {
      apiMocks.getConsultation.mockResolvedValue(consultation({ response: 'Accepted' }));
      renderPage();

      await userEvent.click(await screen.findByRole('button', { name: /mark as resolved/i }));
      expect(apiMocks.resolveConsultation).toHaveBeenCalledWith('c-1');
    });

    it("shows the consultant's final answer and lets the requester rate it", async () => {
      apiMocks.getConsultation.mockResolvedValue(
        consultation({ response: 'Likely meningioma', isResolved: true, consultationRating: null }),
      );
      renderPage();

      expect(await screen.findByText('Likely meningioma')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: '4 stars' }));
      expect(apiMocks.rateConsultation).toHaveBeenCalledWith('c-1', 4);
    });
  });

  describe('when the API refuses', () => {
    it('explains a 403 without showing any case data', async () => {
      apiMocks.getConsultation.mockRejectedValue(
        Object.assign(new Error('Forbidden'), { isAxiosError: true, response: { status: 403 } }),
      );
      renderPage();

      expect(await screen.findByText(/don't have access to this consultation/i)).toBeInTheDocument();
      expect(screen.queryByText('MRI')).not.toBeInTheDocument();
    });

    it('explains a 404', async () => {
      apiMocks.getConsultation.mockRejectedValue(
        Object.assign(new Error('Not found'), { isAxiosError: true, response: { status: 404 } }),
      );
      renderPage();

      expect(await screen.findByText(/doesn't exist/i)).toBeInTheDocument();
    });

    it('offers a retry on other failures', async () => {
      apiMocks.getConsultation.mockRejectedValueOnce(new Error('boom'));
      renderPage();

      await userEvent.click(await screen.findByRole('button', { name: /try again/i }));
      await waitFor(() => expect(apiMocks.getConsultation).toHaveBeenCalledTimes(2));
      expect(await screen.findByText('Is this a meningioma?')).toBeInTheDocument();
    });
  });
});
