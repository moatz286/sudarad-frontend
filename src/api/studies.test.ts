import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import axios, { type AxiosProgressEvent } from 'axios';
import api, { ensureFreshToken, setAccessToken } from './axios';
import {
  initChunkedUpload,
  completeChunkedUpload,
  uploadChunk,
  getStudies,
  getCenterStudies,
  getStudyById,
  claimStudy,
  startStudy,
  deleteStudy,
  cancelStudy,
  updateStudy,
  getStudyDicomToken,
  getWeasisLaunchLink,
  getViewerQrUrl,
  downloadStudyForDesktopViewer,
  getPendingRelease,
  getReleaseStatus,
  captureConsent,
  releaseStudy,
  bulkReleaseStudies,
  revokeRelease,
} from './studies';

vi.mock('./axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./axios')>();
  return {
    ...actual,
    ensureFreshToken: vi.fn().mockResolvedValue(undefined),
  };
});

// Reads the gzip-compressed 'chunk' field out of the FormData body uploadChunk sends.
async function readChunkField(data: unknown): Promise<{ file: Blob; bytes: Uint8Array }> {
  const formData = data as FormData;
  const file = formData.get('chunk') as Blob;
  const bytes = new Uint8Array(await file.arrayBuffer());
  return { file, bytes };
}

// Spies on setTimeout, collapsing uploadChunk's own backoff delays (roughly
// 1s-8s, per its 1000 * 2^attempt formula) down to near-zero so backoff tests
// run fast, while leaving other delays (e.g. axios's own 90s request timeout)
// on their real timer. `vi.useFakeTimers` isn't used here because it would
// also have to fake `setImmediate` to keep pace with the retry loop, which
// stalls Node's zlib-backed CompressionStream (gzip runs on the libuv thread
// pool and signals completion via a real setImmediate).
function spyOnBackoffTimers() {
  const realSetTimeout = global.setTimeout;
  return vi.spyOn(global, 'setTimeout').mockImplementation(((fn: (...args: unknown[]) => void, delay?: number, ...args: unknown[]) => {
    if (typeof delay === 'number' && delay >= 500 && delay <= 10000) {
      return realSetTimeout(fn, 0, ...args);
    }
    return realSetTimeout(fn, delay, ...args);
  }) as typeof setTimeout);
}

describe('studies api', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
    vi.mocked(ensureFreshToken).mockClear();
  });

  afterEach(() => {
    mock.restore();
    vi.useRealTimers();
  });

  describe('initChunkedUpload', () => {
    it('posts init payload and unwraps the { data } envelope', async () => {
      mock.onPost('/studies/chunk/init').reply((config) => {
        expect(config.method).toBe('post');
        expect(JSON.parse(config.data)).toEqual({
          studyInstanceUID: '1.2.3',
          totalChunks: 3,
          totalSize: 3000,
          fileNames: ['a.dcm'],
          metadata: { modality: 'CT' },
        });
        expect(config.timeout).toBe(30000);
        return [200, { data: { uploadId: 'srv-1', chunkSize: 1000 } }];
      });

      const result = await initChunkedUpload({
        studyInstanceUID: '1.2.3',
        totalChunks: 3,
        totalSize: 3000,
        fileNames: ['a.dcm'],
        metadata: { modality: 'CT' },
      });

      expect(result).toEqual({ uploadId: 'srv-1', chunkSize: 1000 });
    });

    it('returns a bare (unwrapped) payload as-is', async () => {
      mock.onPost('/studies/chunk/init').reply(200, { uploadId: 'srv-2', chunkSize: 500 });

      const result = await initChunkedUpload({
        studyInstanceUID: '1.2.3',
        totalChunks: 1,
        totalSize: 500,
        fileNames: ['a.dcm'],
        metadata: {},
      });

      expect(result).toEqual({ uploadId: 'srv-2', chunkSize: 500 });
    });
  });

  describe('completeChunkedUpload', () => {
    it('posts the uploadId and unwraps the resulting study', async () => {
      mock.onPost('/studies/chunk/complete').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ uploadId: 'srv-1' });
        expect(config.timeout).toBe(120000);
        return [200, { data: { id: 'study-1' } }];
      });

      const result = await completeChunkedUpload('srv-1');

      expect(result).toEqual({ id: 'study-1' });
      expect(mock.history.post.filter((r) => r.url === '/studies/chunk/complete')).toHaveLength(1);
    });

    it('retries on a 400 "Incomplete upload" response with an increasing delay, then succeeds', async () => {
      vi.useFakeTimers();
      let calls = 0;
      mock.onPost('/studies/chunk/complete').reply(() => {
        calls += 1;
        if (calls < 3) {
          return [400, { message: 'Incomplete upload: missing parts' }];
        }
        return [200, { data: { id: 'study-1' } }];
      });

      const promise = completeChunkedUpload('srv-1', 3);
      await vi.runAllTimersAsync();
      const result = await promise;

      expect(result).toEqual({ id: 'study-1' });
      expect(calls).toBe(3);
    });

    it('throws the last error once maxRetries is exhausted', async () => {
      vi.useFakeTimers();
      mock.onPost('/studies/chunk/complete').reply(400, { message: 'Incomplete upload: missing parts' });

      const promise = completeChunkedUpload('srv-1', 1);
      const assertion = expect(promise).rejects.toMatchObject({ response: { status: 400 } });
      await vi.runAllTimersAsync();
      await assertion;

      // attempt 0 and attempt 1 (maxRetries = 1) => 2 calls total, no more.
      expect(mock.history.post.filter((r) => r.url === '/studies/chunk/complete')).toHaveLength(2);
    });

    it('throws immediately on a non-"Incomplete upload" error without retrying', async () => {
      mock.onPost('/studies/chunk/complete').reply(500, { message: 'Internal error' });

      await expect(completeChunkedUpload('srv-1', 3)).rejects.toMatchObject({ response: { status: 500 } });

      expect(mock.history.post.filter((r) => r.url === '/studies/chunk/complete')).toHaveLength(1);
    });

    it('throws immediately on a 400 that is not the "Incomplete upload" message', async () => {
      mock.onPost('/studies/chunk/complete').reply(400, { message: 'Validation failed' });

      await expect(completeChunkedUpload('srv-1', 3)).rejects.toMatchObject({ response: { status: 400 } });

      expect(mock.history.post.filter((r) => r.url === '/studies/chunk/complete')).toHaveLength(1);
    });
  });

  describe('uploadChunk', () => {
    const chunk = new Blob(['x'.repeat(2000)]);

    it('calls ensureFreshToken, gzip-compresses the chunk, and sends it as multipart form data', async () => {
      mock.onPost('/studies/chunk/upload').reply(async (config) => {
        const formData = config.data as FormData;
        expect(formData.get('uploadId')).toBe('upload-1');
        expect(formData.get('chunkIndex')).toBe('2');
        expect(formData.get('fileName')).toBe('a.dcm');
        expect(formData.get('totalChunks')).toBe('5');
        expect(config.timeout).toBe(90000);

        const { bytes } = await readChunkField(config.data);
        // gzip magic number: the chunk field must actually be compressed, not the raw bytes.
        expect(bytes[0]).toBe(0x1f);
        expect(bytes[1]).toBe(0x8b);
        expect(bytes.length).toBeLessThan(2000);

        return [200, { data: { progress: 42 } }];
      });

      const result = await uploadChunk('upload-1', 2, 'a.dcm', 5, chunk);

      expect(result).toEqual({ progress: 42 });
      expect(ensureFreshToken).toHaveBeenCalledTimes(1);
      expect(mock.history.post).toHaveLength(1);
    });

    it('on a 401, calls ensureFreshToken again and retries immediately (no backoff wait)', async () => {
      // The shared `api` instance (src/api/axios.ts) already has its own response
      // interceptor that transparently refreshes the token and retries once on a
      // 401, before uploadChunk's own catch ever sees an error. To exercise
      // uploadChunk's OWN 401-retry branch deterministically (e.g. a session that's
      // truly invalid, where even the refreshed token still gets a 401), the
      // interceptor's refresh call is mocked to succeed instantly, and the upload
      // endpoint is made to persistently 401 so the interceptor's one internal
      // retry also fails and re-throws up to uploadChunk.
      const refreshSpy = vi.spyOn(axios, 'post').mockResolvedValue({ data: { accessToken: 'fresh-token' } });
      mock.onPost('/studies/chunk/upload').reply(401, { message: 'Unauthorized' });

      try {
        await expect(uploadChunk('upload-1', 0, 'a.dcm', 5, chunk, 1)).rejects.toMatchObject({
          response: { status: 401 },
        });

        // Each of the 2 uploadChunk attempts is a fresh request, so the interceptor
        // retries internally once per attempt (2 upload calls per attempt = 4 total),
        // and refreshes the token once per attempt (2 refresh calls total).
        expect(mock.history.post).toHaveLength(4);
        expect(refreshSpy).toHaveBeenCalledTimes(2);
        // Once at the top of each of the 2 attempts, plus once extra in uploadChunk's
        // own 401 catch handler after attempt 0's underlying request finally fails.
        expect(ensureFreshToken).toHaveBeenCalledTimes(3);
      } finally {
        refreshSpy.mockRestore();
        setAccessToken(null);
      }
    });

    it('backs off with an exponential delay on a network error, then succeeds', async () => {
      const setTimeoutSpy = spyOnBackoffTimers();
      // First attempt: a genuine network error (no response), so isRetryable is true.
      mock.onPost('/studies/chunk/upload').networkErrorOnce();
      mock.onPost('/studies/chunk/upload').reply(200, { data: { progress: 5 } });

      const result = await uploadChunk('upload-1', 0, 'a.dcm', 5, chunk, 3);

      expect(result).toEqual({ progress: 5 });
      // 1000 * 2^0 for the single backoff between attempt 0 and attempt 1.
      expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 1000);
      // ensureFreshToken is still called once per attempt (no extra call for network errors, unlike 401).
      expect(ensureFreshToken).toHaveBeenCalledTimes(2);

      setTimeoutSpy.mockRestore();
    });

    it('gives up after maxRetries network errors and throws the last error', async () => {
      const setTimeoutSpy = spyOnBackoffTimers();
      mock.onPost('/studies/chunk/upload').networkError();

      await expect(uploadChunk('upload-1', 0, 'a.dcm', 5, chunk, 1)).rejects.toThrow();

      expect(mock.history.post).toHaveLength(2); // attempt 0 + attempt 1 (maxRetries = 1)
      expect(ensureFreshToken).toHaveBeenCalledTimes(2);
      // Only one backoff wait happens: attempt 1 is the last (maxRetries = 1), so it
      // fails straight through without scheduling another.
      expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
      expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 1000);

      setTimeoutSpy.mockRestore();
    });

    it('throws immediately on a non-retryable 4xx validation error, without retrying', async () => {
      mock.onPost('/studies/chunk/upload').reply(422, { message: 'Invalid chunk index' });

      await expect(uploadChunk('upload-1', 0, 'a.dcm', 5, chunk, 3)).rejects.toMatchObject({
        response: { status: 422 },
      });

      expect(mock.history.post).toHaveLength(1);
      expect(ensureFreshToken).toHaveBeenCalledTimes(1);
    });
  });

  describe('getStudies / getCenterStudies (inline list unwrapping)', () => {
    it('passes through a full { data, meta } envelope as-is', async () => {
      mock.onGet('/studies').reply(200, {
        data: [{ id: 's1' }],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });

      const result = await getStudies();

      expect(result).toEqual({
        data: [{ id: 's1' }],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
    });

    it('synthesizes meta from data.length when meta is missing', async () => {
      mock.onGet('/studies').reply(200, { data: [{ id: 's1' }, { id: 's2' }] });

      const result = await getStudies();

      expect(result).toEqual({
        data: [{ id: 's1' }, { id: 's2' }],
        meta: { total: 2, page: 1, limit: 2, totalPages: 1 },
      });
    });

    it('falls back to an empty list when response.data.data is not an array (e.g. a bare array response)', async () => {
      // Unlike some other API modules' unwrap helpers, getStudies does NOT
      // special-case a bare top-level array — it only ever reads
      // response.data.data, so a bare array response degrades to an empty list.
      mock.onGet('/studies').reply(200, [{ id: 's1' }]);

      const result = await getStudies();

      expect(result).toEqual({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 1 } });
    });

    it('forwards filters as query params', async () => {
      mock.onGet('/studies').reply((config) => {
        expect(config.params).toEqual({ status: 'PENDING', modality: 'CT', page: 2, limit: 10 });
        return [200, { data: [] }];
      });

      await getStudies({ status: 'PENDING', modality: 'CT', page: 2, limit: 10 });
    });

    it('getCenterStudies hits the per-center endpoint and forwards filters', async () => {
      mock.onGet('/studies/center/center-1').reply((config) => {
        expect(config.params).toEqual({ isUrgent: true });
        return [200, { data: [{ id: 's1' }], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } }];
      });

      const result = await getCenterStudies('center-1', { isUrgent: true });

      expect(result.data).toEqual([{ id: 's1' }]);
    });
  });

  describe('getStudyById / claimStudy / startStudy / updateStudy / deleteStudy', () => {
    it('getStudyById GETs the study and unwraps the envelope', async () => {
      mock.onGet('/studies/s1').reply(200, { data: { id: 's1', status: 'PENDING' } });

      const result = await getStudyById('s1');

      expect(result).toEqual({ id: 's1', status: 'PENDING' });
    });

    it('getStudyById returns a bare payload unchanged', async () => {
      mock.onGet('/studies/s1').reply(200, { id: 's1', status: 'PENDING' });

      const result = await getStudyById('s1');

      expect(result).toEqual({ id: 's1', status: 'PENDING' });
    });

    it('extractData returns exactly response.data.data, even when that value is null', async () => {
      // Characterizes a real edge case in extractData: it only checks *presence*
      // of a 'data' key, not truthiness, so `{ data: null }` unwraps to `null`
      // rather than falling back to the wrapper object.
      mock.onGet('/studies/s1').reply(200, { data: null });

      const result = await getStudyById('s1');

      expect(result).toBeNull();
    });

    it('claimStudy POSTs to the claim endpoint with no body', async () => {
      mock.onPost('/studies/s1/claim').reply((config) => {
        expect(config.data).toBeUndefined();
        return [200, { data: { id: 's1', status: 'CLAIMED' } }];
      });

      const result = await claimStudy('s1');

      expect(result).toEqual({ id: 's1', status: 'CLAIMED' });
    });

    it('startStudy POSTs to the start endpoint', async () => {
      mock.onPost('/studies/s1/start').reply(200, { data: { id: 's1', status: 'IN_PROGRESS' } });

      const result = await startStudy('s1');

      expect(result).toEqual({ id: 's1', status: 'IN_PROGRESS' });
    });

    it('updateStudy PATCHes the study with the partial payload', async () => {
      mock.onPatch('/studies/s1').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ isUrgent: true });
        expect(config.timeout).toBe(30000);
        return [200, { data: { id: 's1', isUrgent: true } }];
      });

      const result = await updateStudy('s1', { isUrgent: true });

      expect(result).toEqual({ id: 's1', isUrgent: true });
    });

    it('updateStudy PATCHes patientIdType and guardianRelationship', async () => {
      mock.onPatch('/studies/s1').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({
          patientIdType: 'GUARDIAN_ID',
          guardianRelationship: 'mother',
        });
        return [200, { data: { id: 's1', patientIdType: 'GUARDIAN_ID', guardianRelationship: 'mother' } }];
      });

      const result = await updateStudy('s1', { patientIdType: 'GUARDIAN_ID', guardianRelationship: 'mother' });

      expect(result).toEqual({ id: 's1', patientIdType: 'GUARDIAN_ID', guardianRelationship: 'mother' });
    });

    it('deleteStudy DELETEs the study', async () => {
      mock.onDelete('/studies/s1').reply(204);

      await expect(deleteStudy('s1')).resolves.toBeUndefined();
      expect(mock.history.delete).toHaveLength(1);
    });

    it('cancelStudy POSTs the reason and unwraps the cancelled study', async () => {
      mock.onPost('/studies/s1/cancel').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ reason: 'duplicate upload' });
        return [200, { data: { id: 's1', status: 'CANCELLED' } }];
      });

      const result = await cancelStudy('s1', 'duplicate upload');

      expect(result).toEqual({ id: 's1', status: 'CANCELLED' });
    });
  });

  describe('viewer/DICOM token endpoints', () => {
    it('getStudyDicomToken GETs the token endpoint and unwraps it', async () => {
      mock.onGet('/dicom/token/study/s1').reply(200, {
        data: { studyInstanceUID: '1.2.3', viewerUrl: 'v', configUrl: 'c', iframeViewerUrl: 'iv', viewerToken: 'vt' },
      });

      const result = await getStudyDicomToken('s1');

      expect(result).toMatchObject({ viewerToken: 'vt' });
      expect(result).not.toHaveProperty('accessToken');
    });

    it('requests a one-time Weasis launch link by Study Instance UID', async () => {
      mock.onGet('/dicom/weasis/launch-link').reply((config) => {
        expect(config.params).toEqual({ studyInstanceUid: '1.2.3' });
        return [200, {
          data: {
            launchUrl: 'weasis://?%24dicom%3Aget',
            expiresAt: '2026-10-14T12:00:00.000Z',
          },
        }];
      });

      await expect(getWeasisLaunchLink('1.2.3')).resolves.toEqual({
        launchUrl: 'weasis://?%24dicom%3Aget',
        expiresAt: '2026-10-14T12:00:00.000Z',
      });
    });

    it('getViewerQrUrl GETs the viewer-qr endpoint and returns the .url field', async () => {
      mock.onGet('/studies/s1/viewer-qr').reply(200, { data: { url: 'https://example.com/qr' } });

      const result = await getViewerQrUrl('s1');

      expect(result).toBe('https://example.com/qr');
    });

    it('downloadStudyForDesktopViewer fetches the ZIP as a blob and saves it via an anchor click', async () => {
      const zipBlob = new Blob(['fake zip bytes'], { type: 'application/zip' });
      mock.onGet('/dicom/s1/download-info').networkError();
      mock.onGet('/dicom/s1/download').reply((config) => {
        expect(config.responseType).toBe('blob');
        return [200, zipBlob];
      });
      const createObjectURL = vi.fn().mockReturnValue('blob:mock-url');
      const revokeObjectURL = vi.fn();
      vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL });
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      await downloadStudyForDesktopViewer('s1', 'uid-1');

      expect(createObjectURL).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');

      clickSpy.mockRestore();
      vi.unstubAllGlobals();
    });

    it('downloadStudyForDesktopViewer reports progress against the estimated total, capped at 99% until done', async () => {
      const zipBlob = new Blob(['fake zip bytes'], { type: 'application/zip' });
      mock.onGet('/dicom/s1/download-info').reply(200, { data: { instanceCount: 2, estimatedTotalBytes: 1000 } });
      mock.onGet('/dicom/s1/download').reply((config) => {
        config.onDownloadProgress?.({ loaded: 990, total: undefined } as unknown as AxiosProgressEvent);
        return [200, zipBlob];
      });
      vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn().mockReturnValue('blob:mock-url'), revokeObjectURL: vi.fn() });
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
      const onProgress = vi.fn();

      await downloadStudyForDesktopViewer('s1', 'uid-1', onProgress);

      expect(onProgress).toHaveBeenCalledWith(99);
      expect(onProgress).toHaveBeenLastCalledWith(100);

      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    it('downloadStudyForDesktopViewer rejects with a cancel error when the signal is aborted', async () => {
      mock.onGet('/dicom/s1/download-info').reply(200, { data: { instanceCount: 1, estimatedTotalBytes: 1000 } });
      mock.onGet('/dicom/s1/download').reply(200, new Blob(['zip']));
      const controller = new AbortController();
      controller.abort();

      const promise = downloadStudyForDesktopViewer('s1', 'uid-1', undefined, controller.signal);

      await expect(promise).rejects.toSatisfy((err: unknown) => axios.isCancel(err));
    });
  });

  describe('release workflow', () => {
    it('getPendingRelease sends default page/limit params and reads data + meta from the single-enveloped response', async () => {
      // The backend's TransformInterceptor wraps the service's { data, meta }
      // result as { data: [...], meta: {...} } — ONE level, not a double
      // { data: { data, meta } } wrap. A prior bug had the service return a
      // flat { data, total, page, limit } instead of { data, meta }, which
      // the interceptor's generic passthrough silently reduced to just
      // { data: [...] } (total/page/limit have no home in the envelope),
      // crashing PendingReleaseList.tsx on an undefined `items`.
      mock.onGet('/studies/pending-release').reply((config) => {
        expect(config.params).toEqual({ page: 1, limit: 20 });
        return [200, { data: [{ studyId: 's1' }], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } }];
      });

      const result = await getPendingRelease();

      expect(result).toEqual({ data: [{ studyId: 's1' }], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } });
    });

    it('getPendingRelease forwards custom page/limit', async () => {
      mock.onGet('/studies/pending-release').reply((config) => {
        expect(config.params).toEqual({ page: 3, limit: 5 });
        return [200, { data: [], meta: { total: 0, page: 3, limit: 5, totalPages: 0 } }];
      });

      await getPendingRelease(3, 5);
    });

    it('getPendingRelease falls back to a derived meta when the backend omits it', async () => {
      mock.onGet('/studies/pending-release').reply(200, { data: [{ studyId: 's1' }] });

      const result = await getPendingRelease();

      expect(result).toEqual({ data: [{ studyId: 's1' }], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } });
    });

    it('getReleaseStatus GETs the release endpoint', async () => {
      mock.onGet('/studies/s1/release').reply(200, { data: { status: 'PENDING_RELEASE' } });

      const result = await getReleaseStatus('s1');

      expect(result).toEqual({ status: 'PENDING_RELEASE' });
    });

    it('captureConsent POSTs to the consent endpoint with no body', async () => {
      mock.onPost('/studies/s1/consent').reply((config) => {
        expect(config.data).toBeUndefined();
        return [200, { data: { status: 'CONSENTED' } }];
      });

      const result = await captureConsent('s1');

      expect(result).toEqual({ status: 'CONSENTED' });
    });

    it('releaseStudy POSTs consentConfirmed in the body', async () => {
      mock.onPost('/studies/s1/release').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ consentConfirmed: true });
        return [200, { data: { status: 'RELEASED' } }];
      });

      const result = await releaseStudy('s1', true);

      expect(result).toEqual({ status: 'RELEASED' });
    });

    it('bulkReleaseStudies POSTs the id list and consent flag, and unwraps the per-study results', async () => {
      mock.onPost('/studies/release/bulk').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ studyIds: ['s1', 's2'], consentConfirmed: true });
        return [200, { data: [{ id: 's1', success: true }, { id: 's2', success: false, error: 'no consent' }] }];
      });

      const result = await bulkReleaseStudies(['s1', 's2'], true);

      expect(result).toEqual([{ id: 's1', success: true }, { id: 's2', success: false, error: 'no consent' }]);
    });

    it('revokeRelease POSTs the reason in the body', async () => {
      mock.onPost('/studies/s1/revoke').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ reason: 'Wrong patient' });
        return [200, { data: { status: 'REVOKED' } }];
      });

      const result = await revokeRelease('s1', 'Wrong patient');

      expect(result).toEqual({ status: 'REVOKED' });
    });
  });
});
