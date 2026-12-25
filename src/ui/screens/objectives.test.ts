import { describe, expect, it } from 'vitest';
import { CAPTURE_HEALTH_FRACTION, newEmptyState } from '@core/index';
import { advancedSave, captureNotice, objectivesView } from './objectives';

const base = {
  ...newEmptyState(),
  chapter: 1,
  garrison: [{ id: 'a', experience: 1, characterName: 'Fiara' }],
};
const met = { ...base, garrison: [{ id: 'a', experience: 5, characterName: 'Fiara' }] };

describe('objectivesView', () => {
  it('is empty for no save or chapter 0', () => {
    expect(objectivesView(null)).toMatchObject({ lines: [], canAdvance: false });
    expect(objectivesView(newEmptyState()).canAdvance).toBe(false);
  });

  it('shows progress without advance when not met', () => {
    const v = objectivesView(base);
    expect(v.title).toBe('Chapter 1 Objectives');
    expect(v.lines).toEqual([
      'Current level of your elemental in your Garrison : 1',
      'You need to level this elemental 4 levels to meet the objectives of this chapter',
    ]);
    expect(v.canAdvance).toBe(false);
  });

  it('allows advance when met', () => {
    expect(objectivesView(met).canAdvance).toBe(true);
  });

  it('says the chapter 1 objective is done once it is met', () => {
    expect(objectivesView(met).lines).toEqual([
      'Current level of your elemental in your Garrison : 5',
      'This elemental has reached level 5 - objective complete',
    ]);
  });

  // The core prints `5 - level`, so a chapter 1 elemental past level 5 (an edited or granted save) reads as a negative count.
  it.each([8, 20])('never asks for a negative number of levels (experience %d)', (experience) => {
    const v = objectivesView({ ...base, garrison: [{ id: 'a', experience, characterName: 'Fiara' }] });
    expect(v.lines[1]).toBe('This elemental has reached level 5 - objective complete');
    expect(v.canAdvance).toBe(false); // the core's legacy rule advances at exactly level 5
  });

  it('uses the singular for one level and one character', () => {
    const at = (experience: number, i: number): (typeof base.garrison)[number] => ({ id: String(i), experience, characterName: 'Fiara' });
    expect(objectivesView({ ...base, garrison: [at(4, 0)] }).lines[1]).toBe(
      'You need to level this elemental 1 level to meet the objectives of this chapter',
    );
    expect(objectivesView({ ...base, chapter: 2, garrison: [at(20, 0), at(20, 1)] }).lines).toEqual([
      'Garrison size: 2 - you need to snag 1 more character',
      'Number of Level 10 Characters: 2 - you need to level 1 more character to Level 10',
    ]);
    expect(objectivesView({ ...base, chapter: 3, garrison: [at(50, 0), at(50, 1)] }).lines).toEqual([
      'Number of Level 15 Characters: 2 - you need to level 1 more character to Level 15',
    ]);
    expect(objectivesView({ ...base, chapter: 2, garrison: [at(1, 0)] }).lines[0]).toBe(
      'Garrison size: 1 - you need to snag 2 more characters',
    );
  });
});

describe('advancedSave', () => {
  it('increments chapter, or jumps to 5 when complete', () => {
    expect(advancedSave(met).chapter).toBe(2);
    expect(advancedSave({ ...met, completeTime: 1 }).chapter).toBe(5);
  });
});

describe('captureNotice', () => {
  it('says the enemy joins only when the shot hits and the fight is won', () => {
    // applyMatchResult adds captured heroes on a victory only.
    for (const chapter of [2, 3]) {
      const text = captureNotice(chapter, 'C')?.text ?? '';
      expect(text).toContain(`${String(CAPTURE_HEALTH_FRACTION * 100)}% health or less`);
      expect(text).toContain('if the shot hits and you win the fight');
    }
  });
  it('is absent in chapter 1 and says Snag unlocked! with the live key in chapter 2', () => {
    expect(captureNotice(1, 'C')).toBeNull();
    expect(captureNotice(0, 'C')).toBeNull();
    const n = captureNotice(2, 'V');
    expect(n?.title).toBe('Snag unlocked!');
    expect(n?.text).toContain('Press V');
    expect(n?.sprite).toBe('capture');
  });
  it('stays as a reminder in later chapters without the "new" wording', () => {
    const n = captureNotice(3, 'C');
    expect(n?.title).toBe('Snag ability');
    expect(n?.text).not.toContain('New ability');
  });
});
