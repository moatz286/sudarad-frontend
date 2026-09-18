import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../../i18n';
import Register from './Register';
import { useAuth } from '../../hooks/useAuth';

vi.mock('../../hooks/useAuth');

function renderRegister() {
  return render(
    <MemoryRouter>
      <Register />
    </MemoryRouter>,
  );
}

/** RADIOLOGIST is the form's default selected role, so step 0 -> 1 needs no role-card click. The step transition is framer-motion animated (AnimatePresence mode="wait"), so the next step's fields don't appear synchronously. */
async function goToPersonalInfoStep() {
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(document.querySelector('input[name="licenseNumber"]')).toBeInTheDocument());
}

function fillNameFields() {
  fireEvent.change(document.querySelector('input[name="firstName"]')!, { target: { value: 'Ada' } });
  fireEvent.change(document.querySelector('input[name="lastName"]')!, { target: { value: 'Lovelace' } });
}

function fillRequiredRadiologistFields() {
  fillNameFields();
  const licenseInput = document.querySelector('input[name="licenseNumber"]') as HTMLInputElement;
  fireEvent.change(licenseInput, { target: { value: 'RAD-2024-00123' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Contract Type' }), { target: { value: 'FLEXIBLE' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Credential Board' }), { target: { value: 'SMSB' } });
}

describe('Register — radiologist contractType/credentialBoard', () => {
  const registerMock = vi.fn();

  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });

  beforeEach(() => {
    registerMock.mockReset().mockResolvedValue(undefined);
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      loading: false,
      isInitializing: false,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      register: registerMock,
      logout: vi.fn(),
    });
  });

  // Regression test: the backend requires both fields for RADIOLOGIST
  // registration (400 if missing — auth.service.ts's register()), but this
  // form never collected or submitted them at all, so every radiologist
  // sign-up through the web app failed. Caught by tightening RegisterData's
  // types against the backend's generated OpenAPI schema (see api/auth.ts).
  it('blocks advancing past step 1 without a contract type or credential board', async () => {
    renderRegister();
    await goToPersonalInfoStep();
    fillNameFields();

    const licenseInput = document.querySelector('input[name="licenseNumber"]') as HTMLInputElement;
    fireEvent.change(licenseInput, { target: { value: 'RAD-2024-00123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(screen.getByText('Please select a contract type.')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox', { name: 'Contract Type' }), { target: { value: 'FLEXIBLE' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(screen.getByText('Please select your certifying board.')).toBeInTheDocument();
  });

  it('advances once both fields are set, and submits them to the backend', async () => {
    renderRegister();
    await goToPersonalInfoStep();
    fillRequiredRadiologistFields();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    // Now on the credentials step.
    await waitFor(() => expect(screen.getByPlaceholderText('you@example.com')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'doc@example.com' } });
    fireEvent.change(screen.getByPlaceholderText('Create a strong password'), { target: { value: 'password123' } });
    fireEvent.change(screen.getByPlaceholderText('Re-enter your password'), { target: { value: 'password123' } });

    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    await waitFor(() => expect(registerMock).toHaveBeenCalledTimes(1));
    expect(registerMock).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'RADIOLOGIST',
        contractType: 'FLEXIBLE',
        credentialBoard: 'SMSB',
      }),
    );
  });
});
