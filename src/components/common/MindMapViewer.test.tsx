import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MindMapViewer from './MindMapViewer';
import type { MindMapNode } from './MindMapBuilder';
import type { MindMapCase } from '../../api/library';

describe('MindMapViewer', () => {
  it('renders a well-formed node tree', () => {
    const data: MindMapNode = {
      id: 'root',
      label: 'Root Topic',
      children: [{ id: 'child', label: 'Child Topic', children: [] }],
    };
    render(<MindMapViewer data={data} />);
    expect(screen.getAllByText('Root Topic').length).toBeGreaterThan(0);
  });

  // Regression: two legacy records in the DB stored data as { nodes: [...] }
  // instead of { id, label, children }. With no error boundary anywhere in
  // the tree, flattenNodes' unguarded `.children.flatMap` crashed the entire
  // page — clicking the mind-map card blanked the whole Teaching Library for
  // every reader, not just a broken tile.
  it('does not crash on a node with no children array', () => {
    const malformed = { nodes: ['a'] } as unknown as MindMapNode;
    expect(() => render(<MindMapViewer data={malformed} />)).not.toThrow();
  });

  it('does not crash when a nested child is missing its own children array', () => {
    const data = {
      id: 'root',
      label: 'Root',
      children: [{ id: 'child', label: 'Child' } as unknown as MindMapNode],
    };
    expect(() => render(<MindMapViewer data={data} />)).not.toThrow();
    expect(screen.getAllByText('Root').length).toBeGreaterThan(0);
  });

  it('lists the real cases pinned to the current node, with their note and report', () => {
    const data: MindMapNode = { id: 'root', label: 'Brain', children: [{ id: 'gbm', label: 'GBM', children: [] }] };
    const cases: MindMapCase[] = [
      {
        id: 'c1', nodeId: 'root', note: 'Look at the ring enhancement', createdAt: '2026-11-22',
        study: { id: 's1', studyInstanceUID: '1.2.3', modality: 'MR', description: 'Brain with contrast', reports: [{ id: 'r1', content: 'Ring-enhancing lesion.', impression: 'Likely GBM' }] },
      },
      {
        id: 'c2', nodeId: 'gbm', note: null, createdAt: '2026-11-22',
        study: { id: 's2', studyInstanceUID: '4.5.6', modality: 'CT', description: 'Other node case', reports: [] },
      },
    ];
    render(<MindMapViewer data={data} cases={cases} />);

    const list = screen.getByTestId('node-cases');
    expect(list.textContent).toContain('Likely GBM');
    expect(list.textContent).toContain('Look at the ring enhancement');
    // The case pinned to a different node is not shown on this slide.
    expect(list.textContent).not.toContain('Other node case');
  });

  it('shows no cases section when nothing is pinned to the node', () => {
    const data: MindMapNode = { id: 'root', label: 'Brain', children: [] };
    render(<MindMapViewer data={data} cases={[]} />);
    expect(screen.queryByTestId('node-cases')).toBeNull();
  });
});
