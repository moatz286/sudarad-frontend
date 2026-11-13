import { render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import FollowUpPicker from './FollowUpPicker';

const { getFollowUpCandidates } = vi.hoisted(() => ({ getFollowUpCandidates: vi.fn() }));
vi.mock('../../api/studies', () => ({ getFollowUpCandidates }));

const candidate = {
  id: 's1',
  modality: 'CT',
  modalitySubtype: 'Chest',
  description: 'Cough',
  createdAt: '2026-11-01T10:00:00.000Z',
};

describe('FollowUpPicker', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });
  beforeEach(() => getFollowUpCandidates.mockReset());

  it('finishes loading and lists candidates with real (translated) labels', async () => {
    getFollowUpCandidates.mockResolvedValue([candidate]);
    render(<FollowUpPicker patientId="11963239656" value={null} onChange={() => undefined} />);

    expect(await screen.findByText(/CT \/ Chest/)).toBeInTheDocument();
    expect(screen.getByText('Follow-up of an earlier study?')).toBeInTheDocument();
    expect(screen.queryByText('request.followUpLabel')).not.toBeInTheDocument();
    expect(getFollowUpCandidates).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when the patient has no earlier studies', async () => {
    getFollowUpCandidates.mockResolvedValue([]);
    const { container } = render(<FollowUpPicker patientId="11963239656" value={null} onChange={() => undefined} />);
    await waitFor(() => expect(getFollowUpCandidates).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('does not search for fewer than 3 characters', () => {
    render(<FollowUpPicker patientId="12" value={null} onChange={() => undefined} />);
    expect(getFollowUpCandidates).not.toHaveBeenCalled();
  });
});
