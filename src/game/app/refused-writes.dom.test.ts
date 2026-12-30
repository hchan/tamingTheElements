import { afterEach, describe, expect, it, vi } from 'vitest';
import { firstRunHint, firstRunSeen, markFirstRunSeen } from './first-run-hint';
import { isHeroLessonDone, markHeroLessonDone } from '../platform/hero-lesson-done';
import { practicePointerWanted, retirePracticePointer } from '../platform/practice-pointer';
import { getTutorialDone, setTutorialDone } from '../platform/tutorial-setting';
import { readVolumes, writeVolume } from '../platform/volume-setting';
import { safeLocalStorage } from '../platform/storage/local-save-store';

const full = (): void => {
  vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
};

describe('storage that reads but refuses writes: a choice still holds until the page goes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('keeps the first-fight card away after Got it', () => {
    full();
    firstRunHint()?.querySelector('button')?.click();
    expect(firstRunSeen()).toBe(true);
    expect(firstRunHint()).toBeNull();
  });

  it('keeps the Tour controls row away once shown', () => {
    full();
    markFirstRunSeen();
    expect(firstRunSeen()).toBe(true);
  });

  it('retires the Practice pointer and remembers the lessons', () => {
    full();
    retirePracticePointer();
    setTutorialDone(true);
    markHeroLessonDone('fiara');
    expect([practicePointerWanted(), getTutorialDone(), isHeroLessonDone('fiara')]).toEqual([false, true, true]);
  });

  it('keeps a volume choice', () => {
    full();
    writeVolume('music', 0.2, safeLocalStorage());
    expect(readVolumes(safeLocalStorage()).music).toBe(0.2);
  });

  it('gives way to a later write the storage accepts', () => {
    full();
    writeVolume('music', 0.2, safeLocalStorage());
    vi.restoreAllMocks();
    writeVolume('music', 0.6, safeLocalStorage());
    expect(readVolumes(safeLocalStorage()).music).toBe(0.6);
  });
});
