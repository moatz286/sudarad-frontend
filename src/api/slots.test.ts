import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import { getAvailableStudies, getSlotUtilization } from './slots';

describe('slots api', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('getAvailableStudies', () => {
    it('GETs /slots/available and unwraps a { data } envelope', async () => {
      const payload = {
        contracted: { studies: [{ id: 's1' }] },
        public: { studies: [{ id: 's2' }] },
        totalAvailableSlots: 3,
      };
      mock.onGet('/slots/available').reply(200, { data: payload });

      const result = await getAvailableStudies();

      expect(result).toEqual(payload);
      expect(mock.history.get[0].url).toBe('/slots/available');
    });

    it('tolerates a bare (non-enveloped) response', async () => {
      const payload = { studies: [{ id: 's1' }], totalAvailableSlots: 1 };
      mock.onGet('/slots/available').reply(200, payload);

      const result = await getAvailableStudies();

      expect(result).toEqual(payload);
    });
  });

  describe('getSlotUtilization', () => {
    it('GETs /slots/utilization and unwraps a { data } envelope', async () => {
      const utilization = {
        totalSlots: 10,
        usedSlots: 4,
        availableSlots: 6,
        utilizationRate: 0.4,
        activeStudies: [{ id: 'claim-1', studyId: 'study-1' }],
        completedToday: 2,
        tier: 'GOLD',
      };
      mock.onGet('/slots/utilization').reply(200, { data: utilization });

      const result = await getSlotUtilization();

      expect(result).toEqual(utilization);
    });

    it('tolerates a bare (non-enveloped) response', async () => {
      const utilization = {
        totalSlots: 5,
        usedSlots: 0,
        availableSlots: 5,
        utilizationRate: 0,
        activeStudies: [],
        completedToday: 0,
        tier: 'BRONZE',
      };
      mock.onGet('/slots/utilization').reply(200, utilization);

      const result = await getSlotUtilization();

      expect(result).toEqual(utilization);
    });
  });
});
