// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { PRACTICE_POINTER_KEY, practicePointerWanted, retirePracticePointer, watchLessonVisits } from './practice-pointer';
import { setTutorialDone } from './tutorial-setting';

afterEach(() => {
  window.localStorage.clear();
  window.location.hash = '';
});

const blocked = {
  getItem: (): string => {
    throw new Error('blocked');
  },
  setItem: (): void => {
    throw new Error('blocked');
  },
};

describe('the pointer to Practice for new players', () => {
  it('is wanted on a fresh store and not after it is retired', () => {
    expect(practicePointerWanted()).toBe(true);
    retirePracticePointer();
    expect(window.localStorage.getItem(PRACTICE_POINTER_KEY)).toBe('1');
    expect(practicePointerWanted()).toBe(false);
  });

  it('is not wanted once Practice is finished', () => {
    setTutorialDone(true);
    expect(practicePointerWanted()).toBe(false);
  });

  it('survives a damaged, blocked or missing store', () => {
    window.localStorage.setItem(PRACTICE_POINTER_KEY, '{junk');
    expect(practicePointerWanted()).toBe(true);
    expect(practicePointerWanted(blocked)).toBe(true);
    expect(() => { retirePracticePointer(blocked); }).not.toThrow();
  });

  it('counts a lesson that is opened, not other pages', () => {
    // A fresh window-like object each time: the watcher installs once per window.
    const win = (hash: string): { w: Window; go: (h: string) => void } => {
      let fire = (): void => undefined;
      const location = { hash };
      const w = { location, addEventListener: (_t: string, fn: () => void) => { fire = fn; } } as unknown as Window;
      return { w, go: (h) => { location.hash = h; fire(); } };
    };
    const a = win('#main');
    watchLessonVisits(a.w);
    a.go('#tour');
    expect(practicePointerWanted()).toBe(true);
    a.go('#tutorial/fiara');
    expect(practicePointerWanted()).toBe(false);
    window.localStorage.clear();
    watchLessonVisits(win('#tutorial').w);
    expect(practicePointerWanted()).toBe(false);
  });
});
