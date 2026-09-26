import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MindMapViewer from './MindMapViewer';
import type { MindMapNode } from './MindMapBuilder';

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
});
