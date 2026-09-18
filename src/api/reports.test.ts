import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import {
  createReport,
  createRegistrarReport,
  getStudyReports,
  getReportById,
  updateReport,
  submitReport,
  getConsultUrl,
  getReports,
  getCenterRadiologistOptions,
  approveReport,
  archiveReport,
  unarchiveReport,
  requestSecondOpinion,
  getAvailableSecondOpinions,
  getMySecondOpinions,
  getCenterSecondOpinions,
  respondToSecondOpinion,
  startSecondOpinion,
  submitSecondOpinion,
  provideSecondOpinionFeedback,
  cancelSecondOpinion,
  listMyTemplates,
  createMyTemplate,
  updateMyTemplate,
  deleteMyTemplate,
} from './reports';

describe('reports api', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('report CRUD', () => {
    it('createReport POSTs the payload and unwraps a { data } envelope', async () => {
      mock.onPost('/reports').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ studyId: 'study-1', content: 'Findings...' });
        return [201, { data: { id: 'report-1', studyId: 'study-1', content: 'Findings...' } }];
      });

      const result = await createReport({ studyId: 'study-1', content: 'Findings...' });

      expect(result).toEqual({ id: 'report-1', studyId: 'study-1', content: 'Findings...' });
    });

    it('createReport returns a bare (un-enveloped) response as-is', async () => {
      mock.onPost('/reports').reply(201, { id: 'report-1', studyId: 'study-1' });

      const result = await createReport({ studyId: 'study-1', content: 'x' });

      expect(result).toEqual({ id: 'report-1', studyId: 'study-1' });
    });

    it('createRegistrarReport POSTs to the registrar endpoint', async () => {
      mock.onPost('/reports/registrar').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ studyId: 'study-2', content: 'Draft' });
        return [201, { data: { id: 'report-2', status: 'PENDING_APPROVAL' } }];
      });

      const result = await createRegistrarReport({ studyId: 'study-2', content: 'Draft' });

      expect(result).toEqual({ id: 'report-2', status: 'PENDING_APPROVAL' });
    });

    it('getStudyReports GETs reports by studyId and unwraps the envelope', async () => {
      mock.onGet('/reports/study/study-1').reply(200, { data: [{ id: 'report-1' }] });

      const result = await getStudyReports('study-1');

      expect(result).toEqual([{ id: 'report-1' }]);
    });

    it('getStudyReports handles a bare array response (no envelope)', async () => {
      mock.onGet('/reports/study/study-1').reply(200, [{ id: 'report-1' }]);

      const result = await getStudyReports('study-1');

      expect(result).toEqual([{ id: 'report-1' }]);
    });

    it('getReportById GETs the report by id and unwraps the envelope', async () => {
      mock.onGet('/reports/report-1').reply(200, { data: { id: 'report-1', content: 'x' } });

      const result = await getReportById('report-1');

      expect(result).toEqual({ id: 'report-1', content: 'x' });
    });

    it('updateReport PATCHes the report by id with the given fields', async () => {
      mock.onPatch('/reports/report-1').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ status: 'FINAL', impression: 'No acute findings' });
        return [200, { data: { id: 'report-1', status: 'FINAL', impression: 'No acute findings' } }];
      });

      const result = await updateReport('report-1', { status: 'FINAL', impression: 'No acute findings' });

      expect(result).toEqual({ id: 'report-1', status: 'FINAL', impression: 'No acute findings' });
    });

    it('submitReport POSTs to the submit endpoint with no body', async () => {
      mock.onPost('/reports/report-1/submit').reply((config) => {
        expect(config.data).toBeUndefined();
        return [200, { data: { id: 'report-1', status: 'SUBMITTED' } }];
      });

      const result = await submitReport('report-1');

      expect(result).toEqual({ id: 'report-1', status: 'SUBMITTED' });
    });
  });

  describe('getConsultUrl', () => {
    it('GETs the consult url by reportId and returns the unwrapped url', async () => {
      mock.onGet('/doctor-consult/url/report-1').reply(200, { data: { url: 'https://consult.example/room/1' } });

      const result = await getConsultUrl('report-1');

      expect(result).toBe('https://consult.example/room/1');
    });

    it('handles a bare (non-enveloped) { url } response', async () => {
      mock.onGet('/doctor-consult/url/report-1').reply(200, { url: 'https://consult.example/room/2' });

      const result = await getConsultUrl('report-1');

      expect(result).toBe('https://consult.example/room/2');
    });
  });

  describe('getReports (list with server-side pagination)', () => {
    it('GETs the given endpoint and forwards filter params, translating archived to a string', async () => {
      mock.onGet('/reports/my').reply((config) => {
        expect(config.params).toEqual({ status: 'FINAL', page: 2, limit: 10, archived: 'true' });
        return [200, { data: [{ id: 'r1' }], meta: { total: 1, page: 2, limit: 10, totalPages: 1 } }];
      });

      const result = await getReports('/reports/my', { status: 'FINAL', page: 2, limit: 10, archived: true });

      expect(result).toEqual({ data: [{ id: 'r1' }], meta: { total: 1, page: 2, limit: 10, totalPages: 1 } });
    });

    it('omits archived from params when not truthy', async () => {
      mock.onGet('/reports/center').reply((config) => {
        expect(config.params).toEqual({ modality: 'CT' });
        return [200, { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 1 } }];
      });

      await getReports('/reports/center', { modality: 'CT' });
    });

    it('falls back to an empty array and synthesized meta on an unrecognized shape', async () => {
      mock.onGet('/reports').reply(200, { unexpected: 'shape' });

      const result = await getReports('/reports', {});

      expect(result).toEqual({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 1 } });
    });

    it('synthesizes limit from the data length when meta is missing and data is non-empty', async () => {
      mock.onGet('/reports').reply(200, { data: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] });

      const result = await getReports('/reports', {});

      expect(result).toEqual({
        data: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
        meta: { total: 3, page: 1, limit: 3, totalPages: 1 },
      });
    });
  });

  describe('getCenterRadiologistOptions', () => {
    it('GETs the center radiologists filter endpoint and unwraps the envelope', async () => {
      mock.onGet('/reports/center/radiologists').reply(200, {
        data: [{ id: 'rad-1', name: 'Dr. A' }],
      });

      const result = await getCenterRadiologistOptions();

      expect(result).toEqual([{ id: 'rad-1', name: 'Dr. A' }]);
    });
  });

  describe('report status transitions', () => {
    it('approveReport POSTs to the approve endpoint', async () => {
      mock.onPost('/reports/report-1/approve').reply(200, { data: { id: 'report-1', status: 'APPROVED' } });

      const result = await approveReport('report-1');

      expect(result).toEqual({ id: 'report-1', status: 'APPROVED' });
    });

    it('archiveReport POSTs to the archive endpoint', async () => {
      mock.onPost('/reports/report-1/archive').reply(200, { data: { id: 'report-1', archived: true } });

      const result = await archiveReport('report-1');

      expect(result).toEqual({ id: 'report-1', archived: true });
    });

    it('unarchiveReport POSTs to the unarchive endpoint', async () => {
      mock.onPost('/reports/report-1/unarchive').reply(200, { data: { id: 'report-1', archived: false } });

      const result = await unarchiveReport('report-1');

      expect(result).toEqual({ id: 'report-1', archived: false });
    });
  });

  describe('second opinions', () => {
    it('requestSecondOpinion POSTs the request payload', async () => {
      mock.onPost('/second-opinion/request').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({
          studyId: 'study-1',
          reason: 'Need a second read',
          priority: 'URGENT',
        });
        return [201, { data: { id: 'so-1' } }];
      });

      const result = await requestSecondOpinion({
        studyId: 'study-1',
        reason: 'Need a second read',
        priority: 'URGENT',
      });

      expect(result).toEqual({ id: 'so-1' });
    });

    it('getAvailableSecondOpinions GETs the available endpoint and unwraps the array', async () => {
      mock.onGet('/second-opinion/available').reply(200, { data: [{ id: 'so-1' }] });

      const result = await getAvailableSecondOpinions();

      expect(result).toEqual([{ id: 'so-1' }]);
    });

    it('getAvailableSecondOpinions falls back to [] when the response has no usable data', async () => {
      mock.onGet('/second-opinion/available').reply(200, null);

      const result = await getAvailableSecondOpinions();

      expect(result).toEqual([]);
    });

    it('getMySecondOpinions forwards filters and unwraps a { data, meta } envelope', async () => {
      mock.onGet('/second-opinion/my-opinions').reply((config) => {
        expect(config.params).toEqual({ status: 'PENDING', page: 1 });
        return [200, { data: [{ id: 'so-2' }], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } }];
      });

      const result = await getMySecondOpinions({ status: 'PENDING', page: 1 });

      expect(result).toEqual({ data: [{ id: 'so-2' }], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } });
    });

    it('getMySecondOpinions falls back to an empty list on an unrecognized shape', async () => {
      mock.onGet('/second-opinion/my-opinions').reply(200, { unexpected: true });

      const result = await getMySecondOpinions();

      expect(result).toEqual({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 1 } });
    });

    it('getCenterSecondOpinions forwards filters and unwraps a { data, meta } envelope', async () => {
      mock.onGet('/second-opinion/center').reply((config) => {
        expect(config.params).toEqual({ centerId: 'center-1' });
        return [200, { data: [{ id: 'so-3' }], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } }];
      });

      const result = await getCenterSecondOpinions({ centerId: 'center-1' });

      expect(result).toEqual({ data: [{ id: 'so-3' }], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } });
    });

    it('respondToSecondOpinion POSTs the accept/decline decision', async () => {
      mock.onPost('/second-opinion/so-1/respond').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ accept: true, counterOffer: 300 });
        return [200, { data: { id: 'so-1', status: 'ACCEPTED' } }];
      });

      const result = await respondToSecondOpinion('so-1', { accept: true, counterOffer: 300 });

      expect(result).toEqual({ id: 'so-1', status: 'ACCEPTED' });
    });

    it('startSecondOpinion PATCHes the start endpoint with no body', async () => {
      mock.onPatch('/second-opinion/so-1/start').reply((config) => {
        expect(config.data).toBeUndefined();
        return [200, { data: { id: 'so-1', status: 'IN_PROGRESS' } }];
      });

      const result = await startSecondOpinion('so-1');

      expect(result).toEqual({ id: 'so-1', status: 'IN_PROGRESS' });
    });

    it('submitSecondOpinion POSTs the opinion content', async () => {
      mock.onPost('/second-opinion/so-1/submit').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ content: 'My opinion', confidenceLevel: 4 });
        return [200, { data: { id: 'so-1', status: 'COMPLETED' } }];
      });

      const result = await submitSecondOpinion('so-1', { content: 'My opinion', confidenceLevel: 4 });

      expect(result).toEqual({ id: 'so-1', status: 'COMPLETED' });
    });

    it('provideSecondOpinionFeedback POSTs the rating and feedback', async () => {
      mock.onPost('/second-opinion/so-1/feedback').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ rating: 5, feedback: 'Great insight' });
        return [200, { data: { id: 'so-1', rating: 5 } }];
      });

      const result = await provideSecondOpinionFeedback('so-1', { rating: 5, feedback: 'Great insight' });

      expect(result).toEqual({ id: 'so-1', rating: 5 });
    });

    it('cancelSecondOpinion PATCHes the cancel endpoint with no body', async () => {
      mock.onPatch('/second-opinion/so-1/cancel').reply((config) => {
        expect(config.data).toBeUndefined();
        return [200, { data: { id: 'so-1', status: 'CANCELLED' } }];
      });

      const result = await cancelSecondOpinion('so-1');

      expect(result).toEqual({ id: 'so-1', status: 'CANCELLED' });
    });
  });

  describe('saved report templates', () => {
    it('listMyTemplates GETs the templates endpoint and unwraps the array', async () => {
      mock.onGet('/report-templates').reply(200, { data: [{ id: 'tpl-1', title: 'Chest CT normal' }] });

      const result = await listMyTemplates();

      expect(result).toEqual([{ id: 'tpl-1', title: 'Chest CT normal' }]);
    });

    it('listMyTemplates falls back to [] when the response has no usable data', async () => {
      mock.onGet('/report-templates').reply(200, null);

      const result = await listMyTemplates();

      expect(result).toEqual([]);
    });

    it('createMyTemplate POSTs the template payload', async () => {
      mock.onPost('/report-templates').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ title: 'Chest CT normal', modality: 'CT' });
        return [201, { data: { id: 'tpl-1', title: 'Chest CT normal', modality: 'CT' } }];
      });

      const result = await createMyTemplate({ title: 'Chest CT normal', modality: 'CT' });

      expect(result).toEqual({ id: 'tpl-1', title: 'Chest CT normal', modality: 'CT' });
    });

    it('updateMyTemplate PATCHes the template by id', async () => {
      mock.onPatch('/report-templates/tpl-1').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ isDefault: true });
        return [200, { data: { id: 'tpl-1', isDefault: true } }];
      });

      const result = await updateMyTemplate('tpl-1', { isDefault: true });

      expect(result).toEqual({ id: 'tpl-1', isDefault: true });
    });

    it('deleteMyTemplate DELETEs the template by id and resolves without a value', async () => {
      mock.onDelete('/report-templates/tpl-1').reply(200, { success: true });

      const result = await deleteMyTemplate('tpl-1');

      expect(result).toBeUndefined();
    });
  });
});
