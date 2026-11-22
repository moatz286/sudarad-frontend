import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import WeasisViewerButton from './WeasisViewerButton';

const getWeasisLaunchLink = vi.hoisted(() => vi.fn());
vi.mock('../../api/studies', () => ({ getWeasisLaunchLink }));

const LINK = 'weasis://?%24dicom%3Ars';

interface MockLaunchWindow {
  opener: Window | null;
  location: { replace: (url: string) => void };
  close: () => void;
}

const createLaunchWindow = (): MockLaunchWindow => ({
  opener: window,
  location: { replace: vi.fn() },
  close: vi.fn(),
});

describe('WeasisViewerButton', () => {
  let launchWindow: MockLaunchWindow;

  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });

  beforeEach(() => {
    launchWindow = createLaunchWindow();
    vi.spyOn(window, 'open').mockReturnValue(launchWindow as unknown as Window);
    getWeasisLaunchLink.mockReset();
    getWeasisLaunchLink.mockResolvedValue({
      launchUrl: LINK,
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
    });
  });

  const clickOpen = async () => {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Open in Weasis' }));
    });
  };

  it('opens a click-gesture tab and navigates it after requesting the launch link', async () => {
    let resolveLink!: (value: { launchUrl: string; expiresAt: string }) => void;
    getWeasisLaunchLink.mockReturnValue(
      new Promise((resolve) => {
        resolveLink = resolve;
      }),
    );
    render(<WeasisViewerButton studyInstanceUID="1.2.3" />);

    await clickOpen();

    expect(window.open).toHaveBeenCalledWith('about:blank', '_blank');
    expect(getWeasisLaunchLink).toHaveBeenCalledWith('1.2.3');
    expect(
      screen.getByRole('button', { name: 'Open in Weasis' }),
    ).toBeDisabled();
    expect(screen.getByText('Preparing Weasis…')).toBeInTheDocument();

    await act(async () => {
      resolveLink({ launchUrl: LINK, expiresAt: new Date().toISOString() });
    });

    expect(launchWindow.opener).toBeNull();
    expect(launchWindow.location.replace).toHaveBeenCalledWith(LINK);
    expect(screen.getByRole('status')).toHaveTextContent(/Requires Weasis/);
  });

  it('does not request a ticket when the browser blocks the popup', async () => {
    vi.mocked(window.open).mockReturnValue(null);
    render(<WeasisViewerButton studyInstanceUID="1.2.3" />);

    await clickOpen();

    expect(getWeasisLaunchLink).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Allow pop-ups');
    expect(screen.getByRole('link', { name: 'Install Weasis' })).toHaveAttribute(
      'href',
      'https://weasis.org/en/getting-started/',
    );
  });

  it('closes the blank tab and reports a backend error', async () => {
    getWeasisLaunchLink.mockRejectedValue(new Error('boom'));
    render(<WeasisViewerButton studyInstanceUID="1.2.3" />);

    await clickOpen();

    expect(launchWindow.close).toHaveBeenCalledOnce();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not prepare Weasis for this study.',
    );
  });

  it('rejects a response that is not a Weasis protocol URI', async () => {
    getWeasisLaunchLink.mockResolvedValue({
      launchUrl: 'https://example.com',
      expiresAt: new Date().toISOString(),
    });
    render(<WeasisViewerButton studyInstanceUID="1.2.3" />);

    await clickOpen();

    expect(launchWindow.close).toHaveBeenCalledOnce();
    expect(launchWindow.location.replace).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not prepare Weasis for this study.',
    );
  });

  it('requests a fresh one-time link on every launch attempt', async () => {
    const secondWindow = createLaunchWindow();
    vi.mocked(window.open)
      .mockReturnValueOnce(launchWindow as unknown as Window)
      .mockReturnValueOnce(secondWindow as unknown as Window);
    getWeasisLaunchLink
      .mockResolvedValueOnce({ launchUrl: 'weasis://?first', expiresAt: '' })
      .mockResolvedValueOnce({ launchUrl: 'weasis://?second', expiresAt: '' });
    render(<WeasisViewerButton studyInstanceUID="1.2.3" />);

    await clickOpen();
    await clickOpen();

    expect(getWeasisLaunchLink).toHaveBeenCalledTimes(2);
    expect(launchWindow.location.replace).toHaveBeenCalledWith('weasis://?first');
    expect(secondWindow.location.replace).toHaveBeenCalledWith('weasis://?second');
  });
});
