import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { loadSplit } from './shock-parts';

const addChromaticSplit = vi.hoisted(() => vi.fn());
vi.mock('./chromatic-filter-impl', () => ({ addChromaticSplit }));

const scene = {} as unknown as Phaser.Scene;

describe('loadSplit', () => {
  beforeEach(() => {
    addChromaticSplit.mockReset();
  });

  it('returns the split built for the scene while alive', async () => {
    const split = { tag: 'split' };
    addChromaticSplit.mockReturnValue(split);
    await expect(loadSplit(scene, () => true)).resolves.toBe(split);
    expect(addChromaticSplit).toHaveBeenCalledTimes(1);
    expect(addChromaticSplit).toHaveBeenCalledWith(scene);
  });

  it('builds nothing when alive() turned false by the time the import resolved', async () => {
    let alive = true;
    const p = loadSplit(scene, () => alive);
    alive = false;
    await expect(p).resolves.toBeUndefined();
    expect(addChromaticSplit).not.toHaveBeenCalled();
  });

  it('resolves undefined when the import rejects', async () => {
    vi.resetModules();
    vi.doMock('./chromatic-filter-impl', () => {
      throw new Error('boom');
    });
    const fresh = await import('./shock-parts');
    await expect(fresh.loadSplit(scene, () => true)).resolves.toBeUndefined();
    vi.doUnmock('./chromatic-filter-impl');
  });
});
