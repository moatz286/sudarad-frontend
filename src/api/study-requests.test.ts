import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import {
  createStudyRequest,
  scanReceipt,
  getStudyRequests,
  getStudyRequestById,
  cancelStudyRequest,
} from './study-requests';
import type { StudyRequest } from '../types';

const studyRequest: StudyRequest = {
  id: 'sr-1',
  centerId: 'center-1',
  center: { id: 'center-1', name: 'Test Center' },
  createdById: 'u1',
  createdBy: { id: 'u1', firstName: 'Ada', lastName: 'Lovelace' },
  patientName: 'John Doe',
  modality: 'CT',
  clinicalData: 'History of headaches',
  clinicalQuestion: 'Rule out mass',
  status: 'PENDING',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('study-requests api', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('createStudyRequest', () => {
    const receiptFile = new File(['rcpt'], 'receipt.jpg', { type: 'image/jpeg' });

    it('POSTs a FormData body with the plain fields and unwraps the created request', async () => {
      mock.onPost('/study-requests').reply((config) => {
        expect(config.data).toBeInstanceOf(FormData);
        const fd = config.data as FormData;
        expect(fd.get('patientName')).toBe('John Doe');
        expect(fd.get('modality')).toBe('CT');
        expect(fd.get('clinicalData')).toBe('History of headaches');
        expect(fd.get('clinicalQuestion')).toBe('Rule out mass');
        expect(fd.has('requestImage')).toBe(false);
        expect(fd.has('patientDoc')).toBe(false);
        expect(fd.get('receipt')).toBe(receiptFile);
        expect(fd.get('price')).toBe('350000');
        return [201, { data: studyRequest }];
      });

      const result = await createStudyRequest({
        patientName: 'John Doe',
        modality: 'CT',
        clinicalData: 'History of headaches',
        clinicalQuestion: 'Rule out mass',
        price: 350000,
      }, receiptFile);

      expect(result).toEqual(studyRequest);
    });

    it('omits undefined/null optional fields rather than sending the string "undefined"', async () => {
      mock.onPost('/study-requests').reply((config) => {
        const fd = config.data as FormData;
        expect(fd.has('patientId')).toBe(false);
        expect(fd.has('patientAge')).toBe(false);
        expect(fd.has('notes')).toBe(false);
        return [201, { data: studyRequest }];
      });

      await createStudyRequest({
        patientName: 'John Doe',
        patientId: undefined,
        patientAge: undefined,
        modality: 'CT',
        clinicalData: 'History of headaches',
        clinicalQuestion: 'Rule out mass',
        price: 350000,
        notes: undefined,
      }, receiptFile);
    });

    it('stringifies numeric fields and appends optional file attachments under their field names', async () => {
      const imageFile = new File(['img'], 'reference.png', { type: 'image/png' });
      const patientDocFile = new File(['doc'], 'referral.pdf', { type: 'application/pdf' });

      mock.onPost('/study-requests').reply((config) => {
        const fd = config.data as FormData;
        expect(fd.get('patientAge')).toBe('34');
        expect(fd.get('requestImage')).toBe(imageFile);
        expect(fd.get('patientDoc')).toBe(patientDocFile);
        expect(fd.get('receipt')).toBe(receiptFile);
        return [201, { data: studyRequest }];
      });

      await createStudyRequest(
        {
          patientName: 'John Doe',
          patientAge: 34,
          modality: 'CT',
          clinicalData: 'History of headaches',
          clinicalQuestion: 'Rule out mass',
          price: 350000,
        },
        receiptFile,
        imageFile,
        patientDocFile,
      );
    });

    it('includes patientIdType and guardianRelationship when provided', async () => {
      mock.onPost('/study-requests').reply((config) => {
        const fd = config.data as FormData;
        expect(fd.get('patientIdType')).toBe('GUARDIAN_ID');
        expect(fd.get('guardianRelationship')).toBe('father');
        return [201, { data: studyRequest }];
      });

      await createStudyRequest({
        patientName: 'John Doe',
        modality: 'CT',
        clinicalData: 'History of headaches',
        clinicalQuestion: 'Rule out mass',
        price: 350000,
        patientIdType: 'GUARDIAN_ID',
        guardianRelationship: 'father',
      }, receiptFile);
    });

    it('omits patientIdType and guardianRelationship when not provided', async () => {
      mock.onPost('/study-requests').reply((config) => {
        const fd = config.data as FormData;
        expect(fd.has('patientIdType')).toBe(false);
        expect(fd.has('guardianRelationship')).toBe(false);
        return [201, { data: studyRequest }];
      });

      await createStudyRequest({
        patientName: 'John Doe',
        modality: 'CT',
        clinicalData: 'History of headaches',
        clinicalQuestion: 'Rule out mass',
        price: 350000,
      }, receiptFile);
    });
  });

  describe('scanReceipt', () => {
    it('POSTs the receipt as multipart field "receipt" and unwraps the scan', async () => {
      const receiptFile = new File(['rcpt'], 'receipt.jpg', { type: 'image/jpeg' });
      const scan = {
        dates: ['2026-10-02'],
        todayMatch: '2026-10-02',
        amountCandidates: [350000, 250000],
        suggestedAmount: 350000,
      };
      mock.onPost('/study-requests/receipt/scan').reply((config) => {
        expect(config.data).toBeInstanceOf(FormData);
        expect((config.data as FormData).get('receipt')).toBe(receiptFile);
        return [201, { data: scan }];
      });

      expect(await scanReceipt(receiptFile)).toEqual(scan);
    });

    it('propagates a rejection from the server', async () => {
      mock.onPost('/study-requests/receipt/scan').reply(400, { message: 'Receipt must be an image' });
      await expect(scanReceipt(new File(['x'], 'r.pdf'))).rejects.toBeDefined();
    });
  });

  describe('getStudyRequests', () => {
    it('GETs /study-requests with status/page/limit params and returns the server-provided meta as-is', async () => {
      mock.onGet('/study-requests').reply((config) => {
        expect(config.params).toEqual({ status: 'PENDING', page: 2, limit: 10 });
        return [
          200,
          { data: [studyRequest], meta: { total: 1, page: 2, limit: 10, totalPages: 1 } },
        ];
      });

      const result = await getStudyRequests('PENDING', 2, 10);

      expect(result).toEqual({
        data: [studyRequest],
        meta: { total: 1, page: 2, limit: 10, totalPages: 1 },
      });
    });

    it('defaults to page 1 and limit 20 with no status filter', async () => {
      mock.onGet('/study-requests').reply((config) => {
        expect(config.params).toEqual({ status: undefined, page: 1, limit: 20 });
        return [200, { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } }];
      });

      await getStudyRequests();
    });

    it('synthesizes meta from the array length when the response has no meta', async () => {
      mock.onGet('/study-requests').reply(200, [studyRequest, studyRequest]);

      const result = await getStudyRequests();

      expect(result.data).toEqual([studyRequest, studyRequest]);
      expect(result.meta).toEqual({ total: 2, page: 1, limit: 2, totalPages: 1 });
    });

    it('falls back to a limit of 20 when the synthesized meta would otherwise use a length of 0', async () => {
      mock.onGet('/study-requests').reply(200, []);

      const result = await getStudyRequests();

      expect(result.data).toEqual([]);
      expect(result.meta).toEqual({ total: 0, page: 1, limit: 20, totalPages: 1 });
    });
  });

  it('getStudyRequestById GETs /study-requests/:id and unwraps { data }', async () => {
    mock.onGet('/study-requests/sr-1').reply(200, { data: studyRequest });

    const result = await getStudyRequestById('sr-1');

    expect(result).toEqual(studyRequest);
  });

  it('cancelStudyRequest DELETEs /study-requests/:id and unwraps the cancelled request', async () => {
    mock.onDelete('/study-requests/sr-1').reply(200, { data: { ...studyRequest, status: 'CANCELLED' } });

    const result = await cancelStudyRequest('sr-1');

    expect(result.status).toBe('CANCELLED');
  });
});
