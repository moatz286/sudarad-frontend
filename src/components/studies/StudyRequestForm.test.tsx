import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('StudyRequestForm camera button', () => {
  const stopTrack = vi.fn();

  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    // @ts-expect-error test cleanup
    delete navigator.mediaDevices;
  });

  const stubDesktopCamera = (getUserMedia: () => Promise<unknown>) => {
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  };

  it('opens a live webcam dialog on desktop instead of the file picker, and stops the stream on close', async () => {
    stubDesktopCamera(() => Promise.resolve({ getTracks: () => [{ stop: stopTrack }] }));
    renderForm();

    fireEvent.click(screen.getAllByRole('button', { name: /take photo with camera/i })[0]);
    expect(await screen.findByRole('dialog', { name: 'Take a photo' })).toBeInTheDocument();

    const dialogCancel = within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Cancel' });
    fireEvent.click(dialogCancel[dialogCancel.length - 1]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(stopTrack).toHaveBeenCalled();
  });

  it('explains a blocked camera permission', async () => {
    stubDesktopCamera(() => Promise.reject(new DOMException('denied', 'NotAllowedError')));
    renderForm();

    fireEvent.click(screen.getAllByRole('button', { name: /take photo with camera/i })[0]);
    expect(await screen.findByRole('alert')).toHaveTextContent(/camera access was blocked/i);
  });

  it('uses the native camera input on touch devices', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: vi.fn() }, configurable: true });
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const { container } = renderForm();
    const cameraInput = container.querySelector('input[capture]') as HTMLInputElement;
    const click = vi.spyOn(cameraInput, 'click');

    fireEvent.click(screen.getAllByRole('button', { name: /take photo with camera/i })[0]);
    expect(click).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
