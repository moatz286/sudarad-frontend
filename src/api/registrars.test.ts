import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import {
  registrarApi,
  type RegistrarProfile,
  type SpecialistRegistrar,
  type RegistrarCase,
  type PendingApprovalReport,
} from './registrars';

const profile: RegistrarProfile = {
  id: 'reg-1',
  userId: 'u1',
  specialization: ['Chest'],
  user: { firstName: 'Reg', lastName: 'Istrar', email: 'reg@example.com' },
};

const specialistRegistrar: SpecialistRegistrar = {
  id: 'sr-1',
  registrarUserId: 'u1',
  isActive: true,
  registrar: profile,
};

const registrarCase: RegistrarCase = {
  id: 'case-1',
  studyId: 'study-1',
  registrarId: 'reg-1',
  specialistId: 'spec-1',
  study: { id: 'study-1', patientName: 'John Doe', modality: 'CT', status: 'PENDING', createdAt: '2026-01-01T00:00:00.000Z' },
};

const pendingReport: PendingApprovalReport = {
  id: 'report-1',
  content: 'Findings...',
};

describe('registrarApi', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('unwrap (response unwrapping)', () => {
    it('unwraps a { data } envelope', async () => {
      mock.onGet('/registrars/me').reply(200, { data: profile });

      const result = await registrarApi.getMyProfile();

      expect(result).toEqual(profile);
    });

    it('returns the bare payload when there is no data wrapper', async () => {
      mock.onGet('/registrars/me').reply(200, profile);

      const result = await registrarApi.getMyProfile();

      expect(result).toEqual(profile);
    });
  });

  it('getMyProfile GETs /registrars/me', async () => {
    mock.onGet('/registrars/me').reply(200, { data: profile });

    await registrarApi.getMyProfile();

    expect(mock.history.get[0].url).toBe('/registrars/me');
  });

  it('updateMyProfile PATCHes /registrars/me with the update payload', async () => {
    mock.onPatch('/registrars/me').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ phone: '12345', institution: 'General Hospital' });
      return [200, { data: { ...profile, phone: '12345', institution: 'General Hospital' } }];
    });

    const result = await registrarApi.updateMyProfile({ phone: '12345', institution: 'General Hospital' });

    expect(result).toMatchObject({ phone: '12345', institution: 'General Hospital' });
  });

  describe('getMyCases', () => {
    it('GETs /registrars/me/cases and unwraps { data }', async () => {
      mock.onGet('/registrars/me/cases').reply(200, { data: [registrarCase] });

      const result = await registrarApi.getMyCases();

      expect(result).toEqual([registrarCase]);
    });

    it('falls back to an empty array when the unwrapped value is nullish', async () => {
      mock.onGet('/registrars/me/cases').reply(200, { data: null });

      const result = await registrarApi.getMyCases();

      expect(result).toEqual([]);
    });
  });

  describe('getMyRegistrars', () => {
    it('GETs /registrars/teaching/my-registrars and unwraps { data }', async () => {
      mock.onGet('/registrars/teaching/my-registrars').reply(200, { data: [specialistRegistrar] });

      const result = await registrarApi.getMyRegistrars();

      expect(result).toEqual([specialistRegistrar]);
    });

    it('falls back to an empty array on a nullish unwrapped value', async () => {
      mock.onGet('/registrars/teaching/my-registrars').reply(200, { data: null });

      const result = await registrarApi.getMyRegistrars();

      expect(result).toEqual([]);
    });
  });

  it('addRegistrar POSTs the registrarUserId and optional revenue share', async () => {
    mock.onPost('/registrars/teaching/add').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ registrarUserId: 'u1', revenueSharePercent: 30 });
      return [201, { data: specialistRegistrar }];
    });

    const result = await registrarApi.addRegistrar('u1', 30);

    expect(result).toEqual(specialistRegistrar);
  });

  it('addRegistrar sends undefined revenueSharePercent when not provided', async () => {
    mock.onPost('/registrars/teaching/add').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ registrarUserId: 'u1' });
      return [201, { data: specialistRegistrar }];
    });

    await registrarApi.addRegistrar('u1');
  });

  it('updateRevenue PATCHes the new revenue share, allowing null to clear it', async () => {
    mock.onPatch('/registrars/teaching/revenue').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ registrarUserId: 'u1', revenueSharePercent: null });
      return [200, { data: { ...specialistRegistrar, revenueSharePercent: undefined } }];
    });

    await registrarApi.updateRevenue('u1', null);
  });

  it('removeRegistrar DELETEs /registrars/teaching/:registrarUserId', async () => {
    mock.onDelete('/registrars/teaching/u1').reply(200, { data: { success: true } });

    await registrarApi.removeRegistrar('u1');

    expect(mock.history.delete[0].url).toBe('/registrars/teaching/u1');
  });

  it('assignCase POSTs studyId and registrarUserId to /registrars/teaching/assign-case', async () => {
    mock.onPost('/registrars/teaching/assign-case').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ studyId: 'study-1', registrarUserId: 'u1' });
      return [201, { data: registrarCase }];
    });

    const result = await registrarApi.assignCase('study-1', 'u1');

    expect(result).toEqual(registrarCase);
  });

  it('unassignCase DELETEs /registrars/teaching/case/:caseId', async () => {
    mock.onDelete('/registrars/teaching/case/case-1').reply(200, { data: { success: true } });

    await registrarApi.unassignCase('case-1');

    expect(mock.history.delete[0].url).toBe('/registrars/teaching/case/case-1');
  });

  describe('getSpecialistCases', () => {
    it('GETs /registrars/teaching/cases with an optional registrarUserId filter', async () => {
      mock.onGet('/registrars/teaching/cases').reply((config) => {
        expect(config.params).toEqual({ registrarUserId: 'u1' });
        return [200, { data: [registrarCase] }];
      });

      const result = await registrarApi.getSpecialistCases('u1');

      expect(result).toEqual([registrarCase]);
    });

    it('sends an undefined registrarUserId param when called with no filter', async () => {
      mock.onGet('/registrars/teaching/cases').reply((config) => {
        expect(config.params).toEqual({ registrarUserId: undefined });
        return [200, { data: [] }];
      });

      const result = await registrarApi.getSpecialistCases();

      expect(result).toEqual([]);
    });

    it('falls back to an empty array on a nullish unwrapped value', async () => {
      mock.onGet('/registrars/teaching/cases').reply(200, { data: null });

      const result = await registrarApi.getSpecialistCases();

      expect(result).toEqual([]);
    });
  });

  describe('getPendingApprovals', () => {
    it('GETs /registrars/teaching/pending-approvals and unwraps { data }', async () => {
      mock.onGet('/registrars/teaching/pending-approvals').reply(200, { data: [pendingReport] });

      const result = await registrarApi.getPendingApprovals();

      expect(result).toEqual([pendingReport]);
    });

    it('falls back to an empty array on a nullish unwrapped value', async () => {
      mock.onGet('/registrars/teaching/pending-approvals').reply(200, { data: null });

      const result = await registrarApi.getPendingApprovals();

      expect(result).toEqual([]);
    });
  });

  it('approveReport POSTs the approval decision and optional note', async () => {
    mock.onPost('/registrars/teaching/approve/report-1').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ approve: false, note: 'Needs more detail' });
      return [200, { data: { success: true } }];
    });

    await registrarApi.approveReport('report-1', false, 'Needs more detail');
  });

  describe('searchRegistrars', () => {
    it('GETs /registrars/search with the query param and unwraps { data }', async () => {
      mock.onGet('/registrars/search').reply((config) => {
        expect(config.params).toEqual({ q: 'Ada' });
        return [200, { data: [profile] }];
      });

      const result = await registrarApi.searchRegistrars('Ada');

      expect(result).toEqual([profile]);
    });

    it('falls back to an empty array on a nullish unwrapped value', async () => {
      mock.onGet('/registrars/search').reply(200, { data: null });

      const result = await registrarApi.searchRegistrars('Ada');

      expect(result).toEqual([]);
    });
  });
});
