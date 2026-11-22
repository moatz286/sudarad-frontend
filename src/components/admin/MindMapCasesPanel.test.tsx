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

  it('searches by a word and pins the chosen case to the selected node', async () => {
    render(<MindMapCasesPanel mindMapId="mm-1" tree={tree} />);

    fireEvent.change(screen.getByLabelText(/pin to node|تثبيت على العقدة|admin:libraryManagement.cases.nodeLabel/i), { target: { value: 'gbm' } });
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'GBM' } });
    fireEvent.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => expect(libraryApi.adminSearch).toHaveBeenCalledWith('GBM', 50));
    expect(await screen.findByText(/Likely GBM/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /pin$|^pin|admin:libraryManagement.cases.pin$/i }));
    await waitFor(() =>
      expect(libraryApi.linkMindMapCase).toHaveBeenCalledWith('mm-1', { nodeId: 'gbm', studyId: 'study-1' }),
    );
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
