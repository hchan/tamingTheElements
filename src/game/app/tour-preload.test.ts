import { beforeEach, describe, expect, it, vi } from 'vitest';
import { preloadBattleModules, resetBattlePreload, type BattleModules } from './tour-preload';

const fake = {} as BattleModules;

describe('preloadBattleModules', () => {
  beforeEach(resetBattlePreload);

  it('loads once and shares the promise', async () => {
    const load = vi.fn(() => Promise.resolve(fake));
    const a = preloadBattleModules(load);
    const b = preloadBattleModules(load);
    expect(a).toBe(b);
    expect(await a).toBe(fake);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('retries after a failed load', async () => {
    await preloadBattleModules(() => Promise.reject(new Error('x'))).catch(() => undefined);
    await Promise.resolve();
    const load = vi.fn(() => Promise.resolve(fake));
    await preloadBattleModules(load);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
