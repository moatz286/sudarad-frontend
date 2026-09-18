import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { OHIFViewer } from './OHIFViewer';
import { getStudyDicomToken } from '../../api/studies';

vi.mock('../../api/studies', () => ({
  getStudyDicomToken: vi.fn(),
}));

const baseResponse = {
  accessToken: 'gcp-token',
  studyInstanceUID: '1.2.3',
  viewerUrl: 'https://ohif.example.com/viewer?StudyInstanceUIDs=1.2.3&configUrl=https%3A%2F%2Fapi.example.com%2Fconfig',
  configUrl: 'https://api.example.com/config',
  iframeViewerUrl: 'https://ohif.example.com/viewer?StudyInstanceUIDs=1.2.3&apiBaseUrl=https%3A%2F%2Fapi.example.com',
  viewerToken: 'scoped-viewer-token-1',
};

function dispatchMessage(source: Window | null, origin: string, data: unknown) {
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { source, origin, data }));
  });
}

describe('OHIFViewer', () => {
  beforeEach(() => {
    vi.mocked(getStudyDicomToken).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the iframe with the token-free iframeViewerUrl, not the token-bearing viewerUrl', async () => {
    vi.mocked(getStudyDicomToken).mockResolvedValue(baseResponse);

    render(<OHIFViewer studyId="study-1" />);

    const iframe = await waitFor(() => screen.getByTitle('Sudarad Diagnostic Viewer') as HTMLIFrameElement);
    expect(iframe.src).toBe(baseResponse.iframeViewerUrl);
    expect(iframe.src).not.toContain('token=');
  });

  it('replies with the auth token only to a "sudarad:ready" message from the iframe itself at the expected origin', async () => {
    vi.mocked(getStudyDicomToken).mockResolvedValue(baseResponse);

    render(<OHIFViewer studyId="study-1" />);
    const iframe = await waitFor(() => screen.getByTitle('Sudarad Diagnostic Viewer') as HTMLIFrameElement);
    const contentWindow = iframe.contentWindow!;
    const postMessageSpy = vi.spyOn(contentWindow, 'postMessage');

    dispatchMessage(contentWindow, 'https://ohif.example.com', { type: 'sudarad:ready' });

    expect(postMessageSpy).toHaveBeenCalledWith(
      { type: 'sudarad:auth', token: 'scoped-viewer-token-1' },
      'https://ohif.example.com',
    );
  });

  it('ignores a "sudarad:ready" message from the wrong origin', async () => {
    vi.mocked(getStudyDicomToken).mockResolvedValue(baseResponse);

    render(<OHIFViewer studyId="study-1" />);
    const iframe = await waitFor(() => screen.getByTitle('Sudarad Diagnostic Viewer') as HTMLIFrameElement);
    const contentWindow = iframe.contentWindow!;
    const postMessageSpy = vi.spyOn(contentWindow, 'postMessage');

    dispatchMessage(contentWindow, 'https://evil.com', { type: 'sudarad:ready' });

    expect(postMessageSpy).not.toHaveBeenCalled();
  });

  it('ignores a same-origin message whose source is not the iframe itself', async () => {
    vi.mocked(getStudyDicomToken).mockResolvedValue(baseResponse);

    render(<OHIFViewer studyId="study-1" />);
    const iframe = await waitFor(() => screen.getByTitle('Sudarad Diagnostic Viewer') as HTMLIFrameElement);
    const postMessageSpy = vi.spyOn(iframe.contentWindow!, 'postMessage');

    // A different window (e.g. another iframe on the page) claiming the
    // same origin must not be able to solicit the token.
    dispatchMessage(window, 'https://ohif.example.com', { type: 'sudarad:ready' });

    expect(postMessageSpy).not.toHaveBeenCalled();
  });

  it('re-posts a freshly refreshed token to the already-loaded iframe without waiting for another ready signal', async () => {
    // Fully fake timers, no real-time dependency anywhere in this test —
    // two earlier versions of it relied on real elapsed time (either a
    // shouldAdvanceTime-ticked clock, or a waitFor polling loop) to let the
    // refresh timer's async callback settle, and both were flaky under a
    // full-suite run's CPU contention. Fake timers must be installed before
    // mount: scheduleRefresh's setTimeout is registered as part of the
    // component's very first effect, and installing them afterwards
    // wouldn't retroactively convert an already-scheduled real timer into a
    // fake one.
    vi.useFakeTimers();
    vi.mocked(getStudyDicomToken).mockResolvedValue(baseResponse);

    render(<OHIFViewer studyId="study-1" />);
    // The initial fetch resolves on a plain microtask (no timer involved) —
    // flushing it via `act` needs no real time at all, unlike waitFor.
    await act(async () => {});
    const iframe = screen.getByTitle('Sudarad Diagnostic Viewer') as HTMLIFrameElement;
    const postMessageSpy = vi.spyOn(iframe.contentWindow!, 'postMessage');

    vi.mocked(getStudyDicomToken).mockResolvedValue({
      ...baseResponse,
      viewerToken: 'refreshed-viewer-token-2',
    });

    // advanceTimersByTimeAsync (unlike the sync advanceTimersByTime) also
    // flushes the microtask queue after firing due timers, awaiting any
    // promises their callbacks create — needed here since the refresh
    // timer's callback is itself async (awaits the mocked API call before
    // posting).
    await vi.advanceTimersByTimeAsync(55 * 60 * 1000 + 1000);

    expect(postMessageSpy).toHaveBeenCalledWith(
      { type: 'sudarad:auth', token: 'refreshed-viewer-token-2' },
      'https://ohif.example.com',
    );
  });
});
