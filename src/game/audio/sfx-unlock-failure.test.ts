import { describe, expect, it } from 'vitest';
import { settle } from './audio-testkit';
import { SFX_MUTE_KEY, createSfx, type SfxDeps } from './sfx';

type Ctx = ReturnType<NonNullable<SfxDeps['makeContext']>>;

function setup(opts: {
  resume?: () => unknown;
  loadSynth?: SfxDeps['loadSynth'];
  storage?: SfxDeps['storage'];
  makeContext?: SfxDeps['makeContext'];
} = {}) {
  const listeners = new Map<string, () => void>();
  const plays: [string, string, number][] = [];
  const ctx = { resume: opts.resume ?? (() => Promise.resolve()) } as unknown as Ctx;
  const deps: SfxDeps = {
    makeContext: opts.makeContext ?? (() => ctx),
    loadSynth: opts.loadSynth ?? (() => Promise.resolve({ createSynth: () => ({ active: () => 0, dispose: () => undefined, play: (k, e, g) => { plays.push([k, e, g]); return true; } }) })),
    storage: opts.storage ?? { getItem: () => null },
    target: {
      addEventListener: (t, l) => { listeners.set(t, l); },
      removeEventListener: (t) => { listeners.delete(t); },
    },
  };
  return { sfx: createSfx(deps), listeners, plays };
}

describe('sfx gesture unlock failure paths', () => {
  it('still loads and plays the synth when ctx.resume rejects', async () => {
    const t = setup({ resume: () => Promise.reject(new Error('blocked')) });
    t.listeners.get('pointerdown')?.();
    await settle();
    expect(t.sfx.ready).toBe(true);
    t.sfx.play('click', 'fire');
    expect(t.plays).toEqual([['click', 'fire', 1]]);
  });

  it('stays not ready and silent when loadSynth rejects with a real context', async () => {
    const t = setup({ loadSynth: () => Promise.reject(new Error('chunk 404')) });
    t.listeners.get('keydown')?.();
    await settle();
    expect(t.sfx.ready).toBe(false);
    t.sfx.play('click', 'fire');
    expect(t.plays).toEqual([]);
  });

  it('treats a throwing storage as unmuted', async () => {
    const t = setup({ storage: { getItem: () => { throw new Error('denied'); } } });
    t.listeners.get('keydown')?.();
    await settle();
    t.sfx.play('hit', 'air');
    expect(t.plays).toHaveLength(1);
  });

  it('stays not ready when disposed before loadSynth resolves', async () => {
    const t = setup();
    t.listeners.get('touchstart')?.();
    t.sfx.dispose();
    await settle();
    expect(t.sfx.ready).toBe(false);
    t.sfx.play('click', 'earth');
    expect(t.plays).toEqual([]);
  });

  it('does not let a synchronously throwing resume escape unlock', async () => {
    const t = setup({ resume: () => { throw new Error('sync'); } });
    expect(() => t.listeners.get('pointerdown')?.()).not.toThrow();
    await settle();
    expect(t.sfx.ready).toBe(true);
  });

  it('does not let a throwing makeContext escape unlock and stays not ready', async () => {
    const t = setup({ makeContext: () => { throw new Error('AudioContext refused'); } });
    expect(() => t.listeners.get('pointerdown')?.()).not.toThrow();
    await settle();
    expect(t.sfx.ready).toBe(false);
    t.sfx.play('click', 'fire');
    expect(t.plays).toEqual([]);
  });

  it('still honours the mute flag after a failed resume', async () => {
    const t = setup({ resume: () => Promise.reject(new Error('x')), storage: { getItem: (k) => (k === SFX_MUTE_KEY ? '1' : null) } });
    t.listeners.get('pointerdown')?.();
    await settle();
    t.sfx.play('click', 'fire');
    expect(t.plays).toEqual([]);
  });
});
