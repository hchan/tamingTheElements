import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { fakeScene, fakeObject, type Fake } from './terrain-view-testkit';
import { backdropImage, drawBadgeArt, drawFloorArt, makeText, paintChip, type TerrainParts } from './terrain-view-draw';
import { HUD_AVOID_KEY } from '../hud/arcade-hud';
import { BADGE_X, BADGE_Y, ICON } from './terrain-view-consts';
import { STAGE_ELEMENTS, VOID_BACKDROP_TINT } from './terrain-fx';

const asImg = (f: Fake | undefined): Phaser.GameObjects.Image | undefined => f as unknown as Phaser.GameObjects.Image | undefined;

describe('backdropImage', () => {
  it('returns the current image untouched when the texture is missing', () => {
    const { scene, made } = fakeScene([]);
    expect(backdropImage(scene, false, undefined, 1, 0)).toBeUndefined();
    expect(made).toHaveLength(0);
  });

  it('makes the image on first use and re-textures it for another stage', () => {
    const { scene, made } = fakeScene([`bg:${STAGE_ELEMENTS[0]}`, `bg:${STAGE_ELEMENTS[1]}`]);
    const img = backdropImage(scene, false, undefined, 1, 5) as unknown as Fake;
    expect(made).toHaveLength(1);
    expect(img.texture.key).toBe(`bg:${STAGE_ELEMENTS[0]}`);
    expect(img.depth).toBe(5);
    const again = backdropImage(scene, false, asImg(img), 2, 5) as unknown as Fake;
    expect(again).toBe(img);
    expect(made).toHaveLength(1);
    expect(img.texture.key).toBe(`bg:${STAGE_ELEMENTS[1]}`);
  });

  it('uses the void backdrop and tints it in the void fight', () => {
    const { scene } = fakeScene(['bg:void']);
    const tints: number[] = [];
    const made: Fake[] = [];
    const img = fakeObject('image', made, 'bg:void');
    const proxied = new Proxy(img, { get: (t, k: string) => (k === 'setTint' ? (n: number) => { tints.push(n); return t; } : t[k as keyof Fake]) });
    expect(backdropImage(scene, true, asImg(proxied), 1, 0)).toBe(asImg(proxied));
    expect(tints).toEqual([VOID_BACKDROP_TINT]);
  });
});

const parts = (): { p: TerrainParts; floor: Fake; glow: Fake; plate: Fake; badge: Fake; hud: Phaser.Scene } => {
  const { scene, made } = fakeScene();
  const floor = fakeObject('graphics', made);
  const glow = fakeObject('graphics', made);
  const plate = fakeObject('graphics', made);
  const badge = fakeObject('text', made);
  const p = { floor, glow, plate, badge } as unknown as TerrainParts;
  return { p, floor, glow, plate, badge, hud: scene };
};

describe('drawFloorArt', () => {
  it('draws glow rings and pad art per patch, clearing first', () => {
    const { p, floor, glow } = parts();
    floor.calls.push('stale');
    glow.calls.push('stale');
    drawFloorArt(p, 1, 2, [100, 300, 80, 80, 500, 320, 120, 100], false);
    expect(glow.calls.filter((c) => c === 'fillRoundedRect').length).toBeGreaterThan(0);
    expect(glow.calls).not.toContain('stale');
    expect(floor.calls.length).toBeGreaterThan(0);
    expect(floor.calls).not.toContain('stale');
  });

  it('draws nothing for zero patches', () => {
    const { p, floor, glow } = parts();
    drawFloorArt(p, 3, 0, [], true);
    expect(glow.calls).toEqual([]);
    expect(floor.calls).toEqual([]);
  });

  it('draws twice as many glow rings for two patches as for one', () => {
    const a = parts();
    const b = parts();
    drawFloorArt(a.p, 3, 1, [0, 0, 50, 50], false);
    drawFloorArt(b.p, 3, 2, [0, 0, 50, 50, 200, 0, 50, 50], false);
    expect(a.glow.calls.length).toBeGreaterThan(0);
    expect(b.glow.calls.length).toBe(2 * a.glow.calls.length);
  });
});

describe('paintChip', () => {
  it('ignores a missing chip', () => {
    expect(() => { paintChip(undefined, 1, 10, 10, 0, 0, false, 1, 2); }).not.toThrow();
  });
  it('draws the plate', () => {
    const made: Fake[] = [];
    const chip = fakeObject('graphics', made);
    paintChip(chip as unknown as Phaser.GameObjects.Graphics, 1, 40, 20, 0xffffff, 0, false, 7, 9);
    expect(chip.calls.length).toBeGreaterThan(0);
  });
});

describe('makeText', () => {
  it('creates a hidden text', () => {
    const { scene } = fakeScene();
    (scene.scale as unknown as { height: number }).height = 720;
    const t = makeText(scene, 20, 6) as unknown as Fake;
    expect(t.kind).toBe('text');
    expect(t.visible).toBe(false);
  });
});

type Box = { x: number; y: number; w: number; h: number };
const avoid = (hud: Phaser.Scene): Box[] => (hud.registry.get(HUD_AVOID_KEY) as Box[][])[0] ?? [];

describe('drawBadgeArt', () => {
  it('hides the badge and empties the avoid slot for an empty label', () => {
    const { p, badge, hud } = parts();
    drawBadgeArt(hud, p, 1, 'Heal', false);
    expect(avoid(hud)).toHaveLength(1);
    drawBadgeArt(hud, p, 1, '', false);
    expect(badge.visible).toBe(false);
    expect(avoid(hud)).toHaveLength(0);
  });

  it('shows the label and publishes the plate rect', () => {
    const { p, badge, plate, hud } = parts();
    drawBadgeArt(hud, p, 2, 'Heal', false);
    expect(badge.visible).toBe(true);
    expect(badge.text).toBe('Heal');
    expect(plate.calls).toEqual(expect.arrayContaining(['fillRoundedRect', 'strokeRoundedRect']));
    // fake text is 100 x 30: w = ICON + 8 + 100 + 20 + 15, h = 30 + 8 + 4.5
    expect(avoid(hud)[0]).toEqual({ x: BADGE_X - 8, y: BADGE_Y - 4, w: ICON + 8 + 100 + 20 + 15, h: 42.5 });
  });
});
