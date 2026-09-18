import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import {
  getSystemAdminProfile,
  updateSystemAdminProfile,
  requestAccountDeletion,
} from './profiles';

describe('profiles api (system admin)', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('getSystemAdminProfile', () => {
    it('GETs /users and unwraps a { data } envelope', async () => {
      const profile = { id: 'admin-1', role: 'SYSTEM_ADMIN', firstName: 'Ada', lastName: 'Lovelace' };
      mock.onGet('/users').reply(200, { data: profile });

      const result = await getSystemAdminProfile();

      expect(result).toEqual(profile);
    });

    it('tolerates a bare (non-enveloped) response', async () => {
      const profile = { id: 'admin-1', role: 'SYSTEM_ADMIN', firstName: 'Ada', lastName: 'Lovelace' };
      mock.onGet('/users').reply(200, profile);

      const result = await getSystemAdminProfile();

      expect(result).toEqual(profile);
    });
  });

  describe('updateSystemAdminProfile', () => {
    it('PATCHes /system-admin/profile with exactly the given payload', async () => {
      mock.onPatch('/system-admin/profile').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ firstName: 'Grace', department: 'Finance' });
        return [200, { data: { id: 'admin-1', role: 'SYSTEM_ADMIN', firstName: 'Grace', lastName: 'Lovelace', department: 'Finance' } }];
      });

      const result = await updateSystemAdminProfile({ firstName: 'Grace', department: 'Finance' });

      expect(result).toMatchObject({ firstName: 'Grace', department: 'Finance' });
    });
  });

  describe('requestAccountDeletion', () => {
    it('POSTs to the deletion-request endpoint with no body and unwraps the response', async () => {
      mock.onPost('/users/me/deletion-request').reply((config) => {
        expect(config.data).toBeUndefined();
        return [200, { data: { success: true, message: 'Deletion request filed' } }];
      });

      const result = await requestAccountDeletion();

      expect(result).toEqual({ success: true, message: 'Deletion request filed' });
    });

    it('tolerates a bare response', async () => {
      mock.onPost('/users/me/deletion-request').reply(200, { success: false, message: 'Already pending' });

      const result = await requestAccountDeletion();

      expect(result).toEqual({ success: false, message: 'Already pending' });
    });
  });
});
