import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import { paymentsApi, type Payment } from './payments';

const payment: Payment = {
  id: 'pay-1',
  purpose: 'STUDY_PAYMENT',
  amount: 100,
  currency: 'SDG',
  status: 'PENDING_OTP',
  maskedAccountId: '****1234',
  referenceId: null,
  transactionId: null,
  lastResponseMessage: null,
  studyId: 'study-1',
  secondOpinionId: null,
  plan: null,
  confirmAttempts: 0,
  attemptsRemaining: 3,
  paidAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('paymentsApi', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('extract (response unwrapping)', () => {
    it('unwraps a { data } envelope', async () => {
      mock.onPost('/payments/study/initiate').reply(200, { data: payment });

      const result = await paymentsApi.initiateStudyPayment('study-1', 'acct-1');

      expect(result).toEqual(payment);
    });

    it('returns the bare payload when there is no data wrapper', async () => {
      mock.onPost('/payments/study/initiate').reply(200, payment);

      const result = await paymentsApi.initiateStudyPayment('study-1', 'acct-1');

      expect(result).toEqual(payment);
    });
  });

  it('initiateStudyPayment POSTs studyId and accountId to /payments/study/initiate', async () => {
    mock.onPost('/payments/study/initiate').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ studyId: 'study-1', accountId: 'acct-1' });
      return [200, { data: payment }];
    });

    const result = await paymentsApi.initiateStudyPayment('study-1', 'acct-1');

    expect(result).toEqual(payment);
  });

  it('initiateSecondOpinionPayment POSTs secondOpinionId and accountId to /payments/second-opinion/initiate', async () => {
    mock.onPost('/payments/second-opinion/initiate').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ secondOpinionId: 'so-1', accountId: 'acct-1' });
      return [200, { data: { ...payment, purpose: 'SECOND_OPINION_FEE', secondOpinionId: 'so-1', studyId: null } }];
    });

    const result = await paymentsApi.initiateSecondOpinionPayment('so-1', 'acct-1');

    expect(result.purpose).toBe('SECOND_OPINION_FEE');
  });

  it('initiateLibrarySubscriptionPayment POSTs plan and accountId to /payments/library-subscription/initiate', async () => {
    mock.onPost('/payments/library-subscription/initiate').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ plan: 'YEARLY', accountId: 'acct-1' });
      return [200, { data: { ...payment, purpose: 'LIBRARY_SUBSCRIPTION', plan: 'YEARLY', studyId: null } }];
    });

    const result = await paymentsApi.initiateLibrarySubscriptionPayment('YEARLY', 'acct-1');

    expect(result.plan).toBe('YEARLY');
  });

  it('confirmPayment POSTs the OTP to /payments/:id/confirm', async () => {
    mock.onPost('/payments/pay-1/confirm').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ otp: '123456' });
      return [200, { data: { ...payment, status: 'COMPLETED' } }];
    });

    const result = await paymentsApi.confirmPayment('pay-1', '123456');

    expect(result.status).toBe('COMPLETED');
  });

  it('checkPaymentStatus POSTs to /payments/:id/check-status with no body', async () => {
    mock.onPost('/payments/pay-1/check-status').reply((config) => {
      expect(config.data).toBeUndefined();
      return [200, { data: { ...payment, status: 'PROCESSING' } }];
    });

    const result = await paymentsApi.checkPaymentStatus('pay-1');

    expect(result.status).toBe('PROCESSING');
  });

  it('getPayment GETs /payments/:id and unwraps { data }', async () => {
    mock.onGet('/payments/pay-1').reply(200, { data: payment });

    const result = await paymentsApi.getPayment('pay-1');

    expect(result).toEqual(payment);
  });

  describe('listMyPayments', () => {
    it('GETs /payments/mine and returns the full { data, meta } envelope unmodified', async () => {
      const envelope = {
        data: [payment],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      };
      mock.onGet('/payments/mine').reply(200, envelope);

      const result = await paymentsApi.listMyPayments();

      expect(result).toEqual(envelope);
    });

    it('forwards pagination and filter params', async () => {
      mock.onGet('/payments/mine').reply((config) => {
        expect(config.params).toEqual({ page: 2, limit: 10, purpose: 'STUDY_PAYMENT', status: 'COMPLETED' });
        return [200, { data: [], meta: { total: 0, page: 2, limit: 10, totalPages: 0 } }];
      });

      await paymentsApi.listMyPayments({ page: 2, limit: 10, purpose: 'STUDY_PAYMENT', status: 'COMPLETED' });
    });

    it('sends no params when called with none', async () => {
      mock.onGet('/payments/mine').reply((config) => {
        expect(config.params).toBeUndefined();
        return [200, { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } }];
      });

      await paymentsApi.listMyPayments();
    });
  });
});
