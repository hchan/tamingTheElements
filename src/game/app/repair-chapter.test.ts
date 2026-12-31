import { describe, expect, it } from 'vitest';
import { applyMatchResult, newEmptyState, objectivesMet, seedSfc32, type ResultSave, type SaveV2 } from '@core/index';
import { toCoreSetup } from './flow-helpers';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { SAVE_KEY, createMemoryStorage } from '../platform/storage/save-store';

const withXp = (...xp: number[]): SaveV2 => ({
  ...newEmptyState(),
  savedAt: 40,
  chapter: 3,
  garrison: xp.map((experience, i) => ({ id: `h${String(i)}`, characterName: 'Fiara', experience })),
});

async function loadDamaged(stored: Record<string, unknown>): Promise<SaveV2> {
  const storage = createMemoryStorage({ [SAVE_KEY]: JSON.stringify(stored) });
  const r = await createLocalSaveStore(storage, () => 50, () => undefined).load();
  if (!r.ok) throw new Error('not loaded');
  // Round trip: what was written back loads the same.
  const again = await createLocalSaveStore(storage, () => 60).load();
  expect(again).toEqual(r);
  return r.value;
}

/** The player's first hero wins a fight against `foe`. */
function win(save: SaveV2): SaveV2 {
  const setup = toCoreSetup({ mode: 'battle', heroes: save.garrison.slice(0, 1), opponents: save.garrison.slice(0, 1) }, save, 1);
  const outcome = { winner: 0, practice: false, activeIndex: 0, capturedIndices: [] };
  return applyMatchResult(save as SaveV2 & ResultSave, setup, outcome, seedSfc32(1, 'meta'), { now: () => 70 }).save;
}

describe('a damaged chapter is put back to one that fits the heroes', () => {
  it.each([
    [[1], 1],
    [[5, 2], 1],
    [[6], 2],
    [[20, 7], 2],
    [[21], 3],
    [[60, 12], 4],
    [[5000], 4],
  ])('heroes with %j experience: chapter %i, and a win takes none away', async (xp, chapter) => {
    const save = await loadDamaged({ ...withXp(...xp), chapter: 99 });
    expect(save.chapter).toBe(chapter);
    if ((xp[0] ?? 0) <= 100) expect(win(save).garrison[0]?.experience).toBeGreaterThanOrEqual(xp[0] ?? 0);
  });

  it('a completed game goes back to the last chapter', async () => {
    const save = await loadDamaged({ ...withXp(100), chapter: 'x', completeTime: 30 });
    expect(save.chapter).toBe(5);
    expect(win(save).garrison[0]?.experience).toBe(100);
  });

  it('the chapter can still be finished', async () => {
    expect(objectivesMet(await loadDamaged({ ...withXp(5), chapter: -1 }))).toBe(true);
  });

  it('with no heroes left there is no chapter to guess', async () => {
    expect((await loadDamaged({ ...withXp(), chapter: 99 })).chapter).toBe(0);
  });
});
