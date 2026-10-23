import { describe, it, expect } from 'vitest';
import { createLimiter } from './concurrency';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('createLimiter', () => {
  it('never runs more than `max` tasks at once', async () => {
    const limit = createLimiter(3);
    let active = 0;
    let peak = 0;
    const task = async () => {
      active++;
      peak = Math.max(peak, active);
      await sleep(5);
      active--;
    };

    await Promise.all(Array.from({ length: 12 }, () => limit(task)));

    expect(peak).toBe(3);
  });

  it('starts waiting tasks in the order they were submitted', async () => {
    const limit = createLimiter(1);
    const started: number[] = [];
    await Promise.all(
      [0, 1, 2, 3].map((n) =>
        limit(async () => {
          started.push(n);
          await sleep(1);
        }),
      ),
    );
    expect(started).toEqual([0, 1, 2, 3]);
  });

  it('passes results and errors back to the right caller', async () => {
    const limit = createLimiter(2);
    const results = await Promise.allSettled([
      limit(async () => 'a'),
      limit(async () => {
        throw new Error('boom');
      }),
      limit(async () => 'c'),
    ]);
    expect(results[0]).toEqual({ status: 'fulfilled', value: 'a' });
    expect(results[1].status).toBe('rejected');
    expect(results[2]).toEqual({ status: 'fulfilled', value: 'c' });
  });

  it('frees the slot of a failed task so later tasks still run', async () => {
    const limit = createLimiter(1);
    await expect(
      limit(async () => {
        throw new Error('fail');
      }),
    ).rejects.toThrow('fail');
    await expect(limit(async () => 'still works')).resolves.toBe('still works');
  });
});
