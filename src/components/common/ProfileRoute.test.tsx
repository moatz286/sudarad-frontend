import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProfileRoute from './ProfileRoute';
import { useAuth } from '../../hooks/useAuth';
import type { User } from '../../types';

vi.mock('../../hooks/useAuth');
vi.mock('../radiologists/RadiologistProfile', () => ({ default: () => <div>radiologist-profile</div> }));
vi.mock('../centers/CenterAdminProfile', () => ({ default: () => <div>center-admin-profile</div> }));
vi.mock('../admin/SystemAdminProfile', () => ({ default: () => <div>system-admin-profile</div> }));

const baseUser: User = {
  id: 'u1',
  email: 'a@b.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  role: 'REGISTRAR',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};

function mockUser(overrides: Partial<User>) {
  vi.mocked(useAuth).mockReturnValue({
    user: { ...baseUser, ...overrides },
    loading: false,
    isInitializing: false,
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  });
}

function renderRoute() {
  return render(
    <MemoryRouter>
      <ProfileRoute />
    </MemoryRouter>,
  );
}

describe('ProfileRoute', () => {
  it('renders RadiologistProfile for a RADIOLOGIST', () => {
    mockUser({ role: 'RADIOLOGIST' });
    renderRoute();
    expect(screen.getByText('radiologist-profile')).toBeInTheDocument();
  });

  it('renders CenterAdminProfile for a MEDICAL_CENTER_ADMIN', () => {
    mockUser({ role: 'MEDICAL_CENTER_ADMIN' });
    renderRoute();
    expect(screen.getByText('center-admin-profile')).toBeInTheDocument();
  });

  it('renders SystemAdminProfile for a SYSTEM_ADMIN', () => {
    mockUser({ role: 'SYSTEM_ADMIN' });
    renderRoute();
    expect(screen.getByText('system-admin-profile')).toBeInTheDocument();
  });

  // Previously these three fell through to a `/login` redirect, ejecting an
  // already-authenticated user from their own session for visiting /profile.
  it.each(['REGISTRAR', 'ACCOUNTANT', 'SUPPORT_AGENT'] as const)(
    'renders the generic read-only profile for %s instead of redirecting to /login',
    (role) => {
      mockUser({ role });
      renderRoute();
      expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
      expect(screen.queryByText('radiologist-profile')).not.toBeInTheDocument();
    },
  );
});
