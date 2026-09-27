import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import { billingApi } from './billing';
import { paymentsApi } from './payments';

describe('billingApi', () => {
  let mock: MockAdapter;
  beforeEach(() => { mock = new MockAdapter(api); });
  afterEach(() => { mock.restore(); });

  it('getMyAccount unwraps the { data } envelope', async () => {
    mock.onGet('/billing/center/me').reply(200, { data: { centerId: 'c1', balance: -2300 } });
    expect(await billingApi.getMyAccount()).toMatchObject({ centerId: 'c1', balance: -2300 });
  });

  it('getMyLedger keeps the { data, meta } page and sends the page number', async () => {
    mock.onGet('/billing/center/me/ledger').reply((config) => {
      expect(config.params).toEqual({ page: 2 });
      return [200, { data: [{ id: 'e1' }], meta: { total: 21, page: 2, limit: 20, totalPages: 2 } }];
    });
    const res = await billingApi.getMyLedger(2);
    expect(res.data).toEqual([{ id: 'e1' }]);
    expect(res.meta.totalPages).toBe(2);
  });

  it('requestPlan posts the chosen period', async () => {
    mock.onPost('/billing/center/me/plan').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ periodDays: 7 });
      return [201, { data: { billingPlanStatus: 'PENDING_APPROVAL' } }];
    });
    expect((await billingApi.requestPlan(7)).billingPlanStatus).toBe('PENDING_APPROVAL');
  });

  it('approve / reject / adjust hit the admin endpoints', async () => {
    mock.onPost('/billing/centers/c1/plan/approve').reply(200, { data: { onPlan: true } });
    mock.onPost('/billing/centers/c1/plan/reject').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ reason: 'No contract' });
      return [200, { data: { billingPlanStatus: 'REJECTED' } }];
    });
    mock.onPost('/billing/centers/c1/adjustments').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ amount: 5000, note: 'Bank transfer 123' });
      return [201, { data: { amount: 5000 } }];
    });
    expect((await billingApi.approvePlan('c1')).onPlan).toBe(true);
    expect((await billingApi.rejectPlan('c1', 'No contract')).billingPlanStatus).toBe('REJECTED');
    expect((await billingApi.adjustBalance('c1', 5000, 'Bank transfer 123')).amount).toBe(5000);
  });

  it('listRates keeps policy alongside the rates array (not nested under a `data` key the interceptor would strip)', async () => {
    // Regression: the backend used to return { policy, data: rows }, and the
    // interceptor's generic `.data` unwrap silently dropped `policy` — the
    // field is named `rates` specifically to avoid that collision.
    mock.onGet('/billing/radiologist-rates').reply(200, {
      data: {
        policy: { study: { maxPercent: 23 } },
        rates: [{ radiologistId: 'rad-1', studySharePercent: 14 }],
      },
    });
    const res = await billingApi.listRates();
    expect(res.policy.study.maxPercent).toBe(23);
    expect(res.rates).toEqual([{ radiologistId: 'rad-1', studySharePercent: 14 }]);
  });

  it('updateRates PATCHes the radiologist rates', async () => {
    mock.onPatch('/billing/radiologist-rates/rad-1').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ studySharePercent: 16, reason: 'Promotion' });
      return [200, { data: { studySharePercent: 16 } }];
    });
    expect((await billingApi.updateRates('rad-1', { studySharePercent: 16, reason: 'Promotion' })).studySharePercent).toBe(16);
  });

  it('initiateCenterTopup posts the amount and wallet', async () => {
    mock.onPost('/payments/center-topup/initiate').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ amount: 2300, accountId: '71001002' });
      return [201, { data: { id: 'pay-1', purpose: 'CENTER_TOPUP' } }];
    });
    expect((await paymentsApi.initiateCenterTopup(2300, '71001002')).purpose).toBe('CENTER_TOPUP');
  });
});
