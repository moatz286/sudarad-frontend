// lib/chunkPlan.ts
// Pure chunk-math shared by UploadContext's fresh-upload and resume paths —
// split out so it can be unit-tested directly against real File objects,
// independent of IndexedDB (see uploadQueueDb.ts's own caveats around
// Blob/File fidelity in some test environments).

export interface ChunkPlanEntry {
  fileIndex: number;
  chunkIndex: number;
  totalChunksForFile: number;
}

/** Flattens `files` into the exact (file, chunk) upload order — used both to drive a fresh upload and to compute where a resumed one should pick back up (`plan.slice(completedChunks)`). */
export function buildChunkPlan(files: File[], chunkSize: number): ChunkPlanEntry[] {
  const plan: ChunkPlanEntry[] = [];
  files.forEach((file, fileIndex) => {
    const totalChunksForFile = Math.ceil(file.size / chunkSize) || 1;
    for (let chunkIndex = 0; chunkIndex < totalChunksForFile; chunkIndex++) {
      plan.push({ fileIndex, chunkIndex, totalChunksForFile });
    }
  });
  return plan;
}
