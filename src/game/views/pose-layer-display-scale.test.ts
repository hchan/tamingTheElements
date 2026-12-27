import { describe, expect, it } from 'vitest';
import type { RenderCharacter, RenderView } from '@core/index';
import { boxOfSlug } from '../../core';
import { createLocator } from '../fx/defence-draw';
import { CharacterView } from './character-view';
import { PoseLayer } from './pose-layer';
import { char, rig, type FakeImage } from './pose-layer-test-kit';

/** One standing Arcade frame of hero `sprite`: CharacterView.apply, then the real PoseLayer (reduced motion, so no idle pose moves it). */
function fight(sprite: string): { c: RenderCharacter; img: FakeImage; view: RenderView } {
  const { scene } = rig();
  const [w, h] = boxOfSlug(sprite);
  const c = char({ sprite, w, h, x: 400, px: 400, y: 200, py: 200 });
  const view = {
    tick: 1,
    arcade: () => ({ frozen: false, aim: () => 0, guarding: () => false, stunned: () => false, rooted: () => false, active: () => -1 }),
    forEachCharacter: (visit: (c: RenderCharacter) => void) => { visit(c); },
    forEachProjectile: () => undefined,
  } as unknown as RenderView;
  const cv = new CharacterView(scene, 1, true);
  const layer = new PoseLayer({ scene, view, characters: { peek: () => cv }, projectiles: { peek: () => undefined }, reduced: () => true });
  cv.apply(c, 1, 1, true);
  layer.frame(16, 16);
  return { c, img: cv.image as unknown as FakeImage, view };
}

/** Drawn size per hero: sim box x the Arcade hero scale (2) x the per-hero display scale. */
const EXPECTED = [['wispera', 3], ['zephra', 2.3], ['ouroth', 1.1], ['fiara', 2]] as const;

describe('per-hero display scale reaches the drawn body (hero-display-scale-ignored-1227)', () => {
  it.each(EXPECTED)('%s is drawn at %f x its sim box, centred on it with the feet on the box bottom', (sprite, k) => {
    const { c, img } = fight(sprite);
    expect(img.displayWidth).toBeCloseTo(c.w * k, 5);
    expect(img.displayHeight).toBeCloseTo(c.h * k, 5);
    expect(img.x + img.displayWidth / 2).toBeCloseTo(c.x + c.w / 2, 5);
    expect(img.y + img.displayHeight).toBeCloseTo(c.y + c.h, 5);
  });

  it.each(EXPECTED)('%s: spark and number anchors sit on the same body', (sprite) => {
    const { c, img, view } = fight(sprite);
    const loc = createLocator(view);
    expect(loc.at(c.id)).toBe(true);
    expect(loc.pt.x).toBeCloseTo(img.x + img.displayWidth / 2, 5);
    expect(loc.pt.y).toBeCloseTo(img.y + img.displayHeight / 2, 5);
    expect(loc.pt.top).toBeCloseTo(img.y, 5);
  });

});
