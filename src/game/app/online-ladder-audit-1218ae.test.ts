import { describe, expect, it } from 'vitest';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import type { Result, SaveStore } from '../platform/storage/save-store';
import { createLadderRecorder, ladderResult } from './online-ladder';
import { RATING_START } from './rating-elo';

const NOW = Date.UTC(2026, 10, 30);
const bad = { ok: false, error: { kind: 'corrupt', message: 'x' } } as Result<SaveV2>;

function store(opts: { failSave?: boolean; throwLoad?: boolean } = {}): { s: SaveStore; saved: SaveV2[]; loads: () => number } {
  const saved: SaveV2[] = [];
  let loads = 0;
  const s: SaveStore = {
    load: () => {
      loads++;
      if (opts.throwLoad) throw new Error('boom');
      return Promise.resolve({ ok: true, value: saved.at(-1) ?? newEmptyState() });
    },
    save: (v) => { saved.push(v); return Promise.resolve(opts.failSave ? bad : { ok: true, value: v }); },
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true, value: '' }),
    importJson: () => Promise.resolve(bad),
  };
  return { s, saved, loads: () => loads };
}

describe('online ladder audit 1218ae', () => {
  it('ladderResult covers every side and winner', () => {
    expect(ladderResult(1, 1)).toBe('win');
    expect(ladderResult(0, 1)).toBe('loss');
    expect(ladderResult(2, 0)).toBe('draw');
  });
  it('returns the saved ladder, or null on a failed save, a throwing load or an invalid date', async () => {
    expect(await createLadderRecorder(() => store().s, () => NOW)(1, 0, 0)).toEqual({ season: '2026-S4', rating: RATING_START + 16 });
    expect(await createLadderRecorder(() => store({ failSave: true }).s, () => NOW)(1, 0, 0)).toBeNull();
    expect(await createLadderRecorder(() => store({ throwLoad: true }).s, () => NOW)(1, 0, 0)).toBeNull();
    const t = store();
    expect(await createLadderRecorder(() => t.s, () => Number.NaN)(1, 0, 0)).toBeNull();
    expect(t.saved).toHaveLength(0);
    const far = store();
    expect(await createLadderRecorder(() => far.s, () => Date.UTC(10000, 0, 1))(2, 0, 0)).toBeNull();
    expect(far.saved).toHaveLength(0);
  });
  it('a repeat call returns the same promise and loads once; other ids record separately', async () => {
    const t = store();
    const rec = createLadderRecorder(() => t.s, () => NOW);
    const a = rec(5, 0, 0);
    expect(rec(5, 1, 1)).toBe(a);
    await a;
    expect(t.loads()).toBe(1);
    await rec(6, 0, 1);
    expect(t.saved).toHaveLength(2);
    expect(t.saved[1]?.ladder.losses).toBe(1);
  });
});
