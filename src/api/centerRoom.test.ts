import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import { centerRoomApi } from './centerRoom';

describe('centerRoomApi', () => {
  let mock: MockAdapter;
  beforeEach(() => { mock = new MockAdapter(api); });
  afterEach(() => { mock.restore(); });

  const radiologist = (id: string) => ({ id, user: { firstName: 'A', lastName: 'B', email: `${id}@x.com` } });

  it('getRoom unwraps the { data } envelope and returns contracts + coverages', async () => {
    mock.onGet('/centers/c1/room').reply(200, {
      data: {
        roomLeadRadiologistId: 'r1',
        contracts: [{ id: 'ct1', centerId: 'c1', radiologistId: 'r1', startDate: '2026-01-01', endDate: '2027-01-01', isActive: true, terms: null, createdAt: '2026-01-01', radiologist: radiologist('r1') }],
        coverages: [{ id: 'cv1', centerId: 'c1', radiologistId: 'r2', addedById: 'r1', status: 'ACCEPTED', isActive: true, startedAt: '2026-02-01', endedAt: null, createdAt: '2026-02-01', radiologist: radiologist('r2') }],
        weekdayAssignments: [{ radiologistId: 'r1', weekdays: [1, 4], durationHours: 12 }],
      },
    });
    const room = await centerRoomApi.getRoom('c1');
    expect(room.contracts).toHaveLength(1);
    expect(room.coverages).toHaveLength(1);
    expect(room.roomLeadRadiologistId).toBe('r1');
    expect(room.contracts[0].radiologist.user.email).toBe('r1@x.com');
    expect(room.weekdayAssignments).toEqual([{ radiologistId: 'r1', weekdays: [1, 4], durationHours: 12 }]);
  });

  it('getMyLeadRooms returns rooms led by the signed-in radiologist', async () => {
    mock.onGet('/center-room/my-room-leads').reply(200, {
      data: [{ id: 'c1', name: 'Center One', roomLeadRadiologistId: 'r1', contractedDailyQuota: null }],
    });

    expect(await centerRoomApi.getMyLeadRooms()).toEqual([
      { id: 'c1', name: 'Center One', roomLeadRadiologistId: 'r1', contractedDailyQuota: null },
    ]);
  });

  it('searchCoverageCandidates sends the room and term to the scoped endpoint', async () => {
    mock.onGet('/center-room/coverage-candidates').reply((config) => {
      expect(config.params).toEqual({ centerId: 'c1', search: 'Doc' });
      return [200, { data: [{ id: 'r2', user: radiologist('r2').user }] }];
    });

    expect(await centerRoomApi.searchCoverageCandidates('c1', 'Doc')).toEqual([
      { id: 'r2', user: radiologist('r2').user },
    ]);
  });

  it('lists and responds to room coverage invitations', async () => {
    mock.onGet('/center-room/my-coverage-invitations').reply(200, {
      data: [{ id: 'cv1', status: 'PENDING' }],
    });
    mock.onPatch('/center-room/coverage/cv1/accept').reply(200, {
      data: { id: 'cv1', status: 'ACCEPTED', isActive: true },
    });
    mock.onPatch('/center-room/coverage/cv2/reject').reply(200, {
      data: { id: 'cv2', status: 'REJECTED', isActive: false },
    });

    await expect(centerRoomApi.getMyCoverageInvitations()).resolves.toMatchObject([
      { id: 'cv1', status: 'PENDING' },
    ]);
    await expect(centerRoomApi.acceptCoverageInvitation('cv1')).resolves.toMatchObject({
      status: 'ACCEPTED',
      isActive: true,
    });
    await expect(centerRoomApi.rejectCoverageInvitation('cv2')).resolves.toMatchObject({
      status: 'REJECTED',
      isActive: false,
    });
  });

  it('addCoverage posts the radiologistId', async () => {
    mock.onPost('/centers/c1/room/coverage').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ radiologistId: 'r2' });
      return [201, { data: { id: 'cv1', radiologistId: 'r2' } }];
    });
    expect((await centerRoomApi.addCoverage('c1', 'r2')).id).toBe('cv1');
  });

  it('removeCoverage DELETEs the coverage by id', async () => {
    mock.onDelete('/centers/c1/room/coverage/cv1').reply(200, { data: { id: 'cv1', isActive: false } });
    expect((await centerRoomApi.removeCoverage('c1', 'cv1')).isActive).toBe(false);
  });

  it('setWeekdayAssignment PATCHes the selected weekdays and duration', async () => {
    mock.onPatch('/centers/c1/room/schedule/r2').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ weekdays: [1, 4], durationHours: 12, startHour: 20, modality: 'MRI' });
      return [200, { data: { radiologistId: 'r2', weekdays: [1, 4], durationHours: 12, startHour: 20 } }];
    });

    expect(await centerRoomApi.setWeekdayAssignment('c1', 'r2', [1, 4], 12, 20, 'MRI')).toEqual({
      radiologistId: 'r2',
      weekdays: [1, 4],
      durationHours: 12,
      startHour: 20,
    });
  });

  it('setLead PATCHes the chosen radiologistId', async () => {
    mock.onPatch('/centers/c1/room/lead').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ radiologistId: 'r1' });
      return [200, { data: { id: 'c1', roomLeadRadiologistId: 'r1' } }];
    });
    expect((await centerRoomApi.setLead('c1', 'r1')).roomLeadRadiologistId).toBe('r1');
  });

  it('setQuota PATCHes a number or null to clear the cap', async () => {
    mock.onPatch('/centers/c1/room/quota').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ quota: 5 });
      return [200, { data: { id: 'c1', contractedDailyQuota: 5 } }];
    });
    expect((await centerRoomApi.setQuota('c1', 5)).contractedDailyQuota).toBe(5);

    mock.onPatch('/centers/c1/room/quota').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ quota: null });
      return [200, { data: { id: 'c1', contractedDailyQuota: null } }];
    });
    expect((await centerRoomApi.setQuota('c1', null)).contractedDailyQuota).toBeNull();
  });
});
