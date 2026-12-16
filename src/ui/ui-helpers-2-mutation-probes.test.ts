import { describe, expect, it } from 'vitest';
import { buttonStates, toggleSelection } from './screens/garrison-model';
import { nextRatingStep } from './screens/titles';
import { worldTourMap } from './screens/world-tour-map-model';

// Cases found missing by mutation probing (ideas/done/mutation-probe-ui-helpers-1216.md).
describe('ui helper mutation probes 2', () => {
  it('nextRatingStep: a rating exactly on a step already holds it, so the next step is above', () => {
    expect(nextRatingStep(1600)).toEqual({ at: 1700, title: 'Gale Rider' });
    expect(nextRatingStep(1900)).toBeNull();
  });

  it('worldTourMap: a stage past the path (not won) has no next stage and zero to boss', () => {
    const m = worldTourMap(['water', 'fire', 'void'], 5, false);
    expect(m.nextStage).toBeNull();
    expect(m.stagesToBoss).toBe(0);
  });

  it('toggleSelection: chapter 2 is still single select, chapter 3 toggles', () => {
    expect(toggleSelection({ order: ['a'] }, 'b', 2).order).toEqual(['b']);
    expect(toggleSelection({ order: ['a'] }, 'b', 3).order).toEqual(['a', 'b']);
  });

  it('buttonStates: portal needs three selected, two give the need-three message', () => {
    const two = buttonStates(4, 2).portal;
    expect(two.enabled).toBe(false);
    expect(two.message).toContain('Only 2 heroes selected');
    expect(buttonStates(4, 3).portal).toEqual({ enabled: true, message: null });
  });
});
