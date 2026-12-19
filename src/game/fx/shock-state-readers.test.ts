import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { createShockLayer, shockSeek, shockState } from './shock-view';

type Handler = (...a: unknown[]) => void;

/** A scene stub that records event handlers so a test can fire 'shutdown'. */
function fakeScene(): { scene: Phaser.Scene; emit: (e: string) => void } {
  const handlers = new Map<string, Handler[]>();
  const text = (): unknown => {
    const t: Record<string, unknown> = { text: '', visible: true, x: 0, y: 0, alpha: 1, displayWidth: 60, displayHeight: 40, originX: 0.5, originY: 0.5 };
    const chain: unknown = new Proxy(t, {
      get: (o, k: string) => (k in o ? o[k] : (...a: unknown[]) => {
        if (k === 'setText') o['text'] = a[0];
        return chain;
      }),
    });
    return chain;
  };
  const scene = {
    add: { text },
    registry: { get: () => undefined, set: () => undefined, remove: () => undefined },
    events: {
      on: (e: string, f: Handler) => { handlers.set(e, [...(handlers.get(e) ?? []), f]); },
      once: (e: string, f: Handler) => { handlers.set(e, [...(handlers.get(e) ?? []), f]); },
      off: (e: string, f: Handler) => { handlers.set(e, (handlers.get(e) ?? []).filter((h) => h !== f)); },
    },
    scale: { width: 1280 },
  } as unknown as Phaser.Scene;
  return { scene, emit: (e) => { for (const f of [...(handlers.get(e) ?? [])]) f(); } };
}

describe('shockState / shockSeek readers', () => {
  it('shockState is undefined for a scene with no layer and shockSeek is a no-op', () => {
    const { scene } = fakeScene();
    expect(shockState(scene)).toBeUndefined();
    expect(() => { shockSeek(scene, 100); }).not.toThrow();
    expect(shockState(scene)).toBeUndefined(); // seeking must not conjure a layer
  });

  it('shockState reads the layer of a fresh scene as idle, then reflects a write', () => {
    const { scene } = fakeScene();
    createShockLayer(scene, () => false);
    expect(shockState(scene)).toMatchObject({ washAge: -1, rings: 0, superNumbers: 0, pops: 0, held: 0, superNumberTexts: [] });
    createShockLayer(scene, () => false).superHit(400, 300, 36, 0.1, false, false);
    const s = shockState(scene);
    expect(s?.superNumbers).toBe(1);
    expect(s?.superNumberTexts).toEqual(['36']);
  });

  it('isolates scenes', () => {
    const a = fakeScene().scene;
    const b = fakeScene().scene;
    createShockLayer(a, () => false).superHit(400, 300, 36, 0.1, false, false);
    createShockLayer(b, () => false);
    expect(shockState(a)?.superNumbers).toBe(1);
    expect(shockState(b)?.superNumbers).toBe(0);
  });

  it('shockSeek jumps live numbers forward and leaves an idle scene idle', () => {
    const a = fakeScene().scene;
    const layer = createShockLayer(a, () => false);
    shockSeek(a, 5000);
    expect(shockState(a)).toMatchObject({ washAge: -1, rings: 0 });
    layer.superHit(400, 300, 36, 0.1, false, false);
    shockSeek(a, 60000);
    expect(shockState(a)?.superNumbers).toBe(0); // aged out
  });

  it('shutdown clears the live state', () => {
    const { scene, emit } = fakeScene();
    createShockLayer(scene, () => false).superHit(400, 300, 36, 0.1, false, false);
    expect(shockState(scene)?.superNumbers).toBe(1);
    emit('shutdown');
    expect(shockState(scene)?.superNumbers).toBe(0);
    expect(shockState(scene)?.held).toBe(0);
  });
});
