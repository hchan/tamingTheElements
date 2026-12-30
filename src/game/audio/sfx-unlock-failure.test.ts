import { describe, expect, it, vi } from 'vitest';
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

  it('retries the synth load on the next gesture after a chunk load failure', async () => {
    let calls = 0;
    const t = setup({
      loadSynth: () => (++calls === 1
        ? Promise.reject(new Error('stale hash'))
        : Promise.resolve({ createSynth: () => ({ active: () => 0, dispose: () => undefined, play: () => true }) })),
    });
    t.listeners.get('pointerdown')?.();
    await settle();
    expect(t.sfx.ready).toBe(false);
    t.listeners.get('pointerdown')?.();
    await settle();
    expect(calls).toBe(2);
    expect(t.sfx.ready).toBe(true);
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

  it.each([
    ['throws', () => { throw new Error('refused'); }],
    ['returns undefined', () => undefined],
  ])('stops retrying and detaches the gesture listeners after 3 makeContext failures (%s)', (_n, impl) => {
    const makeContext = vi.fn(impl);
    const t = setup({ makeContext });
    for (let i = 0; i < 10; i++) {
      // Fire a gesture as a real target would: only while its listener is attached.
      for (const g of ['pointerdown', 'keydown', 'touchstart']) t.listeners.get(g)?.();
    }
    expect(makeContext.mock.calls.length).toBeLessThanOrEqual(3);
    expect(makeContext).toHaveBeenCalledTimes(3);
    expect(t.listeners.size).toBe(0);
    expect(t.sfx.ready).toBe(false);
  });

  it('still honours the mute flag after a failed resume', async () => {
    const t = setup({ resume: () => Promise.reject(new Error('x')), storage: { getItem: (k) => (k === SFX_MUTE_KEY ? '1' : null) } });
    t.listeners.get('pointerdown')?.();
    await settle();
    t.sfx.play('click', 'fire');
    expect(t.plays).toEqual([]);
  });

  it('keeps the gesture listeners after a refused resume and retries on the next gesture with one context', async () => {
    const ctx = { state: 'suspended', resume: vi.fn() } as unknown as { state: string; resume: ReturnType<typeof vi.fn> };
    ctx.resume.mockRejectedValueOnce(new Error('no activation')).mockImplementation(() => { ctx.state = 'running'; });
    const makeContext = vi.fn(() => ctx as unknown as Ctx);
    const t = setup({ makeContext });
    t.listeners.get('pointerdown')?.();
    await settle();
    expect(t.listeners.has('pointerdown')).toBe(true);
    t.listeners.get('pointerdown')?.();
    await settle();
    expect(ctx.resume).toHaveBeenCalledTimes(2);
    expect(makeContext).toHaveBeenCalledTimes(1);
    expect(t.listeners.has('pointerdown')).toBe(false);
  });

  it('resumes a context that was suspended after a successful unlock when a cue is played', async () => {
    const ctx = { state: 'running', resume: vi.fn(() => Promise.resolve()) };
    const t = setup({ makeContext: () => ctx as unknown as Ctx });
    t.listeners.get('pointerdown')?.();
    await settle();
    expect(ctx.resume).toHaveBeenCalledTimes(1);
    ctx.state = 'suspended';
    t.sfx.play('click', 'water');
    await settle();
    expect(ctx.resume).toHaveBeenCalledTimes(2);
    expect(t.plays).toHaveLength(0); // dropped, not queued for the resume
    ctx.state = 'running';
    t.sfx.play('click', 'water');
    expect(t.plays).toHaveLength(1);
  });
});
