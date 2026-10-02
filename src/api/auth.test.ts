import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import {
  login,
  register,
  verifyEmail,
  resendVerification,
  refreshToken,
  logout,
  getCurrentUser,
  forgotPassword,
  resetPassword,
  createAgentCredentials,
} from './auth';
import type { AuthResponse, User, RegisterData } from '../types';

const user: User = {
  id: 'u1',
  email: 'doc@example.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  role: 'RADIOLOGIST',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const authPayload: AuthResponse = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  expiresIn: '15m',
  user,
};

describe('auth api', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('login', () => {
    it('POSTs credentials to /auth/login and unwraps a { data: {...} } envelope', async () => {
      mock.onPost('/auth/login').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ email: 'doc@example.com', password: 'secret' });
        return [200, { data: authPayload }];
      });

      const result = await login({ email: 'doc@example.com', password: 'secret' });

      expect(result).toEqual(authPayload);
    });

    it('accepts the auth payload at the top level when there is no data wrapper', async () => {
      mock.onPost('/auth/login').reply(200, authPayload);

      const result = await login({ email: 'doc@example.com', password: 'secret' });

      expect(result).toEqual(authPayload);
    });

    it('throws "Invalid response format from server" when neither shape matches', async () => {
      mock.onPost('/auth/login').reply(200, { unexpected: 'shape' });

      await expect(login({ email: 'doc@example.com', password: 'secret' })).rejects.toThrow(
        'Invalid response format from server',
      );
    });

    it('throws "Invalid user data received" when the recognized envelope is missing a user', async () => {
      mock.onPost('/auth/login').reply(200, { data: { accessToken: 'access-1', refreshToken: 'refresh-1', expiresIn: '15m' } });

      await expect(login({ email: 'doc@example.com', password: 'secret' })).rejects.toThrow(
        'Invalid user data received',
      );
    });

    it('throws "Invalid user data received" when the top-level shape is missing a user', async () => {
      mock.onPost('/auth/login').reply(200, { accessToken: 'access-1', refreshToken: 'refresh-1', expiresIn: '15m' });

      await expect(login({ email: 'doc@example.com', password: 'secret' })).rejects.toThrow(
        'Invalid user data received',
      );
    });
  });

  describe('register', () => {
    it('POSTs the registration payload to /auth/register and unwraps { data }', async () => {
      const data: RegisterData = {
        email: 'new@example.com',
        password: 'secret',
        firstName: 'New',
        lastName: 'User',
        role: 'RADIOLOGIST',
      };
      mock.onPost('/auth/register').reply((config) => {
        expect(JSON.parse(config.data)).toEqual(data);
        return [201, { data: authPayload }];
      });

      const result = await register(data);

      expect(result).toEqual(authPayload);
    });

    it('falls back to the bare response body when there is no data wrapper', async () => {
      mock.onPost('/auth/register').reply(201, authPayload);

      const result = await register({
        email: 'new@example.com',
        password: 'secret',
        firstName: 'New',
        lastName: 'User',
        role: 'RADIOLOGIST',
      });

      expect(result).toEqual(authPayload);
    });
  });

  describe('verifyEmail', () => {
    it('GETs /auth/verify-email with the token as a query param and unwraps { data }', async () => {
      mock.onGet('/auth/verify-email').reply((config) => {
        expect(config.params).toEqual({ token: 'verify-tok' });
        return [200, { data: { message: 'Email verified' } }];
      });

      const result = await verifyEmail('verify-tok');

      expect(result).toEqual({ message: 'Email verified' });
    });

    it('falls back to the bare body when there is no data wrapper', async () => {
      mock.onGet('/auth/verify-email').reply(200, { message: 'Email verified' });

      const result = await verifyEmail('verify-tok');

      expect(result).toEqual({ message: 'Email verified' });
    });
  });

  describe('createAgentCredentials', () => {
    it('POSTs /auth/agent-credentials and unwraps the token pair', async () => {
      mock.onPost('/auth/agent-credentials').reply(201, {
        success: true,
        data: { accessToken: 'agent-access', refreshToken: 'agent-refresh' },
      });

      expect(await createAgentCredentials()).toEqual({
        accessToken: 'agent-access',
        refreshToken: 'agent-refresh',
      });
    });

    it('rejects when the server refuses (e.g. not a center admin)', async () => {
      mock.onPost('/auth/agent-credentials').reply(403, { message: 'Forbidden' });
      await expect(createAgentCredentials()).rejects.toBeDefined();
    });
  });

  describe('resendVerification', () => {
    it('POSTs to /auth/resend-verification with no body and unwraps { data }', async () => {
      mock.onPost('/auth/resend-verification').reply((config) => {
        expect(config.data).toBeUndefined();
        return [200, { data: { message: 'Verification email sent' } }];
      });

      const result = await resendVerification();

      expect(result).toEqual({ message: 'Verification email sent' });
    });
  });

  describe('refreshToken', () => {
    it('POSTs an empty body to /auth/refresh and unwraps { data }', async () => {
      mock.onPost('/auth/refresh').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({});
        return [200, { data: { accessToken: 'access-2', refreshToken: 'refresh-2' } }];
      });

      const result = await refreshToken();

      expect(result).toEqual({ accessToken: 'access-2', refreshToken: 'refresh-2' });
    });

    it('falls back to the bare body when there is no data wrapper', async () => {
      mock.onPost('/auth/refresh').reply(200, { accessToken: 'access-2', refreshToken: 'refresh-2' });

      const result = await refreshToken();

      expect(result).toEqual({ accessToken: 'access-2', refreshToken: 'refresh-2' });
    });
  });

  describe('logout', () => {
    it('POSTs the userId to /auth/logout', async () => {
      mock.onPost('/auth/logout').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ userId: 'u1' });
        return [200, {}];
      });

      await expect(logout('u1')).resolves.toBeUndefined();
    });
  });

  describe('getCurrentUser', () => {
    it('GETs /auth/me and unwraps { data }', async () => {
      mock.onGet('/auth/me').reply(200, { data: user });

      const result = await getCurrentUser();

      expect(result).toEqual(user);
    });

    it('falls back to the bare body when there is no data wrapper', async () => {
      mock.onGet('/auth/me').reply(200, user);

      const result = await getCurrentUser();

      expect(result).toEqual(user);
    });
  });

  describe('forgotPassword', () => {
    it('POSTs the email to /auth/forgot-password', async () => {
      mock.onPost('/auth/forgot-password').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ email: 'doc@example.com' });
        return [200, { message: 'Reset email sent' }];
      });

      const response = await forgotPassword('doc@example.com');

      expect(response.data).toEqual({ message: 'Reset email sent' });
    });
  });

  describe('resetPassword', () => {
    it('POSTs the token and new password to /auth/reset-password', async () => {
      mock.onPost('/auth/reset-password').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ token: 'reset-tok', newPassword: 'new-secret' });
        return [200, { message: 'Password reset' }];
      });

      const response = await resetPassword('reset-tok', 'new-secret');

      expect(response.data).toEqual({ message: 'Password reset' });
    });
  });
});
