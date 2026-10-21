import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  beforeEach,
  afterEach,
} from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import i18n from '../../i18n';
import WeasisViewerButton from './WeasisViewerButton';
import { HANDOFF_WAIT_MS } from '../../hooks/useWeasisLauncher';

const getWeasisLaunchLink = vi.hoisted(() => vi.fn());
vi.mock('../../api/studies', () => ({ getWeasisLaunchLink }));

const LINK = 'weasis://?%24dicom%3Ars';

describe('WeasisViewerButton', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    getWeasisLaunchLink.mockReset();
    getWeasisLaunchLink.mockResolvedValue({
      launchUrl: LINK,
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const clickOpen = async () => {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Open in Weasis' }));
    });
  };

  it('shows a loading state while the link is requested', async () => {
    let resolve!: (v: unknown) => void;
    getWeasisLaunchLink.mockReturnValue(new Promise((r) => (resolve = r)));
    render(<WeasisViewerButton studyInstanceUID="1.2.3" />);
    await clickOpen();
    expect(
      screen.getByRole('button', { name: 'Open in Weasis' }),
    ).toBeDisabled();
    expect(screen.getByText('Preparing Weasis…')).toBeInTheDocument();
    await act(async () => {
      resolve({
        launchUrl: LINK,
        expiresAt: new Date(Date.now() + 1000).toISOString(),
      });
    });
  });

  it('tells the user Weasis should be opening once the hand-off is detected', async () => {
    render(<WeasisViewerButton studyInstanceUID="1.2.3" />);
    await clickOpen();
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    expect(screen.getByRole('status')).toHaveTextContent(
      /Weasis should be opening/,
    );
    expect(screen.queryByText("Weasis didn't open")).not.toBeInTheDocument();
  });

  it('shows install help and retry when nothing opens — and no reusable link', async () => {
    render(<WeasisViewerButton studyInstanceUID="1.2.3" />);
    await clickOpen();
    act(() => {
      vi.advanceTimersByTime(HANDOFF_WAIT_MS);
    });
    expect(screen.getByText("Weasis didn't open")).toBeInTheDocument();
    expect(
      screen.getByText(/Requires Weasis 4\.7\.2 or later/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Install Weasis' }),
    ).toHaveAttribute('href', 'https://weasis.org/en/getting-started/');
    expect(
      screen.queryByRole('link', { name: 'Open Weasis manually' }),
    ).not.toBeInTheDocument();
    expect(document.querySelector(`a[href="${LINK}"]`)).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Try again' }),
    ).toBeInTheDocument();
  });

  it('retries from the fallback panel', async () => {
    render(<WeasisViewerButton studyInstanceUID="1.2.3" />);
    await clickOpen();
    act(() => {
      vi.advanceTimersByTime(HANDOFF_WAIT_MS);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    });
    expect(getWeasisLaunchLink).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Weasis didn't open")).not.toBeInTheDocument();
  });

  it('shows an error when the launch link cannot be fetched', async () => {
    getWeasisLaunchLink.mockRejectedValue(new Error('boom'));
    render(<WeasisViewerButton studyInstanceUID="1.2.3" />);
    await clickOpen();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not prepare Weasis for this study.',
    );
  });
});
