import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { EntityFlag, type RenderCharacter } from '@core/index';
import { CharacterView } from './character-view';
import { char } from './pose-layer-test-kit';

/** The hit flash, heavy-hit hold and hit-stop jitter last and wobble the same on any screen refresh rate. */

const c: RenderCharacter = char({ team: 1, sprite: 'no-such-sprite', flags: EntityFlag.alive, x: 0, px: 0 });

/** A view on a screen drawing `fps` frames a second, and where it last drew the body. */
function make(fps: number): { view: CharacterView; at: () => number } {
  let x = 0;
  const img: Record<string, unknown> = {};
  for (const m of ['setOrigin', 'setVisible', 'setDisplaySize', 'setAlpha', 'setTexture', 'setTint', 'setTintMode', 'clearTint']) img[m] = () => img;
  img['setPosition'] = (nx: number): unknown => { x = nx; return img; };
  const scene = { add: { image: () => img }, game: { loop: { delta: 1000 / fps } } };
  return { view: new CharacterView(scene as unknown as Phaser.Scene), at: () => x };
}

/** How long (ms) the wash shows after one hit. */
function flashMs(fps: number, holdFrames = 0): number {
  const { view } = make(fps);
  view.flash(0x123456, holdFrames);
  let frames = 0;
  for (let i = 0; i < 400; i++) {
    view.apply(c, 0, 1);
    if (view.washAlpha > 0) frames++;
  }
  return (frames * 1000) / fps;
}

/** How many times a second the jittering body changes sides. */
function flipsPerSecond(fps: number): number {
  const { view, at } = make(fps);
  view.jitter(1000);
  let flips = 0;
  let last = 0;
  for (let i = 0; i <= fps; i++) {
    view.apply(c, 0, 1);
    if (i > 0 && at() !== last) flips++;
    last = at();
  }
  return flips;
}

describe('CharacterView timing on any refresh rate', () => {
  it.each([30, 75, 120, 144, 240])('the hit flash lasts as long at %i Hz as at 60', (fps) => {
    expect(Math.abs(flashMs(fps) - flashMs(60))).toBeLessThanOrEqual(1000 / 30);
  });

  it.each([30, 120, 240])('a heavy hit holds as long at %i Hz as at 60', (fps) => {
    expect(Math.abs(flashMs(fps, 6) - flashMs(60, 6))).toBeLessThanOrEqual(1000 / 30);
  });

  it('still shows the fade on a computer drawing 8 frames a second', () => {
    const { view } = make(8);
    view.flash(0x123456);
    const seen: number[] = [];
    for (let i = 0; i < 4; i++) {
      view.apply(c, 0, 1);
      seen.push(view.washAlpha);
    }
    expect(seen.filter((a) => a > 0)).toHaveLength(3);
    expect(seen[0]).toBeGreaterThan(seen[2] ?? 1);
  });

  it.each([120, 144, 240])('the hit-stop jitter wobbles no faster at %i Hz than at 60', (fps) => {
    expect(flipsPerSecond(fps)).toBeLessThanOrEqual(flipsPerSecond(60) + 2);
    expect(flipsPerSecond(fps)).toBeGreaterThanOrEqual(flipsPerSecond(60) - 14);
  });

  it('the jitter still moves every frame at 30 Hz', () => {
    expect(flipsPerSecond(30)).toBe(30);
  });
});
