import { describe, expect, it, vi } from 'vitest';
import { SimEventKind } from '@core/index';
import { MUTE_STORAGE_KEY, createArenaAudio, readMuted, unlockOnFirstGesture, type GestureTarget } from './arena-audio';
import { VOLUME_KEY } from '../platform/volume-setting';
import { AudioManager, type AudioContextLike } from './audio-manager';

function fakeTarget(): GestureTarget & { fire(type: string): void; count(): number } {
  const map = new Map<string, Set<() => void>>();
  return {
    addEventListener: (t, l) => void (map.get(t) ?? map.set(t, new Set()).get(t))?.add(l),
    removeEventListener: (t, l) => void map.get(t)?.delete(l),
    fire: (t) => {
      for (const l of [...(map.get(t) ?? [])]) l();
    },
    count: () => [...map.values()].reduce((n, s) => n + s.size, 0),
  };
}

function fakeCtx(resume = vi.fn(() => Promise.resolve())): AudioContextLike {
  return {
    state: 'suspended',
    destination: {},
    currentTime: 0,
    resume,
    createGain: () => ({ gain: { value: 1 }, connect: vi.fn() }),
    createBufferSource: () => ({ buffer: null, connect: vi.fn(), start: vi.fn() }),
  };
}

describe('unlockOnFirstGesture', () => {
  it('unlocks once on the first gesture and then removes every listener', async () => {
    const target = fakeTarget();
    const unlock = vi.fn();
    unlockOnFirstGesture({ unlock, isUnlocked: true }, target);
    expect(target.count()).toBe(3);
    target.fire('keydown');
    await Promise.resolve();
    target.fire('pointerdown');
    await Promise.resolve();
    expect(unlock).toHaveBeenCalledTimes(1);
    expect(target.count()).toBe(0);
  });

  it('keeps listening after a failed resume and unlocks on a later gesture', async () => {
    const target = fakeTarget();
    const ctx = fakeCtx(vi.fn(() => Promise.reject(new Error('not allowed'))));
    const a = new AudioManager({ ctx, buffers: new Map() });
    unlockOnFirstGesture(a, target);
    target.fire('keydown');
    await new Promise((r) => setTimeout(r, 0));
    expect(a.isUnlocked).toBe(false);
    expect(target.count()).toBe(3);
    ctx.resume = vi.fn(() => Promise.resolve());
    target.fire('pointerdown');
    await new Promise((r) => setTimeout(r, 0));
    expect(a.isUnlocked).toBe(true);
    expect(target.count()).toBe(0);
  });

  it('the disposer removes the listeners if no gesture ever came, and is idempotent', () => {
    const target = fakeTarget();
    const remove = vi.spyOn(target, 'removeEventListener');
    const off = unlockOnFirstGesture({ unlock: vi.fn(), isUnlocked: false }, target);
    expect(target.count()).toBe(3);
    off();
    off();
    expect(target.count()).toBe(0);
    // Sets make a second removal harmless, so count the calls: the guard must stop the second pass.
    expect(remove).toHaveBeenCalledTimes(3);
  });
});

describe('createArenaAudio', () => {
  const store = (initial?: string) => {
    const m = new Map<string, string>(initial === undefined ? [] : [[MUTE_STORAGE_KEY, initial]]);
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
  };

  it('returns nothing without a Web Audio context', () => {
    expect(createArenaAudio({ ctx: undefined, buffer: () => undefined, gestures: fakeTarget() })).toBeUndefined();
  });

  it('is wired: first gesture resumes the context, Ctrl-M toggles mute and persists it', () => {
    const target = fakeTarget();
    const resume = vi.fn(() => Promise.resolve());
    const ctx = fakeCtx(resume);
    const storage = store();
    const a = createArenaAudio({ ctx, buffer: (id) => (id === 'damage' ? { id } : undefined), gestures: target, storage });
    expect(a?.audio.isUnlocked).toBe(false);
    const audio = a?.audio;
    expect(audio?.isUnlocked).toBe(false);
    target.fire('pointerdown');
    expect(audio?.isUnlocked).toBe(true);
    expect(resume).toHaveBeenCalledTimes(1);

    audio?.handleInputEffect({ kind: 'toggleMute' });
    expect(audio?.muted).toBe(true);
    expect(storage.m.get(MUTE_STORAGE_KEY)).toBe('1');
    audio?.handleInputEffect({ kind: 'toggleMute' });
    expect(audio?.muted).toBe(false);
    expect(storage.m.get(MUTE_STORAGE_KEY)).toBe('0');
  });

  it('restores the saved bus volumes (music, sfx) and leaves ui alone', () => {
    const gains: { gain: { value: number } }[] = [];
    const ctx = { ...fakeCtx(), createGain: () => { const g = { gain: { value: 1 }, connect: vi.fn() }; gains.push(g); return g; } };
    const storage = store();
    storage.setItem(VOLUME_KEY, JSON.stringify({ music: 0.3, sfx: 0.6 }));
    createArenaAudio({ ctx, buffer: () => undefined, gestures: fakeTarget(), storage });
    // master, music, sfx, ui
    expect(gains.map((g) => g.gain.value)).toEqual([1, 0.3, 0.6, 1]);
  });

  it('restores a saved mute choice', () => {
    expect(readMuted(store('1'))).toBe(true);
    expect(readMuted(store())).toBe(false);
    const a = createArenaAudio({ ctx: fakeCtx(), buffer: () => undefined, gestures: fakeTarget(), storage: store('1') });
    expect(a?.audio.muted).toBe(true);
  });

  it('plays a cue only after the first gesture, and not while muted', () => {
    const play = (saved: string): number => {
      const target = fakeTarget();
      const started = vi.fn();
      const ctx = { ...fakeCtx(), createBufferSource: () => ({ buffer: null as unknown, connect: vi.fn(), start: started }) };
      ctx.resume = () => { Object.assign(ctx, { state: 'running' }); return Promise.resolve(); };
      const a = createArenaAudio({ ctx, buffer: (id) => (id === 'damage' ? {} : undefined), gestures: target, storage: store(saved) });
      const ev = { tick: 1, sourceId: 1, kind: SimEventKind.damage, seq: 0 };
      a?.audio.consume([ev]);
      expect(started).not.toHaveBeenCalled();
      target.fire('keydown');
      a?.audio.consume([{ ...ev, seq: 1 }]);
      return started.mock.calls.length;
    };
    expect(play('0')).toBe(1);
    expect(play('1')).toBe(0);
  });
});

describe('createArenaAudio dispose', () => {
  it('disconnects the master and the three buses exactly once, and a second dispose does nothing', () => {
    const nodes: { disconnect: ReturnType<typeof vi.fn> }[] = [];
    const ctx: AudioContextLike = {
      ...fakeCtx(),
      createGain: () => {
        const n = { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() };
        nodes.push(n);
        return n;
      },
    };
    const a = createArenaAudio({ ctx, buffer: () => undefined, gestures: fakeTarget() });
    expect(nodes).toHaveLength(4);
    a?.dispose();
    a?.dispose();
    for (const n of nodes) expect(n.disconnect).toHaveBeenCalledTimes(1);
  });
});
