import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const navigate = vi.fn();
const logout = vi.fn();

vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('./useAuth', () => ({ useAuth: () => ({ logout }) }));

import { useLogout } from './useLogout';

describe('useLogout', () => {
  beforeEach(() => {
    navigate.mockReset();
    logout.mockReset();
  });

  it('does not navigate to /login until logout has finished (no login → dashboard → login bounce)', async () => {
    let finishLogout!: () => void;
    logout.mockReturnValue(new Promise<void>((resolve) => { finishLogout = resolve; }));
    const { result } = renderHook(() => useLogout());

    let done!: Promise<void>;
    act(() => { done = result.current(); });

    // the logout request is still in flight: the session is not cleared yet
    expect(logout).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();

    await act(async () => { finishLogout(); await done; });

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('still goes to /login after logout resolves normally', async () => {
    logout.mockResolvedValue(undefined);
    const { result } = renderHook(() => useLogout());

    await act(async () => { await result.current(); });

    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
