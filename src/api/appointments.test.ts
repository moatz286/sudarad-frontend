import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from './axios';
import { getCenterAppointments, confirmAppointment, declineAppointment } from './appointments';

describe('appointments api', () => {
  let mock: MockAdapter;
  beforeEach(() => { mock = new MockAdapter(api); });
  afterEach(() => { mock.restore(); });

  it('lists with an optional status filter and unwraps the envelope', async () => {
    mock.onGet('/appointments/center', { params: { status: 'PENDING' } }).reply(200, { data: [{ id: 'a1' }] });
    expect(await getCenterAppointments('PENDING')).toEqual([{ id: 'a1' }]);
  });

  it('confirms with the exact time and optional note', async () => {
    mock.onPost('/appointments/a1/confirm').reply(200, {});
    await confirmAppointment('a1', '2030-01-01T09:00:00.000Z', 'Bring ID');
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ confirmedFor: '2030-01-01T09:00:00.000Z', centerNote: 'Bring ID' });
  });

  it('declines with a note', async () => {
    mock.onPost('/appointments/a1/decline').reply(200, {});
    await declineAppointment('a1', 'Fully booked');
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ centerNote: 'Fully booked' });
  });
});
