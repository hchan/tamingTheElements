import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { EntityFlag, type RenderCharacter } from '@core/index';
import { CharacterView, setFloorElement } from './character-view';
import { FLOOR_RIM_PAIRS, floorRim } from './floor-rim';
import { BRIGHT_PALE, GLOW_SPRITES } from './character-view-parts';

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
    expect(floorRim('kindrel', 'fire')).toEqual({ tint: 0xbfe8ff, alpha: 0.55 });
    expect(floorRim('nykra', 'void')).toEqual({ tint: 0xe6d2ff, alpha: 0.6 });
    expect(floorRim('kindrel', 'water')).toBeUndefined();
    expect(floorRim('nykra', 'fire')).toBeUndefined();
    expect(floorRim('kindrel', undefined)).toBeUndefined();
  });

  it('Abyssor on water gets a rim, and not on the air floor', () => {
    expect(floorRim('abyssor', 'water')).toEqual({ tint: 0xffe6b0, alpha: 0.85 });
    expect(floorRim('abyssor', 'air')).toBeUndefined();
    expect(floorRim('zephra', 'water')).toBeUndefined();
  });

  it('roster24 audit: lists each added floor/hero pair (sprite median within dE 15 of the floor)', () => {
    const added = [
      'fire/abyssor', 'fire/ouroth', 'fire/vortigal', 'water/nykra', 'water/vortigal',
      'earth/abyssor', 'earth/brazgor', 'earth/durrok', 'earth/ouroth', 'earth/treenoc', 'earth/vortigal', 'void/pax',
    ];
    const have = FLOOR_RIM_PAIRS.map(([f, h]) => `${f}/${h}`);
    for (const pair of added) {
      expect(have, pair).toContain(pair);
      const [f, h] = pair.split('/') as [string, string];
      expect(floorRim(h, f), pair).toEqual({ tint: f === 'void' ? 0xe6d2ff : f === 'water' ? 0xffe6b0 : 0xbfe8ff, alpha: f === 'void' ? 0.6 : f === 'water' ? 0.85 : 0.55 });
    }
    expect(have).toHaveLength(added.length + 3); // + kindrel/fire, nykra/void, abyssor/water
  });

  it('glow heroes keep their own halo: Wispera and the other GLOW_SPRITES never get a floor rim, and air has none', () => {
    for (const h of GLOW_SPRITES) for (const f of ['fire', 'water', 'earth', 'void', 'air']) expect(floorRim(h, f), `${f}/${h}`).toBeUndefined();
    for (const [, h] of FLOOR_RIM_PAIRS) expect(floorRim(h, 'air'), `air/${h}`).toBeUndefined();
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
