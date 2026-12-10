import { describe, expect, it } from 'vitest';
import { memoryStore } from './memory-store-kit';
import { getTutorialDone, setTutorialDone } from './tutorial-setting';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

describe('tutorialDone flag', () => {
  it('defaults to false and round-trips', () => {
    const s = memoryStore();
    expect(getTutorialDone(s)).toBe(false);
    setTutorialDone(true, s);
    expect(getTutorialDone(s)).toBe(true);
    setTutorialDone(false, s);
    expect(getTutorialDone(s)).toBe(false);
  });
  it('survives missing or throwing storage', () => {
    const boom: Store = {
      getItem: () => {
        throw new Error('x');
      },
      setItem: () => {
        throw new Error('x');
      },
    };
    expect(getTutorialDone(undefined)).toBe(false);
    expect(getTutorialDone(boom)).toBe(false);
    expect(() => {
      setTutorialDone(true, boom);
    }).not.toThrow();
  });
});
