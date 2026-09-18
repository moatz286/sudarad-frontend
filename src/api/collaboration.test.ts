import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import {
  getStudyConsultations,
  getAvailableConsultants,
  requestConsultation,
  respondToConsultation,
  getMyConsultations,
  resolveConsultation,
  rateConsultation,
  type Consultation,
} from './collaboration';

const consultation: Consultation = {
  id: 'c1',
  studyId: 'study-1',
  isResolved: false,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('collaboration api', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('extract (response unwrapping)', () => {
    it('getStudyConsultations unwraps a { data } envelope', async () => {
      mock.onGet('/collaboration/consultations/study/study-1').reply(200, { data: [consultation] });

      const result = await getStudyConsultations('study-1');

      expect(result).toEqual([consultation]);
    });

    it('getStudyConsultations returns the bare payload when there is no data wrapper', async () => {
      mock.onGet('/collaboration/consultations/study/study-1').reply(200, [consultation]);

      const result = await getStudyConsultations('study-1');

      expect(result).toEqual([consultation]);
    });

    it('returns a bare array as-is even though it is an object-like value with no "data" key', async () => {
      mock.onGet('/collaboration/consultations/study/study-1').reply(200, []);

      const result = await getStudyConsultations('study-1');

      expect(result).toEqual([]);
    });
  });

  it('getStudyConsultations GETs /collaboration/consultations/study/:studyId', async () => {
    mock.onGet('/collaboration/consultations/study/study-1').reply(200, { data: [consultation] });

    await getStudyConsultations('study-1');

    expect(mock.history.get).toHaveLength(1);
    expect(mock.history.get[0].url).toBe('/collaboration/consultations/study/study-1');
  });

  it('getAvailableConsultants GETs /collaboration/consultants/available and unwraps { data }', async () => {
    mock.onGet('/collaboration/consultants/available').reply(200, { data: [{ id: 'rad-1' }] });

    const result = await getAvailableConsultants();

    expect(result).toEqual([{ id: 'rad-1' }]);
  });

  it('requestConsultation POSTs the request body and unwraps the created consultation', async () => {
    mock.onPost('/collaboration/consultations').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({
        studyId: 'study-1',
        consultingRadiologistId: 'rad-2',
        message: 'What do you think of this lesion?',
      });
      return [201, { data: consultation }];
    });

    const result = await requestConsultation({
      studyId: 'study-1',
      consultingRadiologistId: 'rad-2',
      message: 'What do you think of this lesion?',
    });

    expect(result).toEqual(consultation);
  });

  it('respondToConsultation PATCHes the respond endpoint with the response body', async () => {
    mock.onPatch('/collaboration/consultations/c1/respond').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ response: 'Looks benign', isResolved: true });
      return [200, { data: { ...consultation, response: 'Looks benign', isResolved: true } }];
    });

    const result = await respondToConsultation('c1', { response: 'Looks benign', isResolved: true });

    expect(result).toMatchObject({ response: 'Looks benign', isResolved: true });
  });

  it('respondToConsultation omits isResolved when not provided', async () => {
    mock.onPatch('/collaboration/consultations/c1/respond').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ response: 'Looks benign' });
      return [200, { data: consultation }];
    });

    await respondToConsultation('c1', { response: 'Looks benign' });
  });

  describe('getMyConsultations', () => {
    it('GETs /collaboration/consultations with no params by default', async () => {
      mock.onGet('/collaboration/consultations').reply((config) => {
        expect(config.params).toBeUndefined();
        return [200, { data: [consultation] }];
      });

      const result = await getMyConsultations();

      expect(result).toEqual([consultation]);
    });

    it('forwards the "as" filter param', async () => {
      mock.onGet('/collaboration/consultations').reply((config) => {
        expect(config.params).toEqual({ as: 'requester' });
        return [200, { data: [] }];
      });

      await getMyConsultations({ as: 'requester' });
    });
  });

  it('resolveConsultation PATCHes the resolve endpoint with no body', async () => {
    mock.onPatch('/collaboration/consultations/c1/resolve').reply((config) => {
      expect(config.data).toBeUndefined();
      return [200, { data: { ...consultation, isResolved: true } }];
    });

    const result = await resolveConsultation('c1');

    expect(result.isResolved).toBe(true);
  });

  it('rateConsultation PATCHes the rate endpoint with the rating', async () => {
    mock.onPatch('/collaboration/consultations/c1/rate').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ rating: 5 });
      return [200, { data: { ...consultation, consultationRating: 5 } }];
    });

    const result = await rateConsultation('c1', 5);

    expect(result.consultationRating).toBe(5);
  });
});
