import { afterEach, describe, expect, it, vi } from 'vitest';
import { destroyArenaParts, removeProbeHook, type ArenaTeardownParts } from './arena-teardown';

interface Destroyable { destroy: () => void }

function views(n: number): { destroy: ReturnType<typeof vi.fn<() => void>> }[] {
  return Array.from({ length: n }, () => ({ destroy: vi.fn<() => void>() }));
}

function fakePool(vs: Destroyable[]) {
  return { forEachView: vi.fn((fn: (v: Destroyable) => void) => { vs.forEach(fn); }), clear: vi.fn() };
}

const empty: ArenaTeardownParts = {
  actionBars: [undefined, undefined],
  backdrop: undefined,
  ambient: undefined,
  pool: undefined,
  projPool: undefined,
  motion: undefined,
};

describe('destroyArenaParts', () => {
  it('destroys every view and clears the pools and motion', () => {
    const bars = views(2);
    const backdrop = { destroy: vi.fn() };
    const ambient = { destroy: vi.fn() };
    const chars = views(3);
    const projs = views(2);
    const pool = fakePool(chars);
    const projPool = fakePool(projs);
    const motion = { clear: vi.fn() };
    destroyArenaParts({ actionBars: bars, backdrop, ambient, pool, projPool, motion } as unknown as ArenaTeardownParts);
    for (const v of [...bars, backdrop, ambient, ...chars, ...projs]) expect(v.destroy).toHaveBeenCalledTimes(1);
    expect(pool.clear).toHaveBeenCalledTimes(1);
    expect(projPool.clear).toHaveBeenCalledTimes(1);
    expect(motion.clear).toHaveBeenCalledTimes(1);
  });

  it('still closes the rest when parts throw, and says each fault once', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const broken = (what: string) => ({ destroy: vi.fn(() => { throw new Error(what); }) });
    const bars = [broken('bar'), ...views(1)];
    const backdrop = broken('backdrop');
    const ambient = broken('weather');
    const chars = [broken('fighter'), ...views(2)];
    const projs = views(2);
    const pool = fakePool(chars);
    const projPool = fakePool(projs);
    const motion = { clear: vi.fn() };
    expect(() => { destroyArenaParts({ actionBars: bars, backdrop, ambient, pool, projPool, motion } as unknown as ArenaTeardownParts); }).not.toThrow();
    for (const v of [...bars, backdrop, ambient, ...chars, ...projs]) expect(v.destroy).toHaveBeenCalledTimes(1);
    expect(pool.clear).toHaveBeenCalledTimes(1);
    expect(projPool.clear).toHaveBeenCalledTimes(1);
    expect(motion.clear).toHaveBeenCalledTimes(1);
    expect(logged.mock.calls.map((c) => (c[1] as Error).message)).toEqual(['bar', 'backdrop', 'weather', 'fighter']);
    logged.mockRestore();
  });

  it('does not throw when every part is undefined', () => {
    expect(() => { destroyArenaParts(empty); }).not.toThrow();
  });
});

describe('removeProbeHook', () => {
  afterEach(() => { delete (window as { __TTE__?: unknown }).__TTE__; });

  it('deletes arena and scene but keeps other keys', () => {
    (window as { __TTE__?: unknown }).__TTE__ = { arena: {}, scene: {}, keep: 1 };
    removeProbeHook();
    const hook = (window as unknown as { __TTE__: Record<string, unknown> }).__TTE__;
    expect('arena' in hook).toBe(false);
    expect('scene' in hook).toBe(false);
    expect(hook.keep).toBe(1);
  });

  it('is a no-op without a hook', () => {
    expect(() => { removeProbeHook(); }).not.toThrow();
    expect((window as { __TTE__?: unknown }).__TTE__).toBeUndefined();
  });
});
