import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import { accountantApi } from './accountant';

describe('accountantApi', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('paginated list endpoints (unwrapPage)', () => {
    it('unwraps a { data, meta } envelope as-is', async () => {
      mock.onGet('/accountant/receipts').reply(200, {
        data: [{ id: 'r1' }],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });

      const result = await accountantApi.listReceipts();

      expect(result).toEqual({
        data: [{ id: 'r1' }],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
    });

    it('synthesizes meta for a bare array response (no envelope)', async () => {
      mock.onGet('/accountant/payouts').reply(200, [{ id: 'p1' }, { id: 'p2' }]);

      const result = await accountantApi.listPayouts();

      expect(result.data).toEqual([{ id: 'p1' }, { id: 'p2' }]);
      expect(result.meta).toEqual({ total: 2, page: 1, limit: 2, totalPages: 1 });
    });

    it('falls back to an empty list rather than throwing on an unrecognized shape', async () => {
      mock.onGet('/accountant/receipts').reply(200, { unexpected: 'shape' });

      const result = await accountantApi.listReceipts();

      expect(result).toEqual({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 1 } });
    });

    it('forwards filter params on the request', async () => {
      mock.onGet('/accountant/payouts').reply((config) => {
        expect(config.params).toEqual({ status: 'PENDING', radiologistId: 'rad-1' });
        return [200, []];
      });

      await accountantApi.listPayouts({ status: 'PENDING', radiologistId: 'rad-1' });
    });
  });

  describe('payout mutations', () => {
    it('createPayout posts the payload and unwraps the response', async () => {
      mock.onPost('/accountant/payouts').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({
          radiologistId: 'rad-1',
          amount: 500,
          referenceId: 'ref-1',
        });
        return [201, { data: { id: 'payout-1', amount: 500, status: 'PENDING' } }];
      });

      const result = await accountantApi.createPayout({
        radiologistId: 'rad-1',
        amount: 500,
        referenceId: 'ref-1',
      });

      expect(result).toEqual({ id: 'payout-1', amount: 500, status: 'PENDING' });
    });

    it('markPayoutComplete PATCHes the complete endpoint with optional notes', async () => {
      mock.onPatch('/accountant/payouts/payout-1/complete').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ notes: 'Paid via bank transfer' });
        return [200, { data: { id: 'payout-1', status: 'COMPLETED' } }];
      });

      const result = await accountantApi.markPayoutComplete('payout-1', 'Paid via bank transfer');

      expect(result.status).toBe('COMPLETED');
    });

    it('cancelPayout PATCHes the cancel endpoint', async () => {
      mock.onPatch('/accountant/payouts/payout-1/cancel').reply(200, {
        data: { id: 'payout-1', status: 'CANCELLED' },
      });

      const result = await accountantApi.cancelPayout('payout-1');

      expect(result.status).toBe('CANCELLED');
    });

    it('payPayoutViaBravo POSTs the pay-bravo endpoint', async () => {
      mock.onPost('/accountant/payouts/payout-1/pay-bravo').reply(200, {
        data: { id: 'payout-1', status: 'COMPLETED', payoutMethod: 'BRAVO' },
      });

      const result = await accountantApi.payPayoutViaBravo('payout-1');

      expect(result.status).toBe('COMPLETED');
    });

    it('checkPayoutBravoStatus POSTs the bravo-status endpoint', async () => {
      mock.onPost('/accountant/payouts/payout-1/bravo-status').reply(200, {
        data: { id: 'payout-1', status: 'PROCESSING' },
      });

      const result = await accountantApi.checkPayoutBravoStatus('payout-1');

      expect(result.status).toBe('PROCESSING');
    });
  });

  describe('receipt review', () => {
    it('approveReceipt PATCHes the approve endpoint', async () => {
      mock.onPatch('/accountant/receipts/r1/approve').reply(200, { data: { id: 'r1', status: 'APPROVED' } });

      const result = await accountantApi.approveReceipt('r1');

      expect(result.status).toBe('APPROVED');
    });

    it('rejectReceipt sends the rejection reason', async () => {
      mock.onPatch('/accountant/receipts/r1/reject').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ reason: 'Illegible proof of payment' });
        return [200, { data: { id: 'r1', status: 'REJECTED', rejectionReason: 'Illegible proof of payment' } }];
      });

      const result = await accountantApi.rejectReceipt('r1', 'Illegible proof of payment');

      expect(result.rejectionReason).toBe('Illegible proof of payment');
    });
  });

  describe('dashboard and centers', () => {
    it('getDashboard unwraps the stats envelope', async () => {
      mock.onGet('/accountant/dashboard').reply(200, {
        data: { totalRevenue: 10000, platformShare: 2300, doctorsShare: 6600 },
      });

      const result = await accountantApi.getDashboard();

      expect(result).toMatchObject({ totalRevenue: 10000, platformShare: 2300, doctorsShare: 6600 });
    });

    it('getDashboard forwards date/center filters', async () => {
      mock.onGet('/accountant/dashboard').reply((config) => {
        expect(config.params).toEqual({ from: '2026-01-01', to: '2026-01-31', centerId: 'center-1' });
        return [200, { data: {} }];
      });

      await accountantApi.getDashboard({ from: '2026-01-01', to: '2026-01-31', centerId: 'center-1' });
    });

    it('toggleSuspend PATCHes the suspend endpoint with no body', async () => {
      mock.onPatch('/accountant/centers/center-1/suspend').reply(200, {
        data: { id: 'center-1', isSuspended: true },
      });

      const result = await accountantApi.toggleSuspend('center-1');

      expect(result).toMatchObject({ id: 'center-1' });
    });

    it('updatePricing sends the new price and an optional reason', async () => {
      mock.onPatch('/accountant/pricing/price-1').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ price: 250, reason: 'Billing correction' });
        return [200, { data: { id: 'price-1', price: 250 } }];
      });

      const result = await accountantApi.updatePricing('price-1', 250, 'Billing correction');

      expect(result).toMatchObject({ price: 250 });
    });
  });
});
