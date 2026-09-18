import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen } from '@testing-library/react';
import i18n from '../../i18n';
import GenericProfile from './GenericProfile';
import { useAuth } from '../../hooks/useAuth';
import type { User } from '../../types';

vi.mock('../../hooks/useAuth');

const baseUser: User = {
  id: 'u1',
  email: 'a@b.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  role: 'REGISTRAR',
  isActive: true,
  createdAt: '2026-01-15T00:00:00.000Z',
};

function mockUser(user: User | null) {
  vi.mocked(useAuth).mockReturnValue({
    user,
    loading: false,
    isInitializing: false,
    isAuthenticated: !!user,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  });
}

describe('GenericProfile', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });

  it('renders nothing when there is no user', () => {
    mockUser(null);
    const { container } = render(<GenericProfile />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the name, role label, email, and active status', () => {
    mockUser(baseUser);
    render(<GenericProfile />);

    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('Registrar')).toBeInTheDocument();
    expect(screen.getByText('a@b.com')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Jan 15, 2026')).toBeInTheDocument();
  });

  it('shows Inactive for a deactivated account', () => {
    mockUser({ ...baseUser, isActive: false });
    render(<GenericProfile />);
    expect(screen.getByText('Inactive')).toBeInTheDocument();
  });

  it('maps each of the three roles it exists for to a human label', () => {
    mockUser({ ...baseUser, role: 'ACCOUNTANT' });
    const { rerender } = render(<GenericProfile />);
    expect(screen.getByText('Accountant')).toBeInTheDocument();

    mockUser({ ...baseUser, role: 'SUPPORT_AGENT' });
    rerender(<GenericProfile />);
    expect(screen.getByText('Support Agent')).toBeInTheDocument();
  });

  it('only shows a Last login row when lastLogin is present', () => {
    mockUser(baseUser);
    const { rerender } = render(<GenericProfile />);
    expect(screen.queryByText('Last login')).not.toBeInTheDocument();

    mockUser({ ...baseUser, lastLogin: '2026-02-01T00:00:00.000Z' });
    rerender(<GenericProfile />);
    expect(screen.getByText('Last login')).toBeInTheDocument();
    expect(screen.getByText('Feb 1, 2026')).toBeInTheDocument();
  });
});
