import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { superCut, superState } from './super-view';

// Unit twin of tests/e2e/arcade-super.spec.ts test 1 (e2e-trophy-move-arcade-view-1223): a WATER super (GLACIER CRASH, super id 10)
// shows its name and element sub, dims the arena to 0.2, punches the camera in (full motion) or keeps everything still (reduced
// motion), and puts the camera back to 1 when the cut ends. super-runner.test.ts pins the fire cut only. Literals, no helper.

type Handler = (...a: unknown[]) => void;

function obj(init: Record<string, unknown> = {}): unknown {
  const o: Record<string, unknown> = { visible: true, alpha: 1, width: 100, height: 30, depth: 0, ...init };
  const chain: unknown = new Proxy(o, {
    get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => {
      if (k === 'setText') t['text'] = a[0];
      if (k === 'setAlpha') t['alpha'] = a[0];
      if (k === 'setVisible') t['visible'] = a[0];
      if (k === 'setDepth') t['depth'] = a[0];
      if (k === 'setPosition') { t['x'] = a[0]; t['y'] = a[1]; }
      if (k === 'setZoom') t['zoom'] = a[0];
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

const water = (): { image: Phaser.GameObjects.Image; element: 'water' } => ({
  image: obj({ x: 300, y: 400, displayWidth: 120, displayHeight: 200, flipX: false, texture: { key: 'k' }, frame: { name: 'f', width: 200, height: 300, realWidth: 200, realHeight: 300 } }) as Phaser.GameObjects.Image,
  element: 'water',
});

/** A cut from tick 10 to 27 (the 16-tick freeze plus its start tick); `at` is the view tick the frame is drawn on. */
function cutAt(at: number, reduced: boolean): ReturnType<typeof superState> {
  const { scene, on } = fakeScene();
  let t = 10;
  superCut(scene, water(), 10, 27, reduced, () => t, () => true, 10);
  t = at;
  for (const h of on.get('update') ?? []) h(0, 0);
  return superState(scene);
}

describe('water super cut-in (GLACIER CRASH)', () => {
  it('full motion at tick 15 (100 ms in): name and WATER sub, dim 0.2, band in place, camera punched in to 1.15', () => {
    const s = cutAt(15, false);
    expect(s).toMatchObject({ name: 'GLACIER CRASH', sub: 'WATER', bandAlpha: 1, slide: 0, nameAlpha: 1, subAlpha: 1 });
    expect(s?.dim).toBeCloseTo(0.2, 6);
    expect(s?.zoom).toBeCloseTo(1.15, 6);
    expect(s?.camZoom).toBeCloseTo(1.15, 6);
  });

  it('reduced motion at tick 15: same words and dim, no slide, no punch-in (zoom and camera stay 1)', () => {
    const s = cutAt(15, true);
    expect(s).toMatchObject({ name: 'GLACIER CRASH', sub: 'WATER', bandAlpha: 1, slide: 0, zoom: 1, camZoom: 1 });
    expect(s?.dim).toBeCloseTo(0.2, 6);
  });

  it('the cut ends at its last tick: the probe is gone and the camera is back at 1', () => {
    const { scene, on } = fakeScene();
    let t = 10;
    superCut(scene, water(), 10, 27, false, () => t, () => true, 10);
    t = 15;
    for (const h of on.get('update') ?? []) h(0, 0);
    expect(superState(scene)?.camZoom).toBeCloseTo(1.15, 6);
    t = 27;
    for (const h of on.get('update') ?? []) h(0, 0);
    expect(superState(scene)).toBeUndefined();
    expect((scene.cameras.main as unknown as { zoom: number }).zoom).toBe(1);
  });
});
