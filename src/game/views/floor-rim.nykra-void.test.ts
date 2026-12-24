import { afterEach, describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { EntityFlag, type RenderCharacter } from '@core/index';
import { CharacterView, setFloorElement } from './character-view';
import { char } from './pose-layer-test-kit';

// Was nykra-void-rim.spec.ts: on the Void floor Nykra's halo is the lavender rim (tint 0xe6d2ff, alpha 0.6), Wispera (a GLOW_SPRITES hero)
// keeps its own pale halo, and Nykra on any other floor has none. The floor element itself comes from firstBackdropElement
// (scenes/arena-logic.test.ts "is the Void arena when a void foe is present against a non-void hero (Nykra rim)"); the pure rim table is floor-rim.test.ts.
type Fake = Record<string, unknown> & { vis: boolean; tintTopLeft: number; alpha: number };

function sceneWith(made: Fake[]): Phaser.Scene {
  const mk = (): Fake => {
    const o: Fake = { vis: false, tintTopLeft: 0, alpha: 1, texture: { key: 'k' } };
    for (const m of ['setOrigin', 'setDisplaySize', 'setFlipX', 'setFrame', 'setTexture', 'setPosition', 'setDepth', 'setBlendMode', 'clearTint', 'setTintMode', 'destroy']) o[m] = () => o;
    o['setAlpha'] = (a: number) => { o.alpha = a; return o; };
    o['setVisible'] = (v: boolean) => { o.vis = v; return o; };
    o['setTint'] = (t: number) => { o.tintTopLeft = t; return o; };
    made.push(o);
    return o;
  };
  return { add: { image: mk }, textures: { exists: () => true, get: () => ({ has: () => true, add: () => undefined }) } } as unknown as Phaser.Scene;
}

const alive = (sprite: string): RenderCharacter => char({ sprite, flags: EntityFlag.alive, y: 50, py: 50 });
/** The visible halo-like objects the view made for `sprite` on `floor`, as (tint, alpha). */
function visibleLayers(sprite: string, floor: string): { tint: number; alpha: number }[] {
  const made: Fake[] = [];
  const view = new CharacterView(sceneWith(made));
  setFloorElement(floor);
  view.apply(alive(sprite), 0, 1);
  return made.filter((o) => o.vis).map((o) => ({ tint: o.tintTopLeft, alpha: o.alpha }));
}

describe('Nykra void rim in the view (was nykra-void-rim e2e)', () => {
  afterEach(() => { setFloorElement(undefined); });

  it('Nykra on the Void floor draws the lavender rim at alpha 0.6', () => {
    expect(visibleLayers('nykra', 'void')).toContainEqual({ tint: 0xe6d2ff, alpha: 0.6 });
  });

  it('Wispera on the Void floor keeps its own glow halo: no lavender rim', () => {
    const layers = visibleLayers('wispera', 'void');
    expect(layers.length).toBeGreaterThan(0);
    expect(layers.some((l) => l.tint === 0xe6d2ff)).toBe(false);
  });

  it('Nykra on a floor with no Nykra rim (fire) draws no rim tint', () => {
    const rims = [0xe6d2ff, 0xffe6b0, 0xbfe8ff];
    expect(visibleLayers('nykra', 'fire').filter((l) => rims.includes(l.tint))).toEqual([]);
  });
});
