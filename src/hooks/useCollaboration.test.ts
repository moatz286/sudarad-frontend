import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../api/axios', () => ({ default: api, getAccessToken: () => null }));
vi.mock('socket.io-client', () => ({ io: vi.fn() }));

import { useCollaboration } from './useCollaboration';

describe('useCollaboration — chat history', () => {
  beforeEach(() => vi.clearAllMocks());

  it('attributes persisted messages using the fields the backend actually stores (radiologistId / userId)', async () => {
    api.get.mockResolvedValue({
      data: [
        { text: 'hello', sentAt: '2026-11-17T10:00:00.000Z', radiologistId: 'rad-1', userId: 'user-1' },
        { text: 'hi back', sentAt: '2026-11-17T10:01:00.000Z', radiologistId: 'rad-2', userId: 'user-2' },
      ],
    });

    const { result } = renderHook(() => useCollaboration({ consultationId: 'c-1' }));

    await waitFor(() => expect(result.current.messages).toHaveLength(2));
    expect(api.get).toHaveBeenCalledWith('/collaboration/consultations/c-1/messages');
    expect(result.current.messages[0]).toMatchObject({ senderId: 'rad-1', senderUserId: 'user-1', message: { text: 'hello' } });
    expect(result.current.messages[1]).toMatchObject({ senderId: 'rad-2', senderUserId: 'user-2' });
  });

  it('also accepts a { data: [...] } envelope', async () => {
    api.get.mockResolvedValue({
      data: { data: [{ text: 'x', sentAt: '2026-11-17T10:00:00.000Z', radiologistId: 'rad-1', userId: 'user-1' }] },
    });

    const { result } = renderHook(() => useCollaboration({ consultationId: 'c-1' }));

    await waitFor(() => expect(result.current.messages).toHaveLength(1));
  });
});
