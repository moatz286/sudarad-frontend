import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import {
  getMyProfile,
  updateProfile,
  uploadCertificate,
  getPerformance,
} from './radiologists';

describe('radiologists api', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('getMyProfile', () => {
    it('GETs /radiologists/my-profile and unwraps a { data } envelope', async () => {
      const profile = { id: 'rad-1', role: 'RADIOLOGIST', licenseNumber: 'LIC-1' };
      mock.onGet('/radiologists/my-profile').reply(200, { data: profile });

      const result = await getMyProfile();

      expect(result).toEqual(profile);
    });

    it('tolerates a bare (non-enveloped) response', async () => {
      const profile = { id: 'rad-1', role: 'RADIOLOGIST', licenseNumber: 'LIC-1' };
      mock.onGet('/radiologists/my-profile').reply(200, profile);

      const result = await getMyProfile();

      expect(result).toEqual(profile);
    });
  });

  describe('updateProfile', () => {
    it('PATCHes /radiologists/my-profile with exactly the given payload', async () => {
      mock.onPatch('/radiologists/my-profile').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ bio: 'Chest CT specialist', specialization: ['CHEST'] });
        return [200, { data: { id: 'rad-1', role: 'RADIOLOGIST', bio: 'Chest CT specialist', specialization: ['CHEST'] } }];
      });

      const result = await updateProfile({ bio: 'Chest CT specialist', specialization: ['CHEST'] });

      expect(result).toMatchObject({ bio: 'Chest CT specialist', specialization: ['CHEST'] });
    });
  });

  describe('uploadCertificate', () => {
    it('POSTs a multipart FormData body with the file under the "file" field, and unwraps the response', async () => {
      const file = new File(['cert-bytes'], 'certificate.pdf', { type: 'application/pdf' });

      mock.onPost('/radiologists/upload-certificate').reply((config) => {
        expect(config.data).toBeInstanceOf(FormData);
        const formData = config.data as FormData;
        expect(formData.get('file')).toBe(file);
        return [200, { data: { url: 'https://cdn.example.com/certs/certificate.pdf' } }];
      });

      const result = await uploadCertificate(file);

      expect(result).toEqual({ url: 'https://cdn.example.com/certs/certificate.pdf' });
    });
  });

  describe('getPerformance', () => {
    it('GETs /radiologists/performance and unwraps a { data } envelope', async () => {
      const metrics = {
        totalReports: 50,
        completedReports: 48,
        completionRate: 0.96,
        averageRating: 4.8,
        totalEarnings: 12000,
        currentTier: 'GOLD',
        availableSlots: 3,
      };
      mock.onGet('/radiologists/performance').reply(200, { data: metrics });

      const result = await getPerformance();

      expect(result).toEqual(metrics);
    });

    it('tolerates a bare (non-enveloped) response', async () => {
      const metrics = {
        totalReports: 0,
        completedReports: 0,
        completionRate: 0,
        averageRating: 0,
        totalEarnings: 0,
        currentTier: 'BRONZE',
        availableSlots: 1,
      };
      mock.onGet('/radiologists/performance').reply(200, metrics);

      const result = await getPerformance();

      expect(result).toEqual(metrics);
    });
  });
});
