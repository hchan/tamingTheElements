import type Phaser from 'phaser';
import type { RenderView } from '@core/index';
import { describe, expect, it } from 'vitest';
import { idleAuraHide, idleAuraState, mountIdleAuraView } from './idle-aura-view';

type Handler = () => void;

/** A scene with proxy images/graphics and a tiny event bus (postupdate, shutdown, destroy). */
function fakeScene(): { scene: Phaser.Scene; emit: (name: string) => void } {
  const handlers = new Map<string, Set<Handler>>();
  const set = (n: string): Set<Handler> => {
    let s = handlers.get(n);
    if (!s) handlers.set(n, (s = new Set()));
    return s;
  };
  const obj = (): unknown => new Proxy({ frame: { name: '' }, depth: 0 }, { get: (t, k: string) => (k in t ? (t as Record<string, unknown>)[k] : () => obj()) });
  const events = {
    on: (n: string, f: Handler) => { set(n).add(f); return events; },
    once: (n: string, f: Handler) => { set(n).add(f); return events; },
    off: (n: string, f: Handler) => { set(n).delete(f); return events; },
  };
  const scene = { add: { image: obj, graphics: obj }, textures: { exists: () => true }, events } as unknown as Phaser.Scene;
  return { scene, emit: (n) => { for (const f of [...set(n)]) f(); } };
}

const view = (): RenderView => ({
  tick: 1,
  arcade: () => undefined,
  forEachCharacter: () => undefined,
  forEachProjectile: () => undefined,
  forEachStatus: () => undefined,
}) as unknown as RenderView;

const mount = (s: Phaser.Scene, reduced = false, contrast = false): void => {
  mountIdleAuraView(s, view(), () => 1, () => reduced, () => contrast);
};

describe('idleAuraState (per-scene WeakMap reader)', () => {
  it('is undefined for a scene that never mounted, and idleAuraHide is a no-op there', () => {
    const f = fakeScene();
    expect(idleAuraState(f.scene)).toBeUndefined();
    expect(() => { idleAuraHide(f.scene, true); }).not.toThrow();
  });

  it('returns a fresh probe after mounting (no heroes, tier and cap constants)', () => {
    const f = fakeScene();
    mount(f.scene);
    const p = idleAuraState(f.scene);
    expect(p?.heroes).toEqual([]);
    expect(p?.strikes).toEqual([]);
    expect(p?.tier).toBe('full');
    expect(p?.cap).toBe(18);
    expect(p?.parts).toBe(0);
  });

  it('reflects the reduced-motion and contrast flags after a draw, and returns a fresh strikes copy', () => {
    const f = fakeScene();
    mount(f.scene, true, true);
    f.emit('postupdate');
    const p = idleAuraState(f.scene);
    expect(p?.reduced).toBe(true);
    expect(p?.highContrast).toBe(true);
    expect(idleAuraState(f.scene)?.strikes).not.toBe(p?.strikes);
  });

  it('is isolated per scene', () => {
    const a = fakeScene();
    const b = fakeScene();
    mount(a.scene, true);
    mount(b.scene, false);
    a.emit('postupdate');
    b.emit('postupdate');
    expect(idleAuraState(a.scene)?.reduced).toBe(true);
    expect(idleAuraState(b.scene)?.reduced).toBe(false);
    a.emit('shutdown');
    expect(idleAuraState(a.scene)).toBeUndefined();
    expect(idleAuraState(b.scene)?.reduced).toBe(false);
  });

  it('is cleared on shutdown and on destroy', () => {
    for (const ev of ['shutdown', 'destroy']) {
      const f = fakeScene();
      mount(f.scene);
      f.emit(ev);
      expect(idleAuraState(f.scene)).toBeUndefined();
      expect(() => { idleAuraHide(f.scene, true); }).not.toThrow();
    }
  });
});
