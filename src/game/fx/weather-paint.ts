import type Phaser from 'phaser';
import { LOGICAL_WIDTH, coreDisplayWidth, resolutionOf } from '../boot/viewport';
import { CHIP_RECTS_KEY, type HudRect } from '../hud/arcade-hud';
import { mute } from './grim-fx';
import { clearOfChips } from './pop-lanes';
import type { Particle } from './weather-fx';

/**
 * Paint helpers of the Arcade weather view (split from `weather-view.ts`, no behaviour change): the layout constants, the
 * object factory, the plates, glyphs, particle strokes and the Hud box registry. They hold no state of their own beyond
 * the boxes; the view owns the draw caches and passes everything in.
 */

/** Tint over the background (-1), under the trails (-0.5) and the fighters (0); particles over the fighters, under the shields (3). */
export const SKY_DEPTH = -0.75;
export const FALL_DEPTH = 2;
/** Over the HUD (100-102), like the round banners (110). */
export const HUD_DEPTH = 110;
/** LOGICAL_HEIGHT (boot/viewport.ts), kept here so the phaser-config chunk need not export it. */
export const ARENA_H = 720;
/** The tint also covers this much above and below the arena, so the portrait tall view shows no seam against the sky fills (never on screen in 16:9). */
export const TALL_EXTRA = 2000;
/**
 * Badge: centred under the hyper meters (y 124 to 134), which leave too narrow a gap between them for a phone-sized
 * label (in 2v2 the meters start 80 px nearer the centre).
 */
export const BADGE_X = LOGICAL_WIDTH / 2;
export const BADGE_Y = 146;
export const LABEL_PX = 28;
export const GLYPH = 26;
export const BAR_H = 6;
/** Time-bar notches every 2 s: the bar reads by its length and pattern, not colour. */
export const NOTCHES = 5;
/**
 * Weather-charge chip (WP-arcade-weather-charge): team 0's charge ("WEATHER 60%" and a bar notched in quarters, or
 * "WEATHER READY" with a blinking border) always shown, centred under the badge's slot.
 */
export const CHARGE_Y = 160;
export const CHARGE_PX = 18;
export const CHARGE_BAR_W = 130;
/** The weather badge sits on the same row as the chip, to its right, so the two read as one tucked-in strip. */
export const BADGE_SHIFT = 190;
/**
 * The called line sits right under the weather badge (one cluster with it, x of the badge, qa-r110 #8) instead of floating
 * mid-arena: CALL_GAP below the badge plate, clear of the round banners (y 320). Its half height is added at the origin.
 */
export const CALL_GAP = 6;
export const CALL_PX = 30;

/** The view's Phaser objects, made on the first frame the Hud runs. */
export interface WeatherParts {
  sky: Phaser.GameObjects.Graphics;
  fall: Phaser.GameObjects.Graphics;
  badge: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  call: Phaser.GameObjects.Text;
  bar: Phaser.GameObjects.Graphics;
  chip: Phaser.GameObjects.Text;
  sbadge: Phaser.GameObjects.Graphics;
  slabel: Phaser.GameObjects.Text;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** A Hud text in the grim serif style, hidden until used. */
export function weatherText(hud: Phaser.Scene, px: number, stroke: number): Phaser.GameObjects.Text {
  return hud.add
    .text(0, 0, '', {
      fontFamily: 'Georgia, "Times New Roman", serif', fontSize: `${String(px)}px`, fontStyle: 'normal', color: '#cfc8b8', stroke: '#0a0806', strokeThickness: stroke,
      resolution: resolutionOf(hud),
    })
    .setDepth(HUD_DEPTH)
    .setVisible(false);
}

/** Makes every object of the view (two Arena Graphics, the Hud Graphics and Texts). */
export function makeParts(arena: Phaser.Scene, hud: Phaser.Scene): WeatherParts {
  const text = (px: number, stroke: number): Phaser.GameObjects.Text => weatherText(hud, px, stroke);
  return {
    sky: arena.add.graphics().setDepth(SKY_DEPTH),
    fall: arena.add.graphics().setDepth(FALL_DEPTH),
    badge: hud.add.graphics().setDepth(HUD_DEPTH),
    // Up to 1.4x on a phone (as `phoneBoost` in boot/viewport.ts), so the label stays near 12 CSS px.
    label: text(Math.round(LABEL_PX * Math.min(1.4, Math.max(1, 900 / (coreDisplayWidth(hud) || 900)))), 5).setOrigin(0, 0),
    call: text(CALL_PX, 5).setOrigin(0.5),
    sbadge: hud.add.graphics().setDepth(HUD_DEPTH),
    slabel: text(Math.round(LABEL_PX * 0.7), 4).setOrigin(0, 0),
    bar: hud.add.graphics().setDepth(HUD_DEPTH),
    // Up to 24 logical px so the chip reads at least 10.5 CSS px on a phone (QA r34: it was 9).
    chip: text(Math.round(Math.min(24, Math.max(CHARGE_PX, 10.5 / ((coreDisplayWidth(hud) || 1280) / 1280)))), 4).setOrigin(0.5, 0).setVisible(true),
  };
}

/** A dark ash plate with a thin worn edge (a squared slab, not a rounded pill); opaque in high contrast. */
export function plate(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, highContrast: boolean): void {
  g.fillStyle(0x0f0d0b, highContrast ? 0.9 : 0.68).fillRect(x, y, w, h);
  g.lineStyle(1, highContrast ? 0xffffff : 0x4a4235, highContrast ? 1 : 0.7).strokeRect(x, y, w, h);
}

/**
 * Paints the badge: plate, glyph and the notched time bar of `fill` px in a `w` wide bar. `h` is the label height, (x, by0)
 * the label origin and `base` the weather's colour (muted unless high contrast). Returns the colour used.
 */
export function paintBadge(
  g: Phaser.GameObjects.Graphics, kind: number, base: number, x: number, by0: number, w: number, h: number, fill: number, highContrast: boolean,
): number {
  const color = highContrast ? base : mute(base, 0.55, 0.85);
  plate(g, x - 8, by0 - 4, w + 16, h + BAR_H + 12, highContrast);
  glyph(g, kind, x + GLYPH / 2, by0 + h / 2, color);
  const by = by0 + h + 2;
  g.fillStyle(0x000000, 0.8).fillRect(x, by, w, BAR_H);
  g.fillStyle(color, 1).fillRect(x, by, fill, BAR_H);
  g.lineStyle(highContrast ? 2 : 1, highContrast ? 0xffffff : 0x000000, 1).strokeRect(x, by, w, BAR_H);
  for (let q = 1; q < NOTCHES; q++) g.lineBetween(x + (q * w) / NOTCHES, by, x + (q * w) / NOTCHES, by + BAR_H);
  return color;
}

/** Paints the charge chip's plate and bar (`fill` px, notched in quarters; ready: gold with a white blinking border at `alpha`). */
export function paintCharge(
  g: Phaser.GameObjects.Graphics, cy: number, chipH: number, fill: number, ready: boolean, alpha: number, highContrast: boolean,
): void {
  const x = BADGE_X - CHARGE_BAR_W / 2;
  const by = cy + chipH + 2;
  plate(g, x - 8, cy - 4, CHARGE_BAR_W + 16, chipH + BAR_H + 12, highContrast);
  g.fillStyle(0x000000, 0.8).fillRect(x, by, CHARGE_BAR_W, BAR_H);
  g.fillStyle(ready ? 0xb39653 : 0x6f8796, 1).fillRect(x, by, fill, BAR_H);
  g.lineStyle(highContrast || ready ? 2 : 1, highContrast || ready ? 0xffffff : 0x000000, alpha).strokeRect(x, by, CHARGE_BAR_W, BAR_H);
  for (let q = 1; q < 4; q++) g.lineBetween(x + (q * CHARGE_BAR_W) / 4, by, x + (q * CHARGE_BAR_W) / 4, by + BAR_H);
}

/** Draws one weather particle (`pt`) of `kind` at `fade`: nothing for the sun, a rimmed grain or mote, or a dark-backed streak. */
export function paintParticle(fall: Phaser.GameObjects.Graphics, kind: number, color: number, pt: Particle, fade: number): void {
  // No drawn sun ray: three hard-edged diagonal wedges read as a stray beam across the fire stage (QA r28). The warm sky tint, the
  // badge and the ember/haze particle layer carry the sun; the ray paths stay in weather-fx for tests.
  if (kind === 1) return;
  if (pt.r > 0) {
    // A dark rim, then the grain or mote: readable on light and dark arenas alike.
    fall.fillStyle(0x000000, pt.a * fade * 0.22).fillCircle(pt.x, pt.y, pt.r + 2);
    fall.fillStyle(kind === 5 ? 0x3a1f66 : mute(color), pt.a * fade * 0.8).fillCircle(pt.x, pt.y, pt.r);
  } else {
    fall.lineStyle(4, 0x000000, pt.a * fade * 0.15).lineBetween(pt.x, pt.y, pt.x + pt.dx, pt.y + pt.dy);
    fall.lineStyle(1.5, mute(color), pt.a * fade * 0.8).lineBetween(pt.x, pt.y, pt.x + pt.dx, pt.y + pt.dy);
  }
}

/**
 * The Hud boxes of the charge chip and the badge, published under CHIP_RECTS_KEY (slot 2) so call-outs (PARRY, BLOCK) stay
 * clear of them (QA r109), and the two teams' status chips read back from the same key.
 */
export function createHudBoxes(hud: Phaser.Scene): {
  chipBox: Box;
  badgeBox: Box;
  statusChips: () => readonly (readonly HudRect[])[];
  publish: (chipShown: boolean, badgeShown: boolean, chipH: number) => void;
} {
  const chipBox: Box = { x: BADGE_X - CHARGE_BAR_W / 2 - 8, y: CHARGE_Y - 4, w: CHARGE_BAR_W + 16, h: 0 };
  const badgeBox: Box = { x: 0, y: BADGE_Y - 4, w: 0, h: 0 };
  const boxes: HudRect[] = [];
  const chipsOf: HudRect[][] = [[], []];
  const statusChips = (): readonly (readonly HudRect[])[] => {
    const all = hud.registry.get(CHIP_RECTS_KEY) as HudRect[][] | undefined;
    chipsOf[0] = all?.[0] ?? [];
    chipsOf[1] = all?.[1] ?? [];
    return chipsOf;
  };
  const publish = (chipShown: boolean, badgeShown: boolean, chipH: number): void => {
    const reg = hud.registry;
    let all = reg.get(CHIP_RECTS_KEY) as HudRect[][] | undefined;
    if (!all) reg.set(CHIP_RECTS_KEY, (all = [[], []]));
    chipBox.h = chipH + BAR_H + 12;
    boxes.length = 0;
    if (chipShown) boxes.push(chipBox);
    if (badgeShown && badgeBox.w > 0) boxes.push(badgeBox);
    all[2] = boxes;
  };
  return { chipBox, badgeBox, statusChips, publish };
}

/** Where the ambient sky badge goes for a label of `labelW` x `labelH`: updates `badgeBox` and returns its x, width and top (clear of status chips). */
export function layoutSkyBadge(
  badgeBox: Box, chips: readonly (readonly HudRect[])[], labelW: number, labelH: number,
): { x: number; w: number; top: number } {
  const w = labelW + 16;
  const x = BADGE_X + BADGE_SHIFT - w / 2;
  badgeBox.x = x;
  badgeBox.w = w;
  badgeBox.h = labelH + 8;
  const top = clearOfChips(chips, x, x + w, BADGE_Y - 4, badgeBox.h);
  badgeBox.y = top;
  return { x, w, top };
}

/**
 * The weather's glyph in a GLYPH box centred on (x, y): a sun with rays, three rain drops, blown sand lines and grains,
 * three wind lines, an eclipsed sun (a dark disc in a bright ring). Shape, not colour, tells them apart.
 */
export function glyph(g: Phaser.GameObjects.Graphics, kind: number, x: number, y: number, color: number): void {
  const r = GLYPH / 2;
  switch (kind) {
    case 1:
      g.fillStyle(color, 1).fillCircle(x, y, r * 0.5);
      g.lineStyle(3, color, 1);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        g.lineBetween(x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68, x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      break;
    case 2:
      g.fillStyle(color, 1);
      for (const [dx, dy] of [[-0.55, -0.2], [0.05, 0.25], [0.6, -0.25]] as const) {
        const cx = x + dx * r;
        const cy = y + dy * r;
        g.fillTriangle(cx, cy - r * 0.6, cx - r * 0.25, cy, cx + r * 0.25, cy).fillCircle(cx, cy, r * 0.25);
      }
      break;
    case 3:
      g.lineStyle(3, color, 1);
      for (let k = -1; k <= 1; k++) g.lineBetween(x - r, y + k * r * 0.6, x + r * (0.4 - 0.3 * k), y + k * r * 0.6);
      g.fillStyle(color, 1).fillCircle(x + r * 0.8, y - r * 0.3, 2).fillCircle(x + r * 0.9, y + r * 0.3, 2);
      break;
    case 4:
      g.lineStyle(3, color, 1);
      for (let k = -1; k <= 1; k++) {
        const ly = y + k * r * 0.6;
        g.lineBetween(x - r, ly, x + r * (0.7 - 0.25 * Math.abs(k)), ly);
        g.strokeCircle(x + r * (0.7 - 0.25 * Math.abs(k)), ly - r * 0.2, r * 0.2);
      }
      break;
    default:
      g.fillStyle(color, 1).fillCircle(x, y, r);
      g.fillStyle(0x10061e, 1).fillCircle(x + r * 0.15, y, r * 0.78);
  }
}
