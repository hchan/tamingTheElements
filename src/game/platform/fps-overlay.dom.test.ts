// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FPS_WINDOW, installFpsOverlay, wantsFpsOverlay } from './fps-overlay';

describe('wantsFpsOverlay', () => {
  it('is on for ff=fps or showFps among several flags, otherwise off', () => {
    expect(wantsFpsOverlay('?ff=fps')).toBe(true);
    expect(wantsFpsOverlay('?ff=arenaDemo, showFps')).toBe(true);
    expect(wantsFpsOverlay('?ff=arenaDemo')).toBe(false);
    expect(wantsFpsOverlay('')).toBe(false);
    expect(wantsFpsOverlay('?fps=1')).toBe(false);
  });
});

describe('installFpsOverlay', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows fps and frame times from rAF deltas and removes itself on dispose', () => {
    const cbs = new Map<number, FrameRequestCallback>();
    let next = 1;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cbs.set(next, cb);
      return next++;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => cbs.delete(id));
    const dispose = installFpsOverlay();
    try {
      const box = document.getElementById('fpsOverlay');
      expect(box).not.toBeNull();
      expect(box?.getAttribute('aria-hidden')).toBe('true');
      // The first frame only primes the clock; then nine 20 ms deltas and one 50 ms hitch (the 10th delta renders).
      let now = 100;
      const step = (dt: number): void => {
        now += dt;
        const [id, cb] = [...cbs.entries()][0] as [number, FrameRequestCallback];
        cbs.delete(id);
        cb(now);
      };
      step(0);
      for (let i = 0; i < 9; i++) step(20);
      step(50);
      expect(box?.textContent).toBe('43 fps\n23.0 ms avg\n50.0 ms worst');
    } finally {
      dispose();
    }
    expect(document.getElementById('fpsOverlay')).toBeNull();
    expect(cbs.size).toBe(0);
  });

  it('shows "-- fps" instead of Infinity when every frame has the same timestamp', () => {
    const cbs = new Map<number, FrameRequestCallback>();
    let next = 1;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cbs.set(next, cb);
      return next++;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => cbs.delete(id));
    const dispose = installFpsOverlay();
    try {
      // The first frame primes the clock, then ten more frames with the same timestamp give ten zero deltas.
      for (let i = 0; i < 11; i++) {
        const [id, cb] = [...cbs.entries()][0] as [number, FrameRequestCallback];
        cbs.delete(id);
        cb(16);
      }
      const text = document.getElementById('fpsOverlay')?.textContent ?? '';
      expect(text).not.toContain('Infinity');
      expect(text).toContain('-- fps');
    } finally {
      dispose();
    }
  });

  it('repaints every 10th frame even after the delta window is full', () => {
    const cbs = new Map<number, FrameRequestCallback>();
    let next = 1;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cbs.set(next, cb);
      return next++;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => cbs.delete(id));
    const dispose = installFpsOverlay();
    try {
      const box = document.getElementById('fpsOverlay') as HTMLElement;
      let paints = 0;
      let text = '';
      Object.defineProperty(box, 'textContent', {
        get: () => text,
        set: (v: string) => {
          paints++;
          text = v;
        },
      });
      let now = 100;
      const step = (dt: number): void => {
        now += dt;
        const [id, cb] = [...cbs.entries()][0] as [number, FrameRequestCallback];
        cbs.delete(id);
        cb(now);
      };
      step(0);
      for (let i = 0; i < FPS_WINDOW; i++) step(16);
      const before = paints;
      for (let i = 0; i < 30; i++) step(16);
      expect(paints - before).toBe(3);
    } finally {
      dispose();
    }
  });
});
