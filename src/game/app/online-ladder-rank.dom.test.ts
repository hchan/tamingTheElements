import { describe, expect, it } from 'vitest';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import type { Result, SaveStore } from '../platform/storage/save-store';
import { createLadderRecorder, showRankRow } from './online-ladder';
import { RATING_START } from './rating-elo';
import { RESULTS_RANK_TITLE_ID } from '@ui/screens/results-title';
import { titleForRating } from '@ui/screens/titles';

const NOW = Date.UTC(2026, 10, 30);

function stub(): SaveStore {
  let cur: SaveV2 = newEmptyState();
  const bad = { ok: false, error: { kind: 'corrupt', message: 'x' } } as Result<SaveV2>;
  return {
    load: () => Promise.resolve({ ok: true, value: cur }),
    save: (s) => { cur = s; return Promise.resolve({ ok: true, value: s }); },
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true, value: '' }),
    importJson: () => Promise.resolve(bad),
  };
}

describe('online results rank row', () => {
  it('the recorder resolves to the saved ladder, the same one on a repeat', async () => {
    const store = stub();
    const rec = createLadderRecorder(() => store, () => NOW);
    const first = await rec(1, 0, 0);
    expect(first).toEqual({ season: '2026-S4', rating: RATING_START + 16 });
    expect(await rec(1, 0, 0)).toEqual(first);
  });

  it('shows the rank title from the saved rating, replaces it, and clears it', async () => {
    const root = document.createElement('div');
    const store = stub();
    const l = await createLadderRecorder(() => store, () => NOW)(1, 0, 0);
    showRankRow(root, l);
    showRankRow(root, l);
    const rows = root.querySelectorAll(`#${RESULTS_RANK_TITLE_ID}`);
    const title = titleForRating(RATING_START + 16);
    expect(title).not.toBeNull();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.textContent).toBe(`Rank: ${String(title)}`);
    showRankRow(root, null);
    expect(root.querySelector(`#${RESULTS_RANK_TITLE_ID}`)).toBeNull();
  });
});
