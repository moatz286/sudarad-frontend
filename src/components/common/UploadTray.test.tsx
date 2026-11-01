import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import UploadTray from './UploadTray';
import type { UploadItem } from '../../hooks/useUpload';
import ReportIssueModal from './ReportIssueModal';

const upload = vi.hoisted(() => ({
  value: {
    uploads: [] as UploadItem[],
    retryUpload: vi.fn(),
    dismissUpload: vi.fn(),
    clearCompleted: vi.fn(),
    hasPendingUploads: false,
  },
}));
vi.mock('../../hooks/useUpload', () => ({ useUpload: () => upload.value }));

const item = (over: Partial<UploadItem> = {}): UploadItem => ({
  id: 'u1',
  fileName: 'ct-head.zip',
  progress: 40,
  status: 'uploading',
  ...over,
});

const setUploads = (uploads: UploadItem[]) => {
  upload.value.uploads = uploads;
  upload.value.hasPendingUploads = uploads.some((u) =>
    ['queued', 'uploading', 'processing'].includes(u.status),
  );
};

describe('UploadTray', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    );
    upload.value.retryUpload.mockClear();
    upload.value.dismissUpload.mockClear();
    upload.value.clearCompleted.mockClear();
    setUploads([]);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('renders nothing when there are no uploads', () => {
    const { container } = render(<UploadTray />);
    expect(container).toBeEmptyDOMElement();
  });

  it('starts as a compact pill (file list hidden) with overall progress', () => {
    setUploads([item()]);
    render(<UploadTray />);
    expect(screen.getByText(/Uploading 1 file… 40%/)).toBeInTheDocument();
    expect(screen.queryByText('ct-head.zip')).not.toBeInTheDocument();
  });

  it('expands when the header is clicked', () => {
    setUploads([item()]);
    render(<UploadTray />);
    fireEvent.click(screen.getByText(/Uploading 1 file/));
    expect(screen.getByText('ct-head.zip')).toBeInTheDocument();
  });

  it('opens by itself when a new upload fails, so the retry button is seen', () => {
    setUploads([item()]);
    const { rerender } = render(<UploadTray />);
    expect(screen.queryByText('ct-head.zip')).not.toBeInTheDocument();

    setUploads([item({ status: 'error', error: 'Network down' })]);
    rerender(<UploadTray />);
    expect(screen.getByText('ct-head.zip')).toBeInTheDocument();
    expect(screen.getByTitle('Retry upload')).toBeInTheDocument();
  });

  it('clears itself 8 seconds after everything finished without errors', () => {
    vi.useFakeTimers();
    setUploads([item({ status: 'done', progress: 100 })]);
    render(<UploadTray />);
    expect(upload.value.clearCompleted).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(8000);
    });
    expect(upload.value.clearCompleted).toHaveBeenCalledTimes(1);
  });

  it('does not auto-clear while something is still uploading or has failed', () => {
    vi.useFakeTimers();
    setUploads([item({ id: 'a', status: 'done', progress: 100 }), item({ id: 'b' })]);
    const { rerender } = render(<UploadTray />);
    act(() => {
      vi.advanceTimersByTime(20000);
    });
    expect(upload.value.clearCompleted).not.toHaveBeenCalled();

    setUploads([item({ id: 'a', status: 'done' }), item({ id: 'b', status: 'error', error: 'x' })]);
    rerender(<UploadTray />);
    act(() => {
      vi.advanceTimersByTime(20000);
    });
    expect(upload.value.clearCompleted).not.toHaveBeenCalled();
  });

  it('reserves page space through --upload-tray-h and releases it when it goes away', () => {
    setUploads([item()]);
    const { rerender } = render(<UploadTray />);
    expect(document.documentElement.style.getPropertyValue('--upload-tray-h')).not.toBe('');

    setUploads([]);
    rerender(<UploadTray />);
    // The exit animation keeps the node briefly; unmounting is what releases the space.
    rerender(<div />);
    expect(document.documentElement.style.getPropertyValue('--upload-tray-h')).toBe('');
  });

  it('goes back to compact after being emptied, so the next upload does not reopen it', () => {
    setUploads([item()]);
    const { rerender } = render(<UploadTray />);
    fireEvent.click(screen.getByText(/Uploading 1 file/));
    expect(screen.getByText('ct-head.zip')).toBeInTheDocument();

    setUploads([]);
    rerender(<UploadTray />);
    setUploads([item({ id: 'u2', fileName: 'mr-knee.zip' })]);
    rerender(<UploadTray />);
    expect(screen.queryByText('mr-knee.zip')).not.toBeInTheDocument();
  });

  it('keeps the floating report button above the upload tray on mobile', () => {
    render(<ReportIssueModal />);
    const button = screen.getByLabelText('Report a problem');
    expect(button).toHaveStyle({ bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' });
  });

  it('places the tray above the page content using a mobile-safe bottom offset', () => {
    setUploads([item()]);
    const { container } = render(<UploadTray />);
    const tray = container.querySelector('.fixed');
    expect(tray).toHaveStyle({ bottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' });
  });
});
