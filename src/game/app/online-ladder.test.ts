import { describe, expect, it } from 'vitest';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import type { Result, SaveStore } from '../platform/storage/save-store';
import { createLadderRecorder, ladderResult } from './online-ladder';
import { RATING_START } from './rating-elo';

const NOW = Date.UTC(2026, 10, 30); // 2026-S4

function stub(failLoad = false): { store: SaveStore; saved: SaveV2[] } {
  const saved: SaveV2[] = [];
  const bad = { ok: false, error: { kind: 'corrupt', message: 'x' } } as Result<SaveV2>;
  const store: SaveStore = {
    load: () => Promise.resolve(failLoad ? bad : { ok: true, value: saved.at(-1) ?? newEmptyState() }),
    save: (s) => { saved.push(s); return Promise.resolve({ ok: true, value: s }); },
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true, value: '' }),
    importJson: () => Promise.resolve(bad as Result<SaveV2>),
  };
  return { store, saved };
}

describe('online ladder wiring', () => {
  it('maps winners to results from my side; no winner is a draw', () => {
    expect(ladderResult(0, 0)).toBe('win');
    expect(ladderResult(1, 0)).toBe('loss');
    expect(ladderResult(-1, 1)).toBe('draw');
    expect(ladderResult(null, 0)).toBe('draw');
  });

  it('a win is saved with the rating up and a win counted', async () => {
    const { store, saved } = stub();
    await createLadderRecorder(() => store, () => NOW)(1, 0, 0);
    expect(saved).toHaveLength(1);
    expect(saved[0]?.ladder).toEqual({ season: '2026-S4', rating: RATING_START + 16, wins: 1, losses: 0 });
  });

  it('a draw against an equal opponent keeps the rating and counts nothing', async () => {
    const { store, saved } = stub();
    await createLadderRecorder(() => store, () => NOW)(2, 1, -1);
    expect(saved[0]?.ladder).toEqual({ season: '2026-S4', rating: RATING_START, wins: 0, losses: 0 });
  });

  it('a forfeit loss counts a loss; the same match id is recorded once', async () => {
    const { store, saved } = stub();
    const rec = createLadderRecorder(() => store, () => NOW);
    await rec(3, 0, 1);
    await rec(3, 0, 1);
    expect(saved).toHaveLength(1);
    expect(saved[0]?.ladder).toEqual({ season: '2026-S4', rating: RATING_START - 16, wins: 0, losses: 1 });
  });

  it('a failed load saves nothing and does not throw', async () => {
    const { store, saved } = stub(true);
    await createLadderRecorder(() => store, () => NOW)(4, 0, 0);
    expect(saved).toHaveLength(0);
  });
});
