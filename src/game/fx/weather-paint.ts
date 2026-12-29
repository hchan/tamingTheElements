import { SERIF_FONT } from './fx-font';
import type Phaser from 'phaser';
import { WEATHER_CHARGE_FULL, arcadePlayfield } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { ambientHud, lightAnnouncer, lightBadge } from '../hud/ambient-badge';
import { ambientState } from './ambient-weather-view';
import { LOGICAL_WIDTH, coreDisplayWidth, followFontPx, resolutionOf } from '../boot/viewport';
import { CHIP_RECTS_KEY, type HudRect } from '../hud/arcade-hud';
import { mute } from './grim-fx';
import { clearOfChips } from './pop-lanes';
import { GLYPH, glyph, paintParticle } from './weather-glyph';
import { emittersFrozen } from './weather-particles';
import type { createWeatherParticles } from './weather-particles-view';
import {
  CALL_TICKS, MAX_PARTICLES, PARTICLE_COUNTS, PARTICLE_SPANS, SKY_TINTS, TICK_MS, WEATHER_COLORS, badgeFill, badgeLabel, callAlpha, callScale, chargeFill, chargeLabel,
  particle, progress, readyAlpha, tintAlpha, type Particle,
} from './weather-fx';

/**
 * Paint helpers of the Arcade weather view (split from `weather-view.ts`, no behaviour change): the layout constants, the
 * object factory, the plates, glyphs, particle strokes and the Hud box registry. They hold no state of their own beyond
 * the boxes; the view owns the draw caches and passes everything in.
 */

/** Tint over the background (-1), under the trails (-0.5) and the fighters (0); particles over the fighters, under the shields (3). */
export const SKY_DEPTH = -0.75;
const FALL_DEPTH = 2;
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
/**
 * The sky badge (DAY / NIGHT, or the SKY word) has one fixed place: centred under the timer block and the join-in prompt,
 * above the weather charge chip (y 156) and the playfield (y 200). No status chip reaches the centre column, so it never
 * moves (it used to share the cast badge's slot and slide under the chips, over the arena: sky-badge-place.test.ts).
 */
export const SKY_BADGE_TOP = 128;
export const SKY_LABEL_PX = 18;
export { GLYPH, glyph, paintParticle };
export const BAR_H = 6;
/** Time-bar notches every 2 s: the bar reads by its length and pattern, not colour. */
export const NOTCHES = 5;
/**
 * Weather-charge chip (WP-arcade-weather-charge): team 0's charge ("WEATHER 60%" and a bar notched in quarters, or
 * "WEATHER READY" with a blinking border) always shown, centred under the badge's slot.
 */
const CHARGE_Y = 160;
const CHARGE_PX = 18;
export const CHARGE_BAR_W = 130;
/** The weather badge sits on the same row as the chip, to its right, so the two read as one tucked-in strip. */
export const BADGE_SHIFT = 190;
/**
 * The called line sits right under the weather badge (one cluster with it, x of the badge, qa-r110 #8) instead of floating
 * mid-arena: CALL_GAP below the badge plate, clear of the round banners (y 320). Its half height is added at the origin.
 */
const CALL_GAP = 6;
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


/** A Hud text in the grim serif style, hidden until used. */
function weatherText(hud: Phaser.Scene, px: number, stroke: number): Phaser.GameObjects.Text {
  return hud.add
    .text(0, 0, '', {
      fontFamily: SERIF_FONT, fontSize: `${String(px)}px`, fontStyle: 'normal', color: '#cfc8b8', stroke: '#0a0806', strokeThickness: stroke,
      resolution: resolutionOf(hud),
    })
    .setDepth(HUD_DEPTH)
    .setVisible(false);
}

// Up to 1.4x on a phone (as `phoneBoost` in boot/viewport.ts), so the label stays near 12 CSS px.
const labelPx = (hud: Phaser.Scene): number => Math.round(LABEL_PX * Math.min(1.4, Math.max(1, 900 / (coreDisplayWidth(hud) || 900))));
// Up to 24 logical px so the chip reads at least 10.5 CSS px on a phone (QA r34: it was 9).
const chipPx = (hud: Phaser.Scene): number => Math.round(Math.min(24, Math.max(CHARGE_PX, 10.5 / ((coreDisplayWidth(hud) || 1280) / 1280))));

/** Re-sizes the boosted words for the window as it is now (resize, full screen). */
export function sizeWeatherTexts(p: WeatherParts, hud: Phaser.Scene): boolean {
  const label = followFontPx(p.label, labelPx(hud));
  const chip = followFontPx(p.chip, chipPx(hud));
  return label || chip;
}

/** Makes every object of the view (two Arena Graphics, the Hud Graphics and Texts). */
export function makeParts(arena: Phaser.Scene, hud: Phaser.Scene): WeatherParts {
  const text = (px: number, stroke: number): Phaser.GameObjects.Text => weatherText(hud, px, stroke);
  return {
    sky: arena.add.graphics().setDepth(SKY_DEPTH),
    fall: arena.add.graphics().setDepth(FALL_DEPTH),
    badge: hud.add.graphics().setDepth(HUD_DEPTH),
    label: text(labelPx(hud), 5).setOrigin(0, 0),
    call: text(CALL_PX, 5).setOrigin(0.5),
    sbadge: hud.add.graphics().setDepth(HUD_DEPTH),
    slabel: text(SKY_LABEL_PX, 4).setOrigin(0, 0),
    bar: hud.add.graphics().setDepth(HUD_DEPTH),
    chip: text(chipPx(hud), 4).setOrigin(0.5, 0).setVisible(true),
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

/** Where the ambient sky badge goes for a label of `labelW` x `labelH`: updates `badgeBox` and returns its left edge and width. */
export function layoutSkyBadge(badgeBox: Box, labelW: number, labelH: number): { x: number; w: number } {
  const w = labelW + 16;
  const x = BADGE_X - w / 2;
  badgeBox.x = x;
  badgeBox.y = SKY_BADGE_TOP;
  badgeBox.w = w;
  badgeBox.h = labelH + 2;
  return { x, w };
}

/** The view's draw caches: what the last frame painted (the test probe reads them; a draw repaints only when one changes). */
interface WeatherDrawn {
  badgeTop: number; chipTop: number; kind: number; label: string; fill: number; tint: number; particles: number; scale: number;
  charge: number; chargeText: string; chargeFill: number; ready: number; alpha: number;
}

/** The stateful draw closures of the weather view (split from `mountWeatherView`, no behaviour change). */
export interface WeatherPaintView {
  /** Accessibility flags the view refreshes once a second. */
  readonly flags: { reduced: boolean; highContrast: boolean };
  readonly drawn: WeatherDrawn;
  readonly sky: { text: string; alpha: number };
  readonly badgeBox: Box;
  readonly statusChips: () => readonly (readonly HudRect[])[];
  readonly publish: (chipShown: boolean, badgeShown: boolean, chipH: number) => void;
  /** The cast badge: a dark plate, the glyph, the word and seconds, and the notched time bar. */
  drawBadge(p: WeatherParts, kind: number, left: number): void;
  /** The charge chip: its text, then a plate, the bar and, ready, a blinking border. */
  drawCharge(p: WeatherParts, pm: number, clock: number): void;
  /** The ambient sky badge in its fixed place under the timer; speaks each change of sky. */
  drawSky(p: WeatherParts, a: number, castActive: boolean): void;
  /** The called line, timed on the view tick from `from`, under the badge. */
  drawCall(p: WeatherParts, clock: number, a: number, from: number, reduced: boolean): void;
  /** The sky tint and the Graphics particles of `kind`; `startedAt` is the view tick the tint fades in from, `sub` the frame time into the tick. */
  drawWeather(p: WeatherParts, kind: number, clock: number, left: number, startedAt: number, sub: number): void;
}

/** Makes the weather view's draw object over the Hud boxes; `wp` is the textured particle layers, `say` the live region. */
export function createWeatherPaint(
  arena: Phaser.Scene, hud: Phaser.Scene, wp: ReturnType<typeof createWeatherParticles>, say: (line: Announcement) => void, flags: { reduced: boolean; highContrast: boolean },
): WeatherPaintView {
  const { chipBox, badgeBox, statusChips, publish } = createHudBoxes(hud);
  const drawn: WeatherDrawn = { badgeTop: 0, chipTop: 0, kind: 0, label: '', fill: -1, tint: 0, particles: 0, scale: 1, charge: -1, chargeText: '', chargeFill: 0, ready: 1, alpha: 1 };
  const skyHud = ambientHud();
  const skyLight = lightAnnouncer();
  const sky = { text: '', alpha: 0 };
  const pt: Particle = { x: 0, y: 0, dx: 0, dy: 0, r: 0, a: 0 };
  const view: WeatherPaintView = {
    flags, drawn, sky, badgeBox, statusChips, publish,
    drawBadge(p, kind, left): void {
      const label = badgeLabel(kind, left);
      if (label !== drawn.label) p.label.setText(label).setVisible(true);
      const w = GLYPH + 8 + p.label.width;
      const x = BADGE_X + BADGE_SHIFT - w / 2;
      badgeBox.x = x - 8;
      badgeBox.w = w + 16;
      badgeBox.h = p.label.height + BAR_H + 12;
      // Slide the badge under any status chip it would hide (a second chip row reaches it); the called line follows it down.
      const badgeTop = clearOfChips(statusChips(), badgeBox.x, badgeBox.x + badgeBox.w, BADGE_Y - 4, badgeBox.h);
      const by0 = badgeTop + 4;
      const fill = badgeFill(left, w);
      badgeBox.y = badgeTop;
      if (label === drawn.label && kind === drawn.kind && fill === drawn.fill && badgeTop === drawn.badgeTop) return;
      drawn.badgeTop = badgeTop;
      drawn.label = label;
      drawn.fill = fill;
      p.label.setPosition(x + GLYPH + 8, by0);
      paintBadge(p.badge.clear(), kind, WEATHER_COLORS[kind - 1] ?? 0xffffff, x, by0, w, p.label.height, fill, flags.highContrast);
    },
    drawCharge(p, pm, clock): void {
      const ready = pm >= WEATHER_CHARGE_FULL;
      const alpha = ready ? readyAlpha(clock, flags.reduced) : 1;
      const chipTop = clearOfChips(statusChips(), chipBox.x, chipBox.x + chipBox.w, CHARGE_Y - 4, p.chip.height + BAR_H + 12);
      const cy = chipTop + 4;
      chipBox.y = chipTop;
      if (pm === drawn.charge && alpha === drawn.ready && chipTop === drawn.chipTop) return;
      drawn.chipTop = chipTop;
      drawn.charge = pm;
      drawn.ready = alpha;
      const label = chargeLabel(pm);
      if (label !== drawn.chargeText) p.chip.setText(label);
      drawn.chargeText = label;
      drawn.chargeFill = chargeFill(pm, CHARGE_BAR_W);
      p.chip.setPosition(BADGE_X, cy);
      paintCharge(p.bar.clear(), cy, p.chip.height, drawn.chargeFill, ready, alpha, flags.highContrast);
    },
    drawSky(p, a, castActive): void {
      const vs = ambientState(arena);
      const f = skyHud(vs, castActive, flags.reduced);
      if (f.line) say(f.line);
      // The DAY / NIGHT badge takes the place while the sky is clear; a weather word wins it.
      const lb = !f.badge && vs?.light ? lightBadge(vs.light, castActive, flags.reduced) : undefined;
      if (vs?.light && !castActive) {
        const l = skyLight(vs.light.phase);
        if (l) say(l);
      }
      const shownBadge = f.badge ?? lb;
      const alpha = shownBadge ? a * shownBadge.alpha : 0;
      const label = shownBadge && alpha > 0 ? shownBadge.label : '';
      if (label === '') {
        if (sky.text !== '') {
          p.sbadge.clear();
          p.slabel.setVisible(false);
          sky.text = '';
          sky.alpha = 0;
          badgeBox.w = 0;
        }
        return;
      }
      p.sbadge.setAlpha(alpha);
      p.slabel.setAlpha(alpha);
      sky.alpha = alpha;
      if (label !== sky.text) p.slabel.setText(label).setVisible(true);
      const { x, w } = layoutSkyBadge(badgeBox, p.slabel.width, p.slabel.height);
      if (label === sky.text) return;
      sky.text = label;
      p.slabel.setPosition(x + 8, SKY_BADGE_TOP + 1);
      plate(p.sbadge.clear(), x, SKY_BADGE_TOP, w, badgeBox.h, flags.highContrast);
    },
    drawCall(p, clock, a, from, reduced): void {
      if (!p.call.visible) return;
      const c = progress(clock, from, CALL_TICKS);
      drawn.scale = callScale(c, reduced);
      if (c >= 1) p.call.setVisible(false);
      else p.call.setPosition(BADGE_X + BADGE_SHIFT, badgeBox.y + badgeBox.h + CALL_GAP + p.call.height / 2).setScale(drawn.scale).setAlpha(clock < from ? 0 : a * 0.85 * callAlpha(c));
    },
    drawWeather(p, kind, clock, left, startedAt, sub): void {
      view.drawBadge(p, kind, left);
      drawn.kind = kind;
      const tint = SKY_TINTS[kind - 1] ?? SKY_TINTS[0];
      drawn.tint = tintAlpha(kind, clock - startedAt, left, flags.reduced);
      p.sky.clear().fillStyle(tint[0], drawn.tint).fillRect(0, -TALL_EXTRA, arcadePlayfield().w, ARENA_H + 2 * TALL_EXTRA);
      // Particles are motion only: none with reduced motion (the tint, badge and line carry the information).
      const fall = p.fall.clear();
      const n = flags.reduced ? 0 : Math.min(MAX_PARTICLES, PARTICLE_COUNTS[kind - 1] ?? 0);
      const color = WEATHER_COLORS[kind - 1] ?? 0xffffff;
      const fade = drawn.tint / tint[1];
      const cam = { scrollX: arena.cameras.main.worldView.x, viewW: arena.cameras.main.worldView.width };
      wp.set(kind, flags.reduced, arcadePlayfield().w, cam);
      wp.setWindow(cam);
      wp.setFade(fade);
      wp.setFrozen(emittersFrozen(sub, TICK_MS));
      const span = PARTICLE_SPANS[kind - 1] ?? 0;
      for (let i = 0; i < n; i++) {
        particle(kind, i, clock, pt);
        paintParticle(fall, kind, color, pt, fade);
        // One repeat to the right: the pan and the wide view show arena past the end of the path's span.
        pt.x += span;
        if (span > 0 && pt.x - pt.r < cam.scrollX + cam.viewW) paintParticle(fall, kind, color, pt, fade);
      }
      drawn.particles = n;
    },
  };
  return view;
}
