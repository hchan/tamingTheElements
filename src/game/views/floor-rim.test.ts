import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { EntityFlag, type RenderCharacter } from '@core/index';
import { CharacterView, setFloorElement } from './character-view';
import { floorRim } from './floor-rim';
import { BRIGHT_PALE } from './character-view-parts';

type Fake = Record<string, unknown> & { vis: boolean; tint: number };

function sceneWith(made: Fake[]): Phaser.Scene {
  const mk = (): Fake => {
    const o: Fake = { vis: false, tint: 0, texture: { key: 'k' } };
    for (const m of ['setOrigin', 'setDisplaySize', 'setFlipX', 'setAlpha', 'setFrame', 'setTexture', 'setPosition', 'setDepth', 'setBlendMode', 'clearTint', 'setTintMode', 'destroy']) o[m] = () => o;
    o.setVisible = (v: boolean) => { o.vis = v; return o; };
    o.setTint = (t: number) => { o.tint = t; return o; };
    made.push(o);
    return o;
  };
  return { add: { image: mk }, textures: { exists: () => true, get: () => ({ has: () => true, add: () => undefined }) } } as unknown as Phaser.Scene;
}

const char = (sprite: string): RenderCharacter => ({
  id: 1, team: 0, sprite, dir: 0, flags: EntityFlag.alive, x: 100, y: 50, px: 100, py: 50, w: 80, h: 80, hp: 1, maxHp: 1, restCap: 1, element: 'fire',
});

describe('floor rim light (QA r57)', () => {
  it('only Kindrel on fire and Nykra on void get a rim', () => {
    expect(floorRim('kindrel', 'fire')).toBeDefined();
    expect(floorRim('nykra', 'void')).toBeDefined();
    expect(floorRim('kindrel', 'water')).toBeUndefined();
    expect(floorRim('nykra', 'fire')).toBeUndefined();
    expect(floorRim('kindrel', undefined)).toBeUndefined();
  });

  it('Abyssor on water gets a rim, nowhere else', () => {
    expect(floorRim('abyssor', 'water')).toBeDefined();
    expect(floorRim('abyssor', 'fire')).toBeUndefined();
    expect(floorRim('zephra', 'water')).toBeUndefined();
  });

  it('Zephra (pale glow) gets the dark pool on the bright air floor instead of a pale glow', () => {
    expect(BRIGHT_PALE.has('zephra')).toBe(true);
  });

  it('CharacterView draws the rim for Kindrel on lava, and not on another floor', () => {
    const rimTint = floorRim('kindrel', 'fire')?.tint;
    const made: Fake[] = [];
    const view = new CharacterView(sceneWith(made));
    setFloorElement('fire');
    view.apply(char('kindrel'), 0, 1);
    expect(made.some((o) => o.tint === rimTint && o.vis)).toBe(true);
    setFloorElement('water');
    view.apply(char('kindrel'), 0, 1);
    expect(made.some((o) => o.tint === rimTint && o.vis)).toBe(false);
    setFloorElement(undefined);
  });
});
