import { describe, expect, it } from 'vitest';
import * as hook from './test-hook';
import { counted, listenerCount, teardown } from './test-hook-support';

describe('test-hook-support', () => {
  it('re-exports the same helpers from test-hook', () => {
    expect(hook.counted).toBe(counted);
    expect(hook.listenerCount).toBe(listenerCount);
    expect(hook.teardown).toBe(teardown);
  });

  it('tallies adds and removes and still forwards them to the target', () => {
    const calls: string[] = [];
    const target = {
      addEventListener: (...a: unknown[]) => void calls.push(`add:${String(a[0])}`),
      removeEventListener: (...a: unknown[]) => void calls.push(`remove:${String(a[0])}`),
      label: 'x',
      hello(): string {
        return this.label;
      },
    };
    const before = listenerCount.n;
    const wrapped = counted(target);
    const fn = (): void => undefined;
    wrapped.addEventListener('a', fn);
    wrapped.addEventListener('b', fn);
    expect(listenerCount.n).toBe(before + 2);
    wrapped.removeEventListener('a', fn);
    expect(listenerCount.n).toBe(before + 1);
    expect(calls).toEqual(['add:a', 'add:b', 'remove:a']);
    expect(wrapped.label).toBe('x');
    expect(wrapped.hello()).toBe('x');
    wrapped.removeEventListener('b', fn);
    expect(listenerCount.n).toBe(before);
  });

  it('starts with a resolved teardown latch', async () => {
    await expect(teardown.settled).resolves.toBeUndefined();
  });
});
