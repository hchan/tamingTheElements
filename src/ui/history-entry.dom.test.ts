import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { entryState, keepWatched } from '@ui/history-entry';

describe('history entry state', () => {
  beforeEach(() => { window.history.replaceState(null, ''); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('reads an entry with no state as empty', () => {
    expect(entryState()).toEqual({});
  });

  it('adds the watched replay beside where the page was opened from', () => {
    window.history.replaceState({ openedFrom: 'history' }, '');
    keepWatched('replay-1');
    expect(entryState()).toEqual({ openedFrom: 'history', watched: 'replay-1' });
  });

  it('does not invent an openedFrom', () => {
    keepWatched('replay-1');
    expect(Object.keys(window.history.state as object)).toEqual(['watched']);
  });

  it('drops the older replay when the browser refuses the new one', () => {
    window.history.replaceState({ openedFrom: 'menu', watched: 'old' }, '');
    const real = window.history.replaceState.bind(window.history);
    vi.spyOn(window.history, 'replaceState').mockImplementation((data: unknown, unused: string) => {
      if ((data as { watched?: unknown }).watched !== undefined) throw new Error('DataCloneError: too big');
      real(data, unused);
    });
    keepWatched('huge');
    expect(entryState()).toEqual({ openedFrom: 'menu' });
  });
});
