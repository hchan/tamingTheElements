// @vitest-environment happy-dom
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { describe, expect, it } from 'vitest';
import type { Result, SaveStore } from '../platform/storage/save-store';
import { appendTourClearTitle, recordTourClear } from './tour-clears';

function stub(initial: SaveV2, failLoad = false): { store: SaveStore; saved: SaveV2[] } {
  const saved: SaveV2[] = [];
  const bad = { ok: false, error: { kind: 'corrupt', message: 'x' } } as Result<SaveV2>;
  const store: SaveStore = {
    load: () => Promise.resolve(failLoad ? bad : { ok: true, value: saved.at(-1) ?? initial }),
    save: (s) => { saved.push(s); return Promise.resolve({ ok: true, value: s }); },
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true, value: '' }),
    importJson: () => Promise.resolve(bad),
  };
  return { store, saved };
}

describe('recordTourClear', () => {
  it('adds one per call, keeping the rest of the save', async () => {
    const { store, saved } = stub({ ...newEmptyState(), chapter: 3 });
    expect(await recordTourClear(store)).toBe(1);
    expect(await recordTourClear(store)).toBe(2);
    expect(saved.at(-1)).toMatchObject({ tourClears: 2, chapter: 3 });
  });
  it('skips quietly when the save cannot be read', async () => {
    const { store, saved } = stub(newEmptyState(), true);
    expect(await recordTourClear(store)).toBeNull();
    expect(saved).toHaveLength(0);
  });
});

describe('appendTourClearTitle', () => {
  it('shows the title for the count, after the pending save', async () => {
    const card = document.createElement('div');
    let order = '';
    const ready = Promise.resolve().then(() => { order += 'saved,'; });
    await appendTourClearTitle(card, ready, () => { order += 'load'; return Promise.resolve(3); });
    expect(order).toBe('saved,load');
    expect(card.querySelector('#tourClearTitle')?.textContent).toBe('Tour: Tour Veteran');
  });
  it('adds nothing with no clears or no save', async () => {
    const a = document.createElement('div');
    const b = document.createElement('div');
    await appendTourClearTitle(a, undefined, () => Promise.resolve(0));
    await appendTourClearTitle(b, undefined, () => Promise.resolve(null));
    expect(a.children).toHaveLength(0);
    expect(b.children).toHaveLength(0);
  });
});
