import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import {
  createTicket,
  listTickets,
  getTicket,
  updateTicket,
  addMessage,
  getStats,
  listKbArticles,
  getKbArticle,
  markArticleHelpful,
  createKbArticle,
  updateKbArticle,
  deleteKbArticle,
  getAllCentersHealth,
  getCenterHealth,
  listAlerts,
  acknowledgeAlert,
  listContacts,
  upsertContact,
} from './support';

describe('support api', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('tickets', () => {
    it('createTicket posts the dto and unwraps the { data } envelope', async () => {
      mock.onPost('/support/tickets').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({
          category: 'UPLOAD',
          title: 'Upload stuck at 40%',
          description: 'The chunked upload never finishes.',
        });
        return [201, { data: { id: 't1', ticketNumber: 'TCK-1', status: 'OPEN' } }];
      });

      const result = await createTicket({
        category: 'UPLOAD',
        title: 'Upload stuck at 40%',
        description: 'The chunked upload never finishes.',
      });

      expect(result).toEqual({ id: 't1', ticketNumber: 'TCK-1', status: 'OPEN' });
    });

    it('createTicket returns a bare (unwrapped) payload unchanged', async () => {
      mock.onPost('/support/tickets').reply(201, { id: 't2', ticketNumber: 'TCK-2', status: 'OPEN' });

      const result = await createTicket({
        category: 'ACCOUNT',
        title: 'Cannot log in',
        description: 'Password reset link expired.',
      });

      expect(result).toEqual({ id: 't2', ticketNumber: 'TCK-2', status: 'OPEN' });
    });

    it('listTickets GETs with forwarded filter params and returns the raw paginated response (no unwrap)', async () => {
      const payload = { data: [{ id: 't1' }], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } };
      mock.onGet('/support/tickets').reply((config) => {
        expect(config.params).toEqual({ status: 'OPEN', priority: 'URGENT', page: 1, limit: 20 });
        return [200, payload];
      });

      const result = await listTickets({ status: 'OPEN', priority: 'URGENT', page: 1, limit: 20 });

      // listTickets does NOT call extractData -- it returns response.data as-is,
      // trusting the backend to already return the { data, meta } shape directly.
      expect(result).toEqual(payload);
    });

    it('listTickets defaults to no params when called with none', async () => {
      mock.onGet('/support/tickets').reply((config) => {
        expect(config.params).toEqual({});
        return [200, { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } }];
      });

      await listTickets();
    });

    it('getTicket GETs a single ticket by id and unwraps it', async () => {
      mock.onGet('/support/tickets/t1').reply(200, { data: { id: 't1', status: 'OPEN' } });

      const result = await getTicket('t1');

      expect(result).toEqual({ id: 't1', status: 'OPEN' });
    });

    it('updateTicket PATCHes the triage/resolution fields', async () => {
      mock.onPatch('/support/tickets/t1').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({
          status: 'RESOLVED',
          resolution: 'Reissued the reset link.',
          rootCause: 'Expired token',
        });
        return [200, { data: { id: 't1', status: 'RESOLVED' } }];
      });

      const result = await updateTicket('t1', {
        status: 'RESOLVED',
        resolution: 'Reissued the reset link.',
        rootCause: 'Expired token',
      });

      expect(result).toEqual({ id: 't1', status: 'RESOLVED' });
    });

    it('addMessage posts a reply on the ticket thread', async () => {
      mock.onPost('/support/tickets/t1/messages').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ message: 'Looking into this now.', isInternal: true });
        return [201, { data: { id: 'm1', ticketId: 't1', message: 'Looking into this now.' } }];
      });

      const result = await addMessage('t1', { message: 'Looking into this now.', isInternal: true });

      expect(result).toMatchObject({ id: 'm1', ticketId: 't1' });
    });

    it('getStats GETs aggregate metrics and unwraps them', async () => {
      mock.onGet('/support/stats').reply(200, {
        data: {
          tickets: { open: 3, inProgress: 2, slaBreached: 1 },
          slaComplianceRate: 0.92,
          avgResponseTimeHours: 4.5,
          ticketsTrend: [{ date: '2026-09-01', count: 2 }],
          topCategories: [{ category: 'UPLOAD', count: 5 }],
        },
      });

      const result = await getStats();

      expect(result.slaComplianceRate).toBe(0.92);
      expect(result.tickets).toEqual({ open: 3, inProgress: 2, slaBreached: 1 });
    });
  });

  describe('knowledge base', () => {
    it('listKbArticles forwards filter params and unwraps an enveloped array', async () => {
      mock.onGet('/support/kb').reply((config) => {
        expect(config.params).toEqual({ category: 'UPLOAD', search: 'gzip', published: true });
        return [200, { data: [{ id: 'kb1', slug: 'gzip-uploads' }] }];
      });

      const result = await listKbArticles({ category: 'UPLOAD', search: 'gzip', published: true });

      expect(result).toEqual([{ id: 'kb1', slug: 'gzip-uploads' }]);
    });

    it('listKbArticles returns a bare array response unchanged', async () => {
      mock.onGet('/support/kb').reply(200, [{ id: 'kb1' }, { id: 'kb2' }]);

      const result = await listKbArticles();

      expect(result).toEqual([{ id: 'kb1' }, { id: 'kb2' }]);
    });

    it('getKbArticle GETs a single article by slug', async () => {
      mock.onGet('/support/kb/gzip-uploads').reply(200, { data: { id: 'kb1', slug: 'gzip-uploads' } });

      const result = await getKbArticle('gzip-uploads');

      expect(result).toEqual({ id: 'kb1', slug: 'gzip-uploads' });
    });

    it('markArticleHelpful posts the vote with no meaningful return value', async () => {
      mock.onPost('/support/kb/gzip-uploads/helpful').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ helpful: true });
        return [200, {}];
      });

      await expect(markArticleHelpful('gzip-uploads', true)).resolves.toBeUndefined();
    });

    it('createKbArticle posts the new article dto', async () => {
      mock.onPost('/support/kb').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ title: 'New article', category: 'UPLOAD' });
        return [201, { data: { id: 'kb3', title: 'New article' } }];
      });

      const result = await createKbArticle({ title: 'New article', category: 'UPLOAD' });

      expect(result).toMatchObject({ id: 'kb3' });
    });

    it('updateKbArticle PATCHes the article by id', async () => {
      mock.onPatch('/support/kb/kb1').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ published: true });
        return [200, { data: { id: 'kb1', published: true } }];
      });

      const result = await updateKbArticle('kb1', { published: true });

      expect(result).toMatchObject({ published: true });
    });

    it('deleteKbArticle DELETEs the article by id', async () => {
      mock.onDelete('/support/kb/kb1').reply(204);

      await expect(deleteKbArticle('kb1')).resolves.toBeUndefined();
      expect(mock.history.delete).toHaveLength(1);
    });
  });

  describe('agent health', () => {
    it('getAllCentersHealth GETs the fleet-wide status and unwraps an enveloped array', async () => {
      mock.onGet('/support/agent-health').reply(200, {
        data: [{ centerId: 'c1', centerName: 'Center One', status: 'ONLINE', lastSeen: '2026-09-19T00:00:00Z', queue: { pending: 0, uploading: 0, done: 5, failed: 0 }, unlinked: 0 }],
      });

      const result = await getAllCentersHealth();

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({ centerId: 'c1', status: 'ONLINE' });
    });

    it('getAllCentersHealth returns a bare array response unchanged', async () => {
      mock.onGet('/support/agent-health').reply(200, [{ centerId: 'c1', status: 'OFFLINE' }]);

      const result = await getAllCentersHealth();

      expect(result).toEqual([{ centerId: 'c1', status: 'OFFLINE' }]);
    });

    it('getCenterHealth GETs a single center\'s history and uptime', async () => {
      mock.onGet('/support/agent-health/c1').reply(200, {
        data: { logs: [{ id: 'log1' }], uptimePercentage: 99.5 },
      });

      const result = await getCenterHealth('c1');

      expect(result.uptimePercentage).toBe(99.5);
      expect(result.logs).toHaveLength(1);
    });
  });

  describe('system alerts', () => {
    it('listAlerts forwards filter params and unwraps an enveloped array', async () => {
      mock.onGet('/support/alerts').reply((config) => {
        expect(config.params).toEqual({ severity: 'CRITICAL', acknowledged: false });
        return [200, { data: [{ id: 'a1', severity: 'CRITICAL' }] }];
      });

      const result = await listAlerts({ severity: 'CRITICAL', acknowledged: false });

      expect(result).toEqual([{ id: 'a1', severity: 'CRITICAL' }]);
    });

    it('listAlerts defaults to no params and tolerates a bare array response', async () => {
      mock.onGet('/support/alerts').reply((config) => {
        expect(config.params).toEqual({});
        return [200, [{ id: 'a1' }]];
      });

      const result = await listAlerts();

      expect(result).toEqual([{ id: 'a1' }]);
    });

    it('acknowledgeAlert PATCHes the acknowledge endpoint with an optional note', async () => {
      mock.onPatch('/support/alerts/a1/acknowledge').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ note: 'Restarted the agent remotely.' });
        return [200, { data: { id: 'a1', acknowledged: true } }];
      });

      const result = await acknowledgeAlert('a1', 'Restarted the agent remotely.');

      expect(result).toMatchObject({ acknowledged: true });
    });

    it('acknowledgeAlert sends an undefined note when none is given', async () => {
      mock.onPatch('/support/alerts/a1/acknowledge').reply((config) => {
        expect(JSON.parse(config.data)).toEqual({});
        return [200, { data: { id: 'a1', acknowledged: true } }];
      });

      await acknowledgeAlert('a1');
    });
  });

  describe('support contacts', () => {
    it('listContacts GETs all contacts and unwraps an enveloped array', async () => {
      mock.onGet('/support/contacts').reply(200, {
        data: [{ centerId: 'c1', preferredChannel: 'WHATSAPP', timezone: 'Asia/Riyadh', language: 'AR' }],
      });

      const result = await listContacts();

      expect(result).toEqual([{ centerId: 'c1', preferredChannel: 'WHATSAPP', timezone: 'Asia/Riyadh', language: 'AR' }]);
    });

    it('upsertContact PUTs the contact dto for the given center (idempotent upsert)', async () => {
      mock.onPut('/support/contacts/c1').reply((config) => {
        expect(config.method).toBe('put');
        expect(JSON.parse(config.data)).toEqual({ whatsappNumber: '+966500000000', preferredChannel: 'WHATSAPP' });
        return [200, { data: { centerId: 'c1', whatsappNumber: '+966500000000', preferredChannel: 'WHATSAPP' } }];
      });

      const result = await upsertContact('c1', { whatsappNumber: '+966500000000', preferredChannel: 'WHATSAPP' });

      expect(result).toMatchObject({ centerId: 'c1', whatsappNumber: '+966500000000' });
    });
  });
});
