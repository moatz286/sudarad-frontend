// lib/concurrency.ts

/**
 * Returns a function that runs async tasks with at most `max` in flight at a
 * time; extra tasks wait their turn in FIFO order. A task's result (or error)
 * is passed through to its caller.
 */
export function createLimiter(max: number) {
  let active = 0;
  const waiting: Array<() => void> = [];

  const startNext = () => {
    while (active < max && waiting.length > 0) {
      active++;
      waiting.shift()!();
    }
  };

  return <T>(task: () => Promise<T>): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      waiting.push(() => {
        task()
          .then(resolve, reject)
          .finally(() => {
            active--;
            startNext();
          });
      });
      startNext();
    });
}
