import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import { getAppStats, getCentersReport } from './admin';

describe('admin api', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('getAppStats', () => {
    it('requests the app-stats endpoint with no query string when no dates are given', async () => {
      mock.onGet('/admin/reports/app-stats?').reply(200, {
        data: {
          studies: { total: 10, completed: 5, pending: 5 },
          radiologists: { total: 3, verified: 2 },
          centers: { total: 1 },
          revenue: { total: 1000 },
          studiesByModality: [],
        },
      });

      const result = await getAppStats();

      expect(result.studies).toEqual({ total: 10, completed: 5, pending: 5 });
    });

    it('builds the query string with only fromDate when toDate is omitted', async () => {
      mock.onGet('/admin/reports/app-stats?fromDate=2026-01-01').reply(200, { data: {} });

      await getAppStats('2026-01-01');

      expect(mock.history.get[0].url).toBe('/admin/reports/app-stats?fromDate=2026-01-01');
    });

    it('builds the query string with both fromDate and toDate', async () => {
      mock.onGet('/admin/reports/app-stats?fromDate=2026-01-01&toDate=2026-01-31').reply(200, { data: {} });

      await getAppStats('2026-01-01', '2026-01-31');

      expect(mock.history.get[0].url).toBe(
        '/admin/reports/app-stats?fromDate=2026-01-01&toDate=2026-01-31',
      );
    });

    it('unwraps a bare (non-enveloped) response', async () => {
      const stats = {
        studies: { total: 1, completed: 1, pending: 0 },
        radiologists: { total: 1, verified: 1 },
        centers: { total: 1 },
        revenue: { total: 100 },
        studiesByModality: [{ modality: 'CT', count: 1 }],
      };
      mock.onGet('/admin/reports/app-stats?').reply(200, stats);

      const result = await getAppStats();

      expect(result).toEqual(stats);
    });
  });

  describe('getCentersReport', () => {
    it('GETs the centers report and unwraps a { data } envelope', async () => {
      const centers = [{ id: 'c1', name: 'Center One', totalStudies: 5, completedStudies: 3, pendingStudies: 2 }];
      mock.onGet('/admin/reports/centers').reply(200, { data: centers });

      const result = await getCentersReport();

      expect(result).toEqual(centers);
    });

    it('passes through a bare array response unchanged', async () => {
      const centers = [{ id: 'c2', name: 'Center Two', totalStudies: 1, completedStudies: 1, pendingStudies: 0 }];
      mock.onGet('/admin/reports/centers').reply(200, centers);

      const result = await getCentersReport();

      expect(result).toEqual(centers);
    });

    it('passes through a { centers: [...] } shape unchanged (no special-casing for it)', async () => {
      const payload = { centers: [{ id: 'c3', name: 'Center Three', totalStudies: 0, completedStudies: 0, pendingStudies: 0 }] };
      mock.onGet('/admin/reports/centers').reply(200, payload);

      const result = await getCentersReport();

      // There's no `data` key here, so the unwrap logic (`response.data?.data ?? response.data`)
      // falls through to returning the whole payload as-is.
      expect(result).toEqual(payload);
    });
  });
});
