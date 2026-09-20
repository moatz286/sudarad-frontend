import { describe, it, expect } from 'vitest';
import { buildChunkPlan } from './chunkPlan';

const KB = 1024;

describe('buildChunkPlan', () => {
  it('splits a single file into ceil(size/chunkSize) chunks in order', () => {
    const file = new File([new Uint8Array(2.5 * KB)], 'a.dcm');

    const plan = buildChunkPlan([file], KB);

    expect(plan).toEqual([
      { fileIndex: 0, chunkIndex: 0, totalChunksForFile: 3 },
      { fileIndex: 0, chunkIndex: 1, totalChunksForFile: 3 },
      { fileIndex: 0, chunkIndex: 2, totalChunksForFile: 3 },
    ]);
  });

  it('flattens multiple files file-by-file, each restarting its own chunk index at 0', () => {
    const a = new File([new Uint8Array(1.5 * KB)], 'a.dcm'); // 2 chunks
    const b = new File([new Uint8Array(1 * KB)], 'b.dcm'); // 1 chunk

    const plan = buildChunkPlan([a, b], KB);

    expect(plan).toEqual([
      { fileIndex: 0, chunkIndex: 0, totalChunksForFile: 2 },
      { fileIndex: 0, chunkIndex: 1, totalChunksForFile: 2 },
      { fileIndex: 1, chunkIndex: 0, totalChunksForFile: 1 },
    ]);
  });

  it('gives a zero-byte file exactly one chunk instead of zero', () => {
    const empty = new File([], 'empty.dcm');

    const plan = buildChunkPlan([empty], KB);

    expect(plan).toEqual([{ fileIndex: 0, chunkIndex: 0, totalChunksForFile: 1 }]);
  });

  it('slicing the plan at completedChunks resumes at the right (file, chunk) pair', () => {
    const a = new File([new Uint8Array(1.5 * KB)], 'a.dcm'); // 2 chunks
    const b = new File([new Uint8Array(2.5 * KB)], 'b.dcm'); // 3 chunks
    const plan = buildChunkPlan([a, b], KB);

    const remaining = plan.slice(2);

    expect(remaining[0]).toEqual({ fileIndex: 1, chunkIndex: 0, totalChunksForFile: 3 });
    expect(remaining).toHaveLength(3);
  });
});
