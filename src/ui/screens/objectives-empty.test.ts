import { describe, expect, it } from 'vitest';
import { newEmptyState } from '@core/index';
import { objectivesView } from './objectives';

describe('objectivesView empty state', () => {
  it('shows the single "No objectives at this time." line for chapter 1 with an empty garrison', () => {
    const v = objectivesView({ ...newEmptyState(), chapter: 1, garrison: [] });
    expect(v.lines).toEqual(['No objectives at this time.']);
    expect(v.canAdvance).toBe(false);
  });
});

describe('objectivesView in the last chapter, which has no objectives', () => {
  const last = { ...newEmptyState(), chapter: 5, garrison: [{ id: 'a', experience: 100, characterName: 'Fiara' }] };

  it('says a beaten game is completed and what can still be done', () => {
    const v = objectivesView({ ...last, completeTime: 1 });
    expect(v.lines).toEqual(['You completed the game!', 'You can still Enter Battleground and Enter Portal from the Garrison.']);
    expect(v.canAdvance).toBe(false);
  });

  // Reached only by an edited, imported or tester save: the game itself begins chapter 5 with the Eternal Void beaten.
  it('says the Eternal Void still waits when it is not beaten', () => {
    expect(objectivesView(last).lines).toEqual(['The dark menace still awaits you on the other side of the portal ...']);
  });
});
