import { describe, it, expect, vi, afterEach } from 'vitest';
import { checkApiHealth } from './apiHealth';
import { ENV_API_URL } from '../api/axios';

// Regression test for a bug found during the full-platform QA pass:
// checkApiHealth() used to hardcode its own "prod" fallback URL, diverging
// from axios.ts's "staging" fallback whenever VITE_API_URL was unset — the
// health indicator could silently watch a different environment than the
// app was actually calling against. It must always check the exact same
// base URL the real API client uses.
describe('checkApiHealth', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('checks the same base URL the API client (axios.ts) resolves to', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    global.fetch = fetchMock as unknown as typeof fetch;

    await checkApiHealth();

    expect(fetchMock).toHaveBeenCalledWith(`${ENV_API_URL}/health`);
  });

  it('returns true when the health endpoint responds ok', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: true }) as unknown as typeof fetch;

    await expect(checkApiHealth()).resolves.toBe(true);
  });

  it('returns false when the health endpoint responds not-ok', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false }) as unknown as typeof fetch;

    await expect(checkApiHealth()).resolves.toBe(false);
  });

  it('returns false (not throw) when the request itself fails', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('network down')) as unknown as typeof fetch;

    await expect(checkApiHealth()).resolves.toBe(false);
  });
});
