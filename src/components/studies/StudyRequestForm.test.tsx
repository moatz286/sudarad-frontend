import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import StudyRequestForm from './StudyRequestForm';

const { recognizeText, romanizeText } = vi.hoisted(() => ({ recognizeText: vi.fn(), romanizeText: vi.fn() }));
vi.mock('../../api/ocr', () => ({ recognizeText, romanizeText }));
vi.mock('../../api/study-requests', () => ({
  createStudyRequest: vi.fn(),
  scanReceipt: vi.fn(),
}));
vi.mock('./FollowUpPicker', () => ({ default: () => null }));

const PASSPORT_TEXT = [
  'THE REPUBLIC OF THE SUDAN',
  'PASSPORT',
  'MUTAZ IYSAA ABDELRHMAN GABSHA',
  'Date of Birth 17/06/1995',
  'P<SDNGABSHA<<MUTAZ<<<<<<<<<<<<<<<<<<<<<<<<<<',
  'P090123158SDN9506170M3202160<<<<<<<<<<<<<<<8',
].join('\n');

const ARABIC_ID_TEXT = ['الاسم معتز عيسى عبدالرحمن', 'الرقم الوطني 11963239656', 'الجنس ذكر'].join('\n');

const renderForm = () =>
  render(
    <MemoryRouter>
      <StudyRequestForm />
    </MemoryRouter>,
  );

/** The ID-document file input is the first file input in the form. */
const uploadIdPhoto = async (container: HTMLElement, file = new File(['x'], 'id.jpg', { type: 'image/jpeg' })) => {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });
};

describe('StudyRequestForm ID document auto-fill', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });

  beforeEach(() => {
    recognizeText.mockReset();
    romanizeText.mockReset();
  });

  it('fills name, ID, gender and ID type from a passport photo and flags them for review', async () => {
    recognizeText.mockResolvedValue(PASSPORT_TEXT);
    const { container } = renderForm();
    await uploadIdPhoto(container);

    await waitFor(() => expect(screen.getByLabelText(/Patient Name/i)).toHaveValue('MUTAZ IYSAA ABDELRHMAN GABSHA'));
    expect(screen.getByLabelText('Gender')).toHaveValue('Male');
    expect(screen.getByLabelText(/ID Type/i)).toHaveValue('PASSPORT');
    expect(screen.getAllByText(/please verify/i).length).toBeGreaterThan(0);
    expect(romanizeText).not.toHaveBeenCalled();
  });

  it('romanizes an Arabic name and normalizes the national number', async () => {
    recognizeText.mockResolvedValue(ARABIC_ID_TEXT);
    romanizeText.mockResolvedValue('Mutaz Eisaa Abdelrahman');
    const { container } = renderForm();
    await uploadIdPhoto(container);

    await waitFor(() => expect(screen.getByLabelText(/Patient Name/i)).toHaveValue('Mutaz Eisaa Abdelrahman'));
    expect(romanizeText).toHaveBeenCalledWith('معتز عيسى عبدالرحمن');
    expect(screen.getByLabelText(/^Patient ID/i)).toHaveValue('11963239656');
  });

  it('never overwrites a value the user already typed', async () => {
    recognizeText.mockResolvedValue(PASSPORT_TEXT);
    const { container } = renderForm();
    fireEvent.change(screen.getByLabelText(/Patient Name/i), { target: { value: 'Typed Name' } });
    await uploadIdPhoto(container);

    await waitFor(() => expect(screen.getByLabelText('Gender')).toHaveValue('Male'));
    expect(screen.getByLabelText(/Patient Name/i)).toHaveValue('Typed Name');
  });

  it('leaves the form usable and shows a message when OCR fails', async () => {
    recognizeText.mockRejectedValue(new Error('boom'));
    const { container } = renderForm();
    await uploadIdPhoto(container);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText(/Patient Name/i)).toHaveValue('');
  });

  it('skips OCR for a PDF and explains why', async () => {
    const { container } = renderForm();
    await uploadIdPhoto(container, new File(['x'], 'id.pdf', { type: 'application/pdf' }));

    expect(recognizeText).not.toHaveBeenCalled();
    expect(await screen.findByText(/works with a photo/i)).toBeInTheDocument();
  });
});
