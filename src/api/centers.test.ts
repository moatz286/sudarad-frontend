import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import {
  getMyCenter,
  getCenterPricing,
  addCenterPricing,
  updateCenterPricing,
  getAgentKeyStatus,
  setAgentKey,
  getMyContractInvitations,
  acceptContractInvitation,
  rejectContractInvitation,
} from './centers';

describe('centers api', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('extractData (via getMyCenter)', () => {
    it('unwraps a { data: T } envelope', async () => {
      const center = { id: 'center-1', name: 'Acme Imaging' };
      mock.onGet('/centers/my-center').reply(200, { data: center });

      const result = await getMyCenter();

      expect(result).toEqual(center);
    });

    it('returns the bare payload as-is when there is no `data` key', async () => {
      const center = { id: 'center-1', name: 'Acme Imaging' };
      mock.onGet('/centers/my-center').reply(200, center);

      const result = await getMyCenter();

      expect(result).toEqual(center);
    });

    it('edge case: a bare payload that itself happens to have a `data` field gets incorrectly unwrapped', async () => {
      // extractData only checks `'data' in payload`, so a resource that legitimately
      // has its own `data` property (rather than being wrapped in an envelope) is
      // misread as an envelope and that inner field is returned instead of the
      // whole resource. Documenting this shape-tolerance edge case, not asserting
      // it's desirable behavior.
      const oddCenter = { id: 'center-1', name: 'Acme Imaging', data: 'some-field-value' };
      mock.onGet('/centers/my-center').reply(200, oddCenter);

      const result = await getMyCenter();

      expect(result).toEqual('some-field-value');
    });
  });

  describe('getCenterPricing', () => {
    it('GETs the center pricing list and unwraps it', async () => {
      const pricing = [{ id: 'p1', centerId: 'center-1', modality: 'CT', modalitySubtype: 'HEAD', price: 100, isApproved: true, createdAt: '', updatedAt: '' }];
      mock.onGet('/centers/center-1/pricing').reply(200, { data: pricing });

      const result = await getCenterPricing('center-1');

      expect(result).toEqual(pricing);
    });
  });

  describe('addCenterPricing', () => {
    it('POSTs the new pricing row and unwraps the response', async () => {
      mock.onPost('/centers/center-1/pricing').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ modality: 'CT', modalitySubtype: 'HEAD', price: 150 });
        return [201, { data: { id: 'p2', centerId: 'center-1', modality: 'CT', modalitySubtype: 'HEAD', price: 150, isApproved: false, createdAt: '', updatedAt: '' } }];
      });

      const result = await addCenterPricing('center-1', 'CT', 'HEAD', 150);

      expect(result).toMatchObject({ id: 'p2', price: 150 });
    });
  });

  describe('updateCenterPricing', () => {
    it('PATCHes by pricing id (not center id) with the updated fields', async () => {
      mock.onPatch('/centers/pricing/p2').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ modality: 'MRI', modalitySubtype: 'BRAIN', price: 200 });
        return [200, { data: { id: 'p2', centerId: 'center-1', modality: 'MRI', modalitySubtype: 'BRAIN', price: 200, isApproved: false, createdAt: '', updatedAt: '' } }];
      });

      const result = await updateCenterPricing('p2', 'MRI', 'BRAIN', 200);

      expect(result).toMatchObject({ modality: 'MRI', price: 200 });
    });
  });

  describe('agent key', () => {
    it('getAgentKeyStatus GETs the status endpoint and unwraps it', async () => {
      mock.onGet('/centers/center-1/agent-key/status').reply(200, { data: { configured: true } });

      const result = await getAgentKeyStatus('center-1');

      expect(result).toEqual({ configured: true });
    });

    it('getAgentKeyStatus tolerates a bare response', async () => {
      mock.onGet('/centers/center-1/agent-key/status').reply(200, { configured: false });

      const result = await getAgentKeyStatus('center-1');

      expect(result).toEqual({ configured: false });
    });

    it('setAgentKey PUTs the new key and unwraps the response', async () => {
      mock.onPut('/centers/center-1/agent-key').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ agentKey: 'secret-key-123' });
        return [200, { data: { configured: true } }];
      });

      const result = await setAgentKey('center-1', 'secret-key-123');

      expect(result).toEqual({ configured: true });
    });
  });

  describe('contract invitations', () => {
    it('lists the signed-in radiologist\'s pending invitations', async () => {
      const invitations = [{ id: 'contract-1', status: 'PENDING' }];
      mock.onGet('/centers/my-contract-invitations').reply(200, { data: invitations });

      await expect(getMyContractInvitations()).resolves.toEqual(invitations);
    });

    it('accepts and rejects an invitation using its dedicated endpoint', async () => {
      mock.onPatch('/centers/contracts/contract-1/accept').reply(200, { data: { id: 'contract-1', status: 'ACCEPTED' } });
      mock.onPatch('/centers/contracts/contract-2/reject').reply(200, { data: { id: 'contract-2', status: 'REJECTED' } });

      await expect(acceptContractInvitation('contract-1')).resolves.toMatchObject({ status: 'ACCEPTED' });
      await expect(rejectContractInvitation('contract-2')).resolves.toMatchObject({ status: 'REJECTED' });
    });
  });
});
