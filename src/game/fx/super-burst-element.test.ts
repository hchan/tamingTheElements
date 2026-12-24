import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { getCharacter, type CharacterId } from '@core/index';
import { superBurstState, superCut } from './super-view';

// Moved from tests/e2e/hit-mark-element.spec.ts (e2e-trophy-move-status-ring-marks-1223): the super burst carries the attacker's element
// (the spec's four heroes: lavax fire, curomo water, rokcore earth, cyclonius air). Same fake scene idea as super-runner-water.test.ts.
type Handler = (...a: unknown[]) => void;

function obj(init: Record<string, unknown> = {}): unknown {
  const o: Record<string, unknown> = { visible: true, alpha: 1, width: 100, height: 30, depth: 0, ...init };
  const chain: unknown = new Proxy(o, {
    get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => {
      if (k === 'setText') t['text'] = a[0];
      if (k === 'setAlpha') t['alpha'] = a[0];
      if (k === 'setVisible') t['visible'] = a[0];
      if (k === 'setDepth') t['depth'] = a[0];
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

const HEROES = [['lavax', 'fire'], ['curomo', 'water'], ['rokcore', 'earth'], ['cyclonius', 'air']] as const;

describe('super burst carries the attacker element', () => {
  it.each(HEROES)('%s is %s in the roster data', (hero, element) => {
    expect(getCharacter(hero as CharacterId).element).toBe(element);
  });

  it.each(HEROES)('a %s super draws the %s burst a frame after the cut starts', (hero, element) => {
    const { scene, on } = fakeScene();
    const caster = {
      image: obj({ x: 300, y: 400, displayWidth: 120, displayHeight: 200, flipX: false, texture: { key: 'k' }, frame: { name: 'f', width: 200, height: 300, realWidth: 200, realHeight: 300 } }),
      element: getCharacter(hero as CharacterId).element,
    };
    let t = 10;
    superCut(scene, caster as never, 10, 27, false, () => t, () => true, 10);
    t = 12;
    for (const h of on.get('postupdate') ?? []) h(0, 16);
    expect(superBurstState(scene)).toMatchObject({ element, age: 2 });
  });
});
