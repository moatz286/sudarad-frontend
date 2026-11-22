import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import MindMapCasesPanel from './MindMapCasesPanel';
import { libraryApi } from '../../api/library';

vi.mock('../../api/library', () => ({
  libraryApi: {
    adminSearch: vi.fn(),
    getMindMapCases: vi.fn(),
    linkMindMapCase: vi.fn(),
    unlinkMindMapCase: vi.fn(),
  },
}));
vi.mock('react-toastify', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const tree = { id: 'root', label: 'Brain', children: [{ id: 'gbm', label: 'GBM', children: [] }] };
const hit = {
  id: 'study-1', studyInstanceUID: '1.2.3', modality: 'MR', description: 'Brain MRI',
  reports: [{ id: 'r1', impression: 'Likely GBM', content: 'Ring-enhancing lesion' }],
  mindMapCases: [],
};

describe('MindMapCasesPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(libraryApi.getMindMapCases).mockResolvedValue([]);
    vi.mocked(libraryApi.adminSearch).mockResolvedValue([hit] as never);
    vi.mocked(libraryApi.linkMindMapCase).mockResolvedValue({});
  });

  const searchAndOpenPin = async () => {
    fireEvent.change(screen.getByLabelText(/nodeLabel/), { target: { value: 'gbm' } });
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'GBM' } });
    fireEvent.click(screen.getByRole('button', { name: /cases\.search$/ }));
    await waitFor(() => expect(libraryApi.adminSearch).toHaveBeenCalledWith('GBM', 50));
    expect(await screen.findByText(/Likely GBM/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /cases\.pin$/ }));
    await screen.findByLabelText(/summaryLabel/);
  };

  it('Pin opens a dialog with the report for reference and pins only once a real summary is written', async () => {
    render(<MindMapCasesPanel mindMapId="mm-1" tree={tree} />);
    await searchAndOpenPin();

    // The report is shown to the curator for reference, not sent anywhere.
    expect(screen.getByTestId('full-report').textContent).toContain('Ring-enhancing lesion');
    const pinBtn = screen.getByRole('button', { name: /pinDialog\.action/ });
    expect((pinBtn as HTMLButtonElement).disabled).toBe(true);
    expect(libraryApi.linkMindMapCase).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/summaryLabel/), { target: { value: 'too short' } });
    expect((pinBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText(/summaryLabel/), { target: { value: 'Ring-enhancing frontal lesion with edema — typical GBM.' } });
    expect((pinBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(pinBtn);
    await waitFor(() =>
      expect(libraryApi.linkMindMapCase).toHaveBeenCalledWith('mm-1', {
        nodeId: 'gbm',
        studyId: 'study-1',
        note: 'Ring-enhancing frontal lesion with edema — typical GBM.',
      }),
    );
  });

  it('Cancel in the pin dialog pins nothing', async () => {
    render(<MindMapCasesPanel mindMapId="mm-1" tree={tree} />);
    await searchAndOpenPin();
    fireEvent.change(screen.getByLabelText(/summaryLabel/), { target: { value: 'A perfectly good summary text.' } });
    fireEvent.click(screen.getByRole('button', { name: /actions\.cancel/ }));
    await waitFor(() => expect(screen.queryByLabelText(/summaryLabel/)).toBeNull());
    expect(libraryApi.linkMindMapCase).not.toHaveBeenCalled();
  });

  it('warns curators that readers see only the summary, never the report', () => {
    render(<MindMapCasesPanel mindMapId="mm-1" tree={tree} />);
    expect(screen.getByRole('note').textContent).toMatch(/privacyWarning/);
  });

  it('is not a <form> itself and a search never submits the surrounding modal form', async () => {
    const outerSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={outerSubmit}>
        <MindMapCasesPanel mindMapId="mm-1" tree={tree} />
      </form>,
    );
    expect(document.querySelectorAll('form').length).toBe(1);

    const box = screen.getByRole('textbox');
    fireEvent.change(box, { target: { value: 'GBM' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() => expect(libraryApi.adminSearch).toHaveBeenCalledWith('GBM', 50));
    fireEvent.click(screen.getByRole('button', { name: /search/i }));
    expect(outerSubmit).not.toHaveBeenCalled();
  });
});
