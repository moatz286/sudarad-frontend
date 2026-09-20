import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import { AuthProvider } from './AuthContext';
import { useAuth } from '../hooks/useAuth';
import * as authApi from '../api/auth';
import { getAccessToken } from '../api/axios';
import type { AuthResponse, RegisterData } from '../types';

vi.mock('../api/auth');

const mockUser = {
  id: 'user-1',
  email: 'a@b.com',
  firstName: 'A',
  lastName: 'B',
  role: 'RADIOLOGIST' as const,
  isActive: true,
  createdAt: '2026-01-01',
};

/** Exposes AuthContext's fields as text so tests can assert on them via the DOM without reaching into React internals. */
function Probe() {
  const { user, isAuthenticated, isInitializing, login, register, logout } = useAuth();
  return (
    <div>
      <span data-testid="initializing">{String(isInitializing)}</span>
      <span data-testid="authenticated">{String(isAuthenticated)}</span>
      <span data-testid="user-email">{user?.email ?? 'none'}</span>
      <button onClick={() => { login('a@b.com', 'password').catch(() => {}); }}>login</button>
      <button
        onClick={() => {
          const data: RegisterData = {
            email: 'a@b.com',
            password: 'x',
            firstName: 'A',
            lastName: 'B',
            role: 'RADIOLOGIST',
          };
          register(data).catch(() => {});
        }}
      >
        register
      </button>
      <button onClick={() => logout()}>logout</button>
    </div>
  );
}

function renderAuth() {
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
}

describe('AuthProvider', () => {
  beforeEach(() => {
    vi.mocked(authApi.refreshToken).mockReset();
    vi.mocked(authApi.getCurrentUser).mockReset();
    vi.mocked(authApi.login).mockReset();
    vi.mocked(authApi.register).mockReset();
    vi.mocked(authApi.logout).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('session restore on mount', () => {
    it('restores the session by exchanging the refresh cookie, then loading /auth/me', async () => {
      vi.mocked(authApi.refreshToken).mockResolvedValue({
        accessToken: 'fresh-token',
        refreshToken: 'unused',
      });
      vi.mocked(authApi.getCurrentUser).mockResolvedValue(mockUser);

      renderAuth();

      expect(screen.getByTestId('initializing').textContent).toBe('true');

      await waitFor(() => expect(screen.getByTestId('initializing').textContent).toBe('false'));

      expect(screen.getByTestId('authenticated').textContent).toBe('true');
      expect(screen.getByTestId('user-email').textContent).toBe('a@b.com');
      expect(getAccessToken()).toBe('fresh-token');
    });

    it('leaves the user logged out when there is no valid refresh cookie', async () => {
      vi.mocked(authApi.refreshToken).mockRejectedValue(new Error('401'));

      renderAuth();

      await waitFor(() => expect(screen.getByTestId('initializing').textContent).toBe('false'));

      expect(screen.getByTestId('authenticated').textContent).toBe('false');
      expect(authApi.getCurrentUser).not.toHaveBeenCalled();
      expect(getAccessToken()).toBeNull();
    });

    it('leaves the user logged out if /auth/me fails even though the refresh succeeded', async () => {
      vi.mocked(authApi.refreshToken).mockResolvedValue({
        accessToken: 'fresh-token',
        refreshToken: 'unused',
      });
      vi.mocked(authApi.getCurrentUser).mockRejectedValue(new Error('me failed'));

      renderAuth();

      await waitFor(() => expect(screen.getByTestId('initializing').textContent).toBe('false'));

      expect(screen.getByTestId('authenticated').textContent).toBe('false');
      expect(getAccessToken()).toBeNull();
    });
  });

  describe('login', () => {
    it('sets the user and the in-memory access token on success', async () => {
      vi.mocked(authApi.refreshToken).mockRejectedValue(new Error('no session'));
      vi.mocked(authApi.login).mockResolvedValue({
        accessToken: 'login-token',
        refreshToken: 'unused',
        expiresIn: '3600s',
        user: mockUser,
      } satisfies AuthResponse);

      renderAuth();
      await waitFor(() => expect(screen.getByTestId('initializing').textContent).toBe('false'));

      fireEvent.click(screen.getByText('login'));

      await waitFor(() => expect(screen.getByTestId('authenticated').textContent).toBe('true'));
      expect(getAccessToken()).toBe('login-token');
    });

    it('leaves the user logged out and does not swallow the error on failure', async () => {
      vi.mocked(authApi.refreshToken).mockRejectedValue(new Error('no session'));
      vi.mocked(authApi.login).mockRejectedValue(new Error('Invalid credentials'));

      renderAuth();
      await waitFor(() => expect(screen.getByTestId('initializing').textContent).toBe('false'));

      fireEvent.click(screen.getByText('login'));

      await waitFor(() => expect(screen.getByTestId('authenticated').textContent).toBe('false'));
      expect(getAccessToken()).toBeNull();
    });
  });

  describe('logout', () => {
    it('clears the user and access token even when the backend call fails', async () => {
      vi.mocked(authApi.refreshToken).mockResolvedValue({
        accessToken: 'fresh-token',
        refreshToken: 'unused',
      });
      vi.mocked(authApi.getCurrentUser).mockResolvedValue(mockUser);
      vi.mocked(authApi.logout).mockRejectedValue(new Error('network down'));

      renderAuth();
      await waitFor(() => expect(screen.getByTestId('authenticated').textContent).toBe('true'));

      fireEvent.click(screen.getByText('logout'));

      await waitFor(() => expect(screen.getByTestId('authenticated').textContent).toBe('false'));
      expect(getAccessToken()).toBeNull();
      expect(authApi.logout).toHaveBeenCalledWith('user-1');
    });
  });

  describe('inactivity auto-logout', () => {
    it('logs the user out after 30 minutes with no activity', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      vi.mocked(authApi.refreshToken).mockResolvedValue({
        accessToken: 'fresh-token',
        refreshToken: 'unused',
      });
      vi.mocked(authApi.getCurrentUser).mockResolvedValue(mockUser);
      vi.mocked(authApi.logout).mockResolvedValue(undefined);

      renderAuth();
      await waitFor(() => expect(screen.getByTestId('authenticated').textContent).toBe('true'));

      await act(async () => {
        vi.advanceTimersByTime(30 * 60 * 1000 + 1000);
      });

      await waitFor(() => expect(screen.getByTestId('authenticated').textContent).toBe('false'));
    });
  });
});
