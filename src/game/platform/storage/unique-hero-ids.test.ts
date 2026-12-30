import type { SaveV2 } from '@core/menu-index';
import { describe, expect, it } from 'vitest';
import type { Rebase, Result, SaveStore } from './save-store';
import { withUniqueHeroIds } from './unique-hero-ids';

const save = (...ids: string[]): SaveV2 => ({ garrison: ids.map((id, xp) => ({ id, xp })) }) as unknown as SaveV2;
const ids = (r: Result<SaveV2>): string[] => (r.ok ? r.value.garrison.map((g) => g.id) : []);

/** A store holding `stored`; `written` records what a save put down. */
function fake(stored: Result<SaveV2>) {
  const written: SaveV2[] = [];
  const rebases: (Rebase | undefined)[] = [];
  const store: SaveStore = {
    load: () => Promise.resolve(stored),
    save: (state, rebase) => {
      rebases.push(rebase);
      const out = rebase && stored.ok ? rebase(stored.value) : state;
      written.push(out);
      return Promise.resolve({ ok: true, value: out });
    },
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true, value: 'raw' }),
    importJson: () => Promise.resolve(stored),
  };
  return { store: withUniqueHeroIds(store), written, rebases };
}

describe('withUniqueHeroIds', () => {
  it('gives the second holder of an id its own, the first keeping it, heroes in order', async () => {
    const r = await fake({ ok: true, value: save('a', 'b', 'a', 'a') }).store.load();
    expect(ids(r)).toEqual(['a', 'b', 'a-2', 'a-3']);
    expect(r.ok && r.value.garrison.map((g) => g.xp)).toEqual([0, 1, 2, 3]);
  });

  it('never takes an id another hero already has', async () => {
    expect(ids(await fake({ ok: true, value: save('a', 'a', 'a-2') }).store.load())).toEqual(['a', 'a-3', 'a-2']);
  });

  it('gives the same ids on every read, and on an import', async () => {
    const { store } = fake({ ok: true, value: save('a', 'a') });
    expect(ids(await store.load())).toEqual(ids(await store.load()));
    expect(ids(await store.importJson('{}'))).toEqual(['a', 'a-2']);
  });

  it('hands a sound save and a failure through as they are', async () => {
    const sound = save('a', 'b');
    const r = await fake({ ok: true, value: sound }).store.load();
    expect(r.ok && r.value).toBe(sound);
    const bad = { ok: false, error: 'broken' } as unknown as Result<SaveV2>;
    expect(await fake(bad).store.load()).toBe(bad);
    expect(await fake(bad).store.importJson('x')).toBe(bad);
  });

  it('rebases onto the stored save with the ids the screen was shown', async () => {
    const t = fake({ ok: true, value: save('a', 'a') });
    const seen: string[][] = [];
    await t.store.save(save(), (stored) => { seen.push(stored.garrison.map((g) => g.id)); return stored; });
    expect(seen).toEqual([['a', 'a-2']]);
    expect(t.written[0]?.garrison.map((g) => g.id)).toEqual(['a', 'a-2']);
  });

  it('adds no rebase of its own to a plain save', async () => {
    const t = fake({ ok: true, value: save('a') });
    const state = save('z');
    await t.store.save(state);
    expect(t.rebases).toEqual([undefined]);
    expect(t.written[0]).toBe(state);
  });
});
