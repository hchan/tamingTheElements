/** Board, World Tour and Controls learn of a second tab's writes through this watcher. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchStoredKey } from './watch-stored-key';

const stops: (() => void)[] = [];
const watch = (key: string, onChange: () => void): (() => void) => {
  const stop = watchStoredKey(key, onChange);
  stops.push(stop);
  return stop;
};
const otherTab = (init: StorageEventInit): void => {
  window.dispatchEvent(new StorageEvent('storage', init));
};

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
});

describe('watchStoredKey', () => {
  it('reports each write and the removal of the watched key', () => {
    const seen = vi.fn();
    watch('tte.a', seen);
    otherTab({ key: 'tte.a', oldValue: null, newValue: '1' });
    otherTab({ key: 'tte.a', oldValue: '1', newValue: '2' });
    otherTab({ key: 'tte.a', oldValue: '2', newValue: null });
    expect(seen).toHaveBeenCalledTimes(3);
  });

  it('ignores other keys, including ones that only share its beginning', () => {
    const seen = vi.fn();
    watch('tte.a', seen);
    for (const key of ['tte.b', 'tte.a.backup', 'tte.', 'TTE.A', '']) otherTab({ key, newValue: '1' });
    expect(seen).not.toHaveBeenCalled();
  });

  // A cleared storage arrives with a null key. The game never clears it, so this is site data removed by hand.
  it('does not report another tab clearing the whole storage', () => {
    const seen = vi.fn();
    watch('tte.a', seen);
    otherTab({ key: null });
    expect(seen).not.toHaveBeenCalled();
  });

  it('stops after unsubscribe, leaving other watchers of the same key and callback in place', () => {
    const seen = vi.fn();
    const first = watch('tte.a', seen);
    watch('tte.a', seen);
    first();
    first(); // a second unsubscribe takes nobody else's watch with it
    otherTab({ key: 'tte.a', newValue: '1' });
    expect(seen).toHaveBeenCalledTimes(1);
  });
});
