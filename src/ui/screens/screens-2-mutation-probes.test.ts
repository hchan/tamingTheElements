import { seedSfc32 } from '@core/index';
import { describe, expect, it } from 'vitest';
import { buildMatchSetup, toggleSelection } from './garrison-model';
import { createTeam, removeAt, randomFill, setSize } from './pick-model';
import { nextRatingStep } from './titles';

// Gaps found by hand mutation (mutation-probe-game-input-ui-2-1216), moved out of src/game so game does not import ui.
describe('titles', () => {
  it('nextRatingStep at exactly a threshold points to the step after it', () => {
    expect(nextRatingStep(1600)).toEqual({ at: 1700, title: 'Gale Rider' });
    expect(nextRatingStep(1599)).toEqual({ at: 1600, title: 'Tide Caller' });
  });
});

describe('pick-model', () => {
  it('a negative size gives an empty team; randomFill clamps an out-of-range rng; removeAt ignores a negative index', () => {
    const t = createTeam(2);
    setSize(t, -3);
    expect(t.slots).toEqual([]);
    const hi = createTeam(2);
    expect(randomFill(hi, ['a', 'b'], () => 1).ok).toBe(true);
    expect(hi.slots[0]).toEqual({ hero: 'b', mine: true });
    const lo = createTeam(2);
    expect(randomFill(lo, ['a', 'b'], () => -0.5).ok).toBe(true);
    expect(lo.slots[0]).toEqual({ hero: 'a', mine: true });
    const r = createTeam(2);
    r.slots[0] = { hero: 'x', mine: true };
    r.slots[1] = { hero: 'y', mine: true };
    removeAt(r, -1);
    expect(r.slots.map((s) => s?.hero)).toEqual(['x', 'y']);
  });
});

describe('garrison-model', () => {
  const g = (id: string, characterName: string) => ({ id, characterName, experience: 0, createdTime: 0, lastModifiedTime: 0 });
  it('chapter 2 is still single select; a selection of unknown ids builds no match', () => {
    expect(toggleSelection({ order: ['a'] }, 'b', 2).order).toEqual(['b']);
    const save = { chapter: 1, garrison: [g('a', 'Fiara')] };
    expect(buildMatchSetup('battle', save, { order: ['zzz'] }, seedSfc32(1, 'meta'))).toBeNull();
  });
});
