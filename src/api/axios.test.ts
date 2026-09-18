import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import api, { ENV_API_URL, getAccessToken, setAccessToken, ensureFreshToken } from './axios';

/** Builds a HS256-shaped (unsigned, unverified client-side) JWT with the given payload — enough for the base64 decode `ensureFreshToken` does. */
function fakeJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'none', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  return `${header}.${body}.sig`;
}

describe('api/axios', () => {
  let apiMock: MockAdapter;
  let rawMock: MockAdapter;
  let locationSpy: (href: string) => void;

  beforeEach(() => {
    apiMock = new MockAdapter(api);
    rawMock = new MockAdapter(axios);
    setAccessToken(null);
    delete api.defaults.headers.common['Authorization'];

    // jsdom's window.location.href setter throws "Not implemented: navigation"
    // — replace it with a plain settable property so the interceptor's
    // redirect-on-refresh-failure assignment doesn't blow up the test.
    locationSpy = vi.fn();
    Object.defineProperty(window, 'location', {
      value: { get href() { return ''; }, set href(v: string) { locationSpy(v); } },
      writable: true,
    });
  });

  afterEach(() => {
    apiMock.restore();
    rawMock.restore();
    vi.restoreAllMocks();
  });

  describe('request interceptor', () => {
    it('attaches the in-memory access token to an authenticated endpoint', async () => {
      setAccessToken('the-token');
      apiMock.onGet('/studies').reply((config) => {
        expect(config.headers?.Authorization).toBe('Bearer the-token');
        return [200, { ok: true }];
      });

      await api.get('/studies');
    });

    it('does not attach a token to public auth endpoints even when one is set', async () => {
      setAccessToken('the-token');
      apiMock.onPost('/auth/login').reply((config) => {
        expect(config.headers?.Authorization).toBeUndefined();
        return [200, { data: {} }];
      });

      await api.post('/auth/login', { email: 'a@b.com', password: 'x' });
    });

    it('sends no Authorization header when there is no token', async () => {
      apiMock.onGet('/studies').reply((config) => {
        expect(config.headers?.Authorization).toBeUndefined();
        return [200, {}];
      });

      await api.get('/studies');
    });
  });

  describe('401 refresh-and-retry', () => {
    it('refreshes the access token via the cookie and retries the original request', async () => {
      setAccessToken('stale-token');
      let studiesCallCount = 0;
      apiMock.onGet('/studies').reply((config) => {
        studiesCallCount += 1;
        if (studiesCallCount === 1) {
          expect(config.headers?.Authorization).toBe('Bearer stale-token');
          return [401, {}];
        }
        expect(config.headers?.Authorization).toBe('Bearer fresh-token');
        return [200, { data: 'ok' }];
      });
      rawMock.onPost(`${ENV_API_URL}/auth/refresh`).reply((config) => {
        expect(config.withCredentials).toBe(true);
        return [200, { data: { accessToken: 'fresh-token' } }];
      });

      const response = await api.get('/studies');

      expect(response.data).toEqual({ data: 'ok' });
      expect(getAccessToken()).toBe('fresh-token');
      expect(studiesCallCount).toBe(2);
    });

    it('queues concurrent 401s behind a single refresh call', async () => {
      setAccessToken('stale-token');
      apiMock.onGet('/studies').reply((config) => {
        if (config.headers?.Authorization === 'Bearer stale-token') return [401, {}];
        return [200, { data: 'ok' }];
      });
      let refreshCalls = 0;
      rawMock.onPost(`${ENV_API_URL}/auth/refresh`).reply(() => {
        refreshCalls += 1;
        return [200, { data: { accessToken: 'fresh-token' } }];
      });

      const [a, b] = await Promise.all([api.get('/studies'), api.get('/studies')]);

      expect(a.data).toEqual({ data: 'ok' });
      expect(b.data).toEqual({ data: 'ok' });
      expect(refreshCalls).toBe(1);
    });

    it('clears the token and redirects to /login when refresh itself fails', async () => {
      setAccessToken('stale-token');
      apiMock.onGet('/studies').reply(401, {});
      rawMock.onPost(`${ENV_API_URL}/auth/refresh`).reply(401, {});

      await expect(api.get('/studies')).rejects.toBeTruthy();

      expect(getAccessToken()).toBeNull();
      expect(locationSpy).toHaveBeenCalledWith('/login');
    });

    it('does not attempt a refresh for a 401 from an auth endpoint itself', async () => {
      apiMock.onPost('/auth/login').reply(401, { message: 'Invalid credentials' });
      rawMock.onPost(`${ENV_API_URL}/auth/refresh`).reply(() => {
        throw new Error('refresh should not have been called');
      });

      await expect(api.post('/auth/login', {})).rejects.toBeTruthy();
    });
  });

  describe('ensureFreshToken', () => {
    it('does nothing when there is no access token', async () => {
      setAccessToken(null);
      rawMock.onPost(`${ENV_API_URL}/auth/refresh`).reply(() => {
        throw new Error('should not refresh with no token');
      });

      await ensureFreshToken();
    });

    it('does nothing when the token is not close to expiring', async () => {
      const token = fakeJwt({ exp: Math.floor(Date.now() / 1000) + 3600 });
      setAccessToken(token);
      rawMock.onPost(`${ENV_API_URL}/auth/refresh`).reply(() => {
        throw new Error('should not refresh a fresh token');
      });

      await ensureFreshToken();

      expect(getAccessToken()).toBe(token);
    });

    it('refreshes when the token expires within 60 seconds', async () => {
      const token = fakeJwt({ exp: Math.floor(Date.now() / 1000) + 10 });
      setAccessToken(token);
      rawMock.onPost(`${ENV_API_URL}/auth/refresh`).reply((config) => {
        expect(config.withCredentials).toBe(true);
        return [200, { data: { accessToken: 'renewed-token' } }];
      });

      await ensureFreshToken();

      expect(getAccessToken()).toBe('renewed-token');
    });

    it('silently keeps the old token if the proactive refresh fails', async () => {
      const token = fakeJwt({ exp: Math.floor(Date.now() / 1000) - 5 });
      setAccessToken(token);
      rawMock.onPost(`${ENV_API_URL}/auth/refresh`).reply(500);

      await expect(ensureFreshToken()).resolves.toBeUndefined();
      expect(getAccessToken()).toBe(token);
    });
  });
});
