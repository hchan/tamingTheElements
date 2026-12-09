import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { MISTS, MOTES, mountAmbient } from './terrain-ambient';

interface Gfx { calls: string[]; destroyed: boolean; visible: boolean }

function gfx(made: Gfx[]): unknown {
  const o: Gfx = { calls: [], destroyed: false, visible: true };
  const p: unknown = new Proxy(o, {
    get(t, k: string) {
      if (k in t) return t[k as keyof Gfx];
      if (k === 'destroy') return () => { t.destroyed = true; };
      if (k === 'clear') return () => { t.calls = []; return p; };
      if (k === 'setVisible') return (v: boolean) => { t.visible = v; return p; };
      return () => { t.calls.push(k); return p; };
    },
  });
  made.push(o);
  return p;
}

function stubs() {
  const made: Gfx[] = [];
  const arena = { add: { graphics: () => gfx(made) } } as unknown as Phaser.Scene;
  const listeners: { on: string[]; off: string[] } = { on: [], off: [] };
  const fns = new Set<unknown>();
  const ctxCalls: string[] = [];
  const ctx = new Proxy({}, {
    get: (_t, k: string) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop: () => undefined }) : () => { ctxCalls.push(k); }),
    set: () => true,
  });
  let refreshes = 0;
  let removed = 0;
  let exists = false;
  const img: unknown = new Proxy({}, { get: (_t, k: string) => (k === 'destroy' ? () => undefined : () => img) });
  const hud = {
    cameras: { main: { width: 1280, height: 720 } },
    scale: {
      on: (n: string, f: unknown) => { listeners.on.push(n); fns.add(f); },
      off: (n: string, f: unknown) => { if (fns.delete(f)) listeners.off.push(n); },
    },
    textures: {
      exists: () => exists,
      createCanvas: () => { exists = true; return { getContext: () => ctx, refresh: () => { refreshes++; } }; },
      remove: () => { removed++; exists = false; },
    },
    add: { image: () => img },
  } as unknown as Phaser.Scene;
  return { made, arena, hud, listeners, fns, ctxCalls, refreshes: () => refreshes, removed: () => removed };
}

describe('mountAmbient update and destroy', () => {
  it('stage 0 clears the motes and draws nothing', () => {
    const s = stubs();
    const a = mountAmbient(s.arena, s.hud, 5);
    const motes = s.made[0];
    a.update(1, 3, false, 1);
    expect(motes?.calls.length).toBeGreaterThan(0);
    a.update(0, 3, false, 1);
    expect(motes?.calls).toEqual([]);
    expect(a.vignette).toBe(0);
  });

  it('a stage change repaints the vignette once; the same stage does not', () => {
    const s = stubs();
    const a = mountAmbient(s.arena, s.hud, 5);
    a.update(1, 0, false, 1);
    expect(a.vignette).toBe(1);
    expect(s.refreshes()).toBe(1);
    a.update(1, 1, false, 1);
    expect(s.refreshes()).toBe(1);
    a.update(3, 2, false, 1);
    expect(a.vignette).toBe(3);
    expect(s.refreshes()).toBe(2);
  });

  it('still draws the mist banks but skips the motes', () => {
    const moving = stubs();
    const still = stubs();
    mountAmbient(moving.arena, moving.hud, 5).update(1, 3, false, 1);
    mountAmbient(still.arena, still.hud, 5).update(1, 3, true, 1);
    const fills = (g?: Gfx): number => g?.calls.filter((c) => c === 'fillCircle').length ?? 0;
    expect(fills(moving.made[0])).toBeGreaterThan(0);
    expect(fills(moving.made[0])).toBeLessThanOrEqual(MOTES * 2);
    expect(fills(still.made[0])).toBe(0);
    expect(still.made[0]?.calls.filter((c) => c === 'fillEllipse')).toHaveLength(MISTS * 2);
  });

  it('destroy removes the resize listener, the canvas and the graphics', () => {
    const s = stubs();
    const a = mountAmbient(s.arena, s.hud, 5);
    a.update(2, 0, false, 1);
    expect(s.listeners.on).toEqual(['resize']);
    expect(s.fns.size).toBe(1);
    a.destroy();
    expect(s.listeners.off).toEqual(['resize']);
    expect(s.fns.size).toBe(0);
    expect(s.removed()).toBe(1);
    expect(s.made.every((g) => g.destroyed)).toBe(true);
  });
});
