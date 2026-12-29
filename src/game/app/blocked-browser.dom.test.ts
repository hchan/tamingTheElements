/**
 * What a browser refuses must not break a screen. The World Tour and Board notes say "keep this tab open" when storage
 * refuses, so a run must survive leaving the screen and coming back; a refused `getGamepads` must not stop the join-in.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { CharacterId } from '@core/index';
import { newBoardRun } from './board-run';
import { BoardKeeper, openBoardRun } from './board-save';
import { watchJoinPads } from './join-in-pad';
import { startRun } from './tour-model';
import { TOUR_NOT_SAVED, TourSaveState } from './tour-save-note';
import { TOUR_KEY, browserTourStorage, loadRun, saveRun, type TourStorage } from './tour-store';

const realStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
afterEach(() => {
  if (realStorage) Object.defineProperty(globalThis, 'localStorage', realStorage);
});

function blockLocalStorage(): void {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: () => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    },
  });
}

const team = ['fiara', 'rokcore', 'curomo'] as CharacterId[];

describe('a run with storage refused', () => {
  it('is still there when the World Tour is opened again, and still says it is not saved', () => {
    blockLocalStorage();
    const run = startRun(team, 11);
    new TourSaveState(browserTourStorage()).save(run);

    const reopened = new TourSaveState(browserTourStorage());
    expect(reopened.read()).toEqual(run);
    const card = document.createElement('div');
    reopened.mark(card);
    expect(card.textContent).toBe(TOUR_NOT_SAVED);

    reopened.clear();
    expect(new TourSaveState(browserTourStorage()).read()).toBeUndefined();
  });

  it('is still there when the Board is opened again', () => {
    blockLocalStorage();
    new BoardKeeper().keep(newBoardRun(42));
    expect(openBoardRun(7, false)).toMatchObject({ seed: 42, resumed: true });
  });

  it('gives way to a run another tab has stored since', () => {
    const map = new Map<string, string>();
    let full = false;
    const storage: TourStorage = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => {
        if (full) throw new DOMException('full', 'QuotaExceededError');
        map.set(k, v);
      },
      removeItem: (k) => {
        map.delete(k);
      },
    };
    saveRun(storage, startRun(team, 1));
    full = true;
    expect(saveRun(storage, startRun(team, 2))).toBe(false);
    expect(loadRun(storage)).toEqual(startRun(team, 2));

    const other = new Map<string, string>();
    saveRun({ ...storage, setItem: (k, v) => void other.set(k, v) }, startRun(team, 3));
    map.set(TOUR_KEY, other.get(TOUR_KEY) ?? '');
    expect(loadRun(storage)).toEqual(startRun(team, 3));
  });
});

describe('a browser that refuses the gamepad', () => {
  const real = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');
  afterEach(() => {
    if (real) Object.defineProperty(navigator, 'getGamepads', real);
    else Reflect.deleteProperty(navigator, 'getGamepads');
  });

  it('still opens the join-in watch', () => {
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => {
        throw new DOMException('Access to the feature "gamepad" is disallowed.', 'SecurityError');
      },
    });
    const nothing = (): void => undefined;
    const root = document.createElement('div');
    expect(() => {
      watchJoinPads({ root, say: nothing, press: nothing, cancel: nothing, phase: () => 'open' })();
    }).not.toThrow();
  });
});
