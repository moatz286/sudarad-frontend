import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { AxiosError, type AxiosResponse } from 'axios';
import { HANDOFF_WAIT_MS, useWeasisLauncher } from './useWeasisLauncher';

const getWeasisLaunchLink = vi.hoisted(() => vi.fn());
vi.mock('../api/studies', () => ({ getWeasisLaunchLink }));

const LINK =
  'weasis://?%24dicom%3Ars%20--url%20%22https%3A%2F%2Fapi.example.com%22';
const inAnHour = () => new Date(Date.now() + 3600_000).toISOString();

describe('useWeasisLauncher', () => {
  let clicked: string[];

  beforeEach(() => {
    vi.useFakeTimers();
    clicked = [];
    // jsdom cannot navigate to a custom protocol; record what would be opened.
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this.getAttribute('href') ?? '');
    });
    getWeasisLaunchLink.mockReset();
    getWeasisLaunchLink.mockResolvedValue({
      launchUrl: LINK,
      expiresAt: inAnHour(),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const setup = () =>
    renderHook(() => useWeasisLauncher('1.2.3', 'Could not launch'));

  it('starts idle', () => {
    const { result } = setup();
    expect(result.current.status).toBe('idle');
    expect(result.current.isBusy).toBe(false);
  });

  it('asks the API for this study and hands the weasis:// link to the OS', async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.launch();
    });
    expect(getWeasisLaunchLink).toHaveBeenCalledWith('1.2.3');
    expect(clicked).toEqual([LINK]);
    expect(result.current.status).toBe('launching');
    expect(result.current.isBusy).toBe(true);
  });

  it('reports "opened" when the page loses focus after the hand-off', async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.launch();
    });
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    expect(result.current.status).toBe('opened');
    expect(result.current.isBusy).toBe(false);
    // the silence timer must be gone: no flip to "not-opened" later
    act(() => {
      vi.advanceTimersByTime(HANDOFF_WAIT_MS * 2);
    });
    expect(result.current.status).toBe('opened');
  });

  it('also treats a hidden tab as a successful hand-off', async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.launch();
    });
    const original = Object.getOwnPropertyDescriptor(
      Document.prototype,
      'visibilityState',
    );
    Object.defineProperty(document, 'visibilityState', {
      value: 'hidden',
      configurable: true,
    });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(result.current.status).toBe('opened');
    if (original)
      Object.defineProperty(Document.prototype, 'visibilityState', original);
    delete (document as unknown as Record<string, unknown>).visibilityState;
  });

  it('suggests Weasis may be missing only after a generous wait', async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.launch();
    });
    act(() => {
      vi.advanceTimersByTime(HANDOFF_WAIT_MS - 1);
    });
    // Weasis is a slow-starting Java app: still "launching", not a failure.
    expect(result.current.status).toBe('launching');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.status).toBe('not-opened');
    expect(result.current.isBusy).toBe(false);
  });

  it('never exposes the single-use link for reuse', async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.launch();
    });
    act(() => {
      vi.advanceTimersByTime(HANDOFF_WAIT_MS);
    });
    expect(result.current).not.toHaveProperty('manualLaunchUrl');
    expect(result.current).not.toHaveProperty('launchUrl');
  });

  it('shows the API error message and opens nothing when the request fails', async () => {
    const response = {
      data: { message: 'Study not found' },
      status: 404,
    } as AxiosResponse;
    getWeasisLaunchLink.mockRejectedValue(
      new AxiosError('Request failed', '404', undefined, undefined, response),
    );
    const { result } = setup();
    await act(async () => {
      await result.current.launch();
    });
    expect(result.current.status).toBe('error');
    expect(result.current.error).toBe('Study not found');
    expect(clicked).toEqual([]);
  });

  it('falls back to the given message for unexpected failures', async () => {
    getWeasisLaunchLink.mockRejectedValue(new Error('network exploded'));
    const { result } = setup();
    await act(async () => {
      await result.current.launch();
    });
    expect(result.current.error).toBe('Could not launch');
  });

  it.each([
    'https://evil.example/x',
    'javascript:alert(1)',
    'zoommtg://join',
    '',
  ])(
    'refuses to hand anything but a weasis:// link to the OS (%s)',
    async (launchUrl) => {
      getWeasisLaunchLink.mockResolvedValue({
        launchUrl,
        expiresAt: inAnHour(),
      });
      const { result } = setup();
      await act(async () => {
        await result.current.launch();
      });
      expect(result.current.status).toBe('error');
      expect(clicked).toEqual([]);
    },
  );

  it('ignores a second click while a launch is in progress', async () => {
    const { result } = setup();
    await act(async () => {
      await Promise.all([result.current.launch(), result.current.launch()]);
    });
    expect(getWeasisLaunchLink).toHaveBeenCalledTimes(1);
    expect(clicked).toHaveLength(1);
  });

  it('retries with a FRESH link after the fallback appears (links are single-use)', async () => {
    getWeasisLaunchLink
      .mockResolvedValueOnce({
        launchUrl: 'weasis://?first',
        expiresAt: inAnHour(),
      })
      .mockResolvedValueOnce({
        launchUrl: 'weasis://?second',
        expiresAt: inAnHour(),
      });
    const { result } = setup();
    await act(async () => {
      await result.current.launch();
    });
    act(() => {
      vi.advanceTimersByTime(HANDOFF_WAIT_MS);
    });
    expect(result.current.status).toBe('not-opened');

    await act(async () => {
      await result.current.launch();
    });
    expect(getWeasisLaunchLink).toHaveBeenCalledTimes(2);
    expect(clicked).toEqual(['weasis://?first', 'weasis://?second']);
    expect(result.current.status).toBe('launching');
  });

  it('stops watching when unmounted (no updates after unmount)', async () => {
    const { result, unmount } = setup();
    await act(async () => {
      await result.current.launch();
    });
    unmount();
    expect(() => {
      window.dispatchEvent(new Event('blur'));
      vi.advanceTimersByTime(HANDOFF_WAIT_MS * 2);
    }).not.toThrow();
  });
});
