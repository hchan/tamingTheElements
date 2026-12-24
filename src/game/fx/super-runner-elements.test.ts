import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { superBurstState, superCut } from './super-view';

// Unit twin of the burst-element check in tests/e2e/hit-mark-element.spec.ts (e2e-trophy-move-aura-pseudo3d-1223): the super burst the
// view draws carries the caster's element, for all four elements (super-runner.test.ts pins fire only). Literals, no helper.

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

const caster = (element: string): { image: Phaser.GameObjects.Image; element: 'fire' } => ({
  image: obj({ x: 300, y: 400, displayWidth: 120, displayHeight: 200, flipX: false, texture: { key: 'k' }, frame: { name: 'f', width: 200, height: 300, realWidth: 200, realHeight: 300 } }) as Phaser.GameObjects.Image,
  element: element as 'fire',
});

describe('super burst element', () => {
  for (const element of ['fire', 'water', 'earth', 'air']) {
    it(`${element}: the burst drawn for the cut carries the caster element`, () => {
      const { scene, on } = fakeScene();
      superCut(scene, caster(element), 10, 40, false, () => 10, () => false, 1);
      for (const h of on.get('postupdate') ?? []) h();
      expect(superBurstState(scene)?.element).toBe(element);
    });
  }
});
