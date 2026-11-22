import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from '../api/axios';
import { consultationRoute, getNotificationPath, markConsultationNotificationsRead } from './notificationRoute';

describe('getNotificationPath', () => {
  it.each(['CONSULTATION_REQUEST', 'CONSULTATION_RESPONSE', 'CONSULTATION_MESSAGE'])(
    'routes %s to the consultation page',
    (type) => {
      expect(getNotificationPath({ type, data: { consultationId: 'c-1', studyId: 's-1' } })).toBe(
        '/radiologist/consultations/c-1',
      );
    },
  );

  it('has no destination for a consultation notification without a consultationId', () => {
    expect(getNotificationPath({ type: 'CONSULTATION_REQUEST', data: {} })).toBeNull();
    expect(getNotificationPath({ type: 'CONSULTATION_REQUEST' })).toBeNull();
  });

  it('does not trust a server-sent path, and ignores unrelated notification types', () => {
    expect(getNotificationPath({ type: 'STUDY_CLAIMED', data: { consultationId: 'c-1' } })).toBeNull();
    expect(
      getNotificationPath({
        type: 'CONSULTATION_MESSAGE',
        data: { consultationId: 'c-1', path: 'https://evil.example/phish' },
      }),
    ).toBe('/radiologist/consultations/c-1');
  });

  it('url-encodes the id', () => {
    expect(consultationRoute('a/b?c')).toBe('/radiologist/consultations/a%2Fb%3Fc');
  });
});

describe('markConsultationNotificationsRead', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(api);
  });
  afterEach(() => mock.restore());

  const n = (id: string, type: string, consultationId: string, isRead = false) => ({
    id,
    type,
    isRead,
    data: { consultationId },
  });

  it('marks only the unread consultation notifications for that consultation', async () => {
    mock.onGet('/notifications').reply(200, {
      data: [
        n('n1', 'CONSULTATION_REQUEST', 'c-1'),
        n('n2', 'CONSULTATION_MESSAGE', 'c-1'),
        n('n3', 'CONSULTATION_MESSAGE', 'c-2'),
        n('n4', 'CONSULTATION_MESSAGE', 'c-1', true),
        n('n5', 'STUDY_CLAIMED', 'c-1'),
      ],
    });
    mock.onPatch(/\/notifications\/.+\/read/).reply(200, {});

    const count = await markConsultationNotificationsRead('c-1');

    expect(count).toBe(2);
    expect(mock.history.patch.map((r) => r.url).sort()).toEqual(['/notifications/n1/read', '/notifications/n2/read']);
  });

  it('never throws when the notifications request fails', async () => {
    mock.onGet('/notifications').networkError();
    await expect(markConsultationNotificationsRead('c-1')).resolves.toBe(0);
  });
});
