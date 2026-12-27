import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { cancelSuperCut, superBurstState, superCut, superState } from './super-view';

type Handler = (...a: unknown[]) => void;

/** A Proxy that records plain fields and answers every other call by chaining, like the Phaser game-object setters. */
function obj(init: Record<string, unknown> = {}): unknown {
  const o: Record<string, unknown> = { visible: true, alpha: 1, width: 100, height: 30, depth: 0, ...init };
  const chain: unknown = new Proxy(o, {
    get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => {
      if (k === 'setText') t['text'] = a[0];
      if (k === 'setAlpha') t['alpha'] = a[0];
      if (k === 'setVisible') t['visible'] = a[0];
      if (k === 'setDepth') t['depth'] = a[0];
      if (k === 'setPosition') { t['x'] = a[0]; t['y'] = a[1]; }
      return chain;
    }),
  });
  return chain;
}

function fakeScene(): { scene: Phaser.Scene; on: Map<string, Handler[]> } {
  const on = new Map<string, Handler[]>();
  const add = (e: string, f: Handler): void => { on.set(e, [...(on.get(e) ?? []), f]); };
  const reg = new Map<string, unknown>();
  const scene = {
    add: { rectangle: () => obj(), graphics: () => obj(), image: () => obj({ frame: { realWidth: 200, realHeight: 300 } }), text: () => obj({ text: '' }) },
    events: { on: add, once: add, off: (e: string, f: Handler) => { on.set(e, (on.get(e) ?? []).filter((h) => h !== f)); } },
    registry: { get: (k: string) => reg.get(k), set: (k: string, v: unknown) => reg.set(k, v), remove: (k: string) => reg.delete(k) },
    scale: { width: 1280, height: 720 },
    cameras: { main: obj({ zoom: 1 }) },
    children: { getAll: () => [] },
  } as unknown as Phaser.Scene;
  return { scene, on };
}

const caster = (): { image: Phaser.GameObjects.Image; element: 'fire' } => ({
  image: obj({ x: 300, y: 400, displayWidth: 120, displayHeight: 200, flipX: false, texture: { key: 'k' }, frame: { name: 'f', width: 200, height: 300, realWidth: 200, realHeight: 300 } }) as Phaser.GameObjects.Image,
  element: 'fire',
});

describe('super cinematic runner (createRunner)', () => {
  it('starts a cut, publishes its band and fighters, draws the burst, and stops at its end tick', () => {
    const { scene, on } = fakeScene();
    let t = 10;
    superCut(scene, caster(), 10, 40, false, () => t, () => false, 1);
    const s = superState(scene);
    expect(s).toMatchObject({ name: 'HELLFIRE LANCE', sub: 'FIRE' });
    expect(s?.fighters.length).toBe(1);
    expect(s?.fighters[0]?.caster).toBe(true);
    expect(s?.sub).toBe('FIRE');
    expect(s?.name.length).toBeGreaterThan(0);
    expect(s?.band.spans.length).toBe(1);
    expect(s?.band.viewHeight).toBe(720);
    const snap = JSON.stringify(s);
    for (const h of on.get('postupdate') ?? []) h();
    expect(superBurstState(scene)?.element).toBe('fire');
    t = 40;
    for (const h of on.get('update') ?? []) h(0, 16);
    expect(superState(scene)).toBeUndefined();
    expect(snap).toMatchInlineSnapshot(`"{"dim":0,"bandAlpha":1,"slide":1,"zoom":1,"name":"HELLFIRE LANCE","sub":"FIRE","nameAlpha":1,"subAlpha":1,"camZoom":1,"band":{"y":200,"k":1,"ext":83,"cost":0,"side":-1,"portrait":{"x0":29,"y0":109,"x1":211,"y1":291},"name":{"x0":590,"y0":159,"x1":690,"y1":189},"avoid":[],"spans":[{"top":359,"bottom":648,"w":3}],"window":{"top":117,"bottom":603,"high":200},"viewHeight":720},"fighters":[{"x0":300,"x1":420,"top":400,"bottom":600,"caster":true}]}"`);
  });

  it('cancelSuperCut takes the band and the burst down at once (a super a rollback took back)', () => {
    const { scene, on } = fakeScene();
    superCut(scene, caster(), 10, 40, false, () => 12, () => false, 1);
    for (const h of on.get('postupdate') ?? []) h();
    expect(superBurstState(scene)?.element).toBe('fire');
    cancelSuperCut(scene);
    expect(superState(scene)).toBeUndefined();
    expect(superBurstState(scene)).toBeUndefined();
    expect([on.get('update'), on.get('postupdate')]).toEqual([[], []]);
    superCut(scene, caster(), 20, 50, false, () => 21, () => false, 1);
    expect(superState(scene)).toMatchObject({ sub: 'FIRE' });
  });

  it('drops everything on shutdown', () => {
    const { scene, on } = fakeScene();
    superCut(scene, caster(), 0, 30, true, () => 0, () => true);
    expect(superState(scene)).toMatchObject({ sub: 'FIRE' });
    for (const h of on.get('shutdown') ?? []) h();
    expect(superState(scene)).toBeUndefined();
    expect(superBurstState(scene)).toBeUndefined();
  });
});
