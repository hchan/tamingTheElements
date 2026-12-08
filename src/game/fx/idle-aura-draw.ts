import type Phaser from 'phaser';
import { LINES, LINE_STRIDE, LineKind, MAX_PARTS_TOTAL, PARTS } from './idle-aura';
import { ATLAS_KEY } from './idle-aura-atlas';
import { CELL } from './idle-aura-paint';
import { ELEMENT_COLORS } from './element-colors';
import { mute } from './grim-fx';
import { BLEND_ADD } from './blend';

/** Drawing half of idle-aura-view.ts: tuning tables and the three per-frame draw passes (lines, halos, parts). Presentation only. */
export const IDLE_BACK_DEPTH = -0.27;
export const IDLE_FRONT_DEPTH = 0.4;
export const MAX_HALOS = 4;
const KIND_FRONT = [true, true, false, false, false]; // arc in front; crack, sheen, sonar behind
/** The pure parts are sized for a faint accent; at the real 160 px hero they need a lift to read (size x2.8, alpha x3.2). */
const SIZE_BOOST = 3.8;
const ALPHA_BOOST = 5;
/** Line shapes (arcs, cracks, sheen) get the same lift: alpha x2.4 and a thicker stroke. */
const LINE_BOOST = 2.4;
/**
 * Per-hero luminous halo (a soft additive glow of the element's light behind the body): the one thing that must read at phone
 * scale. Width/height as box multiples, peak alpha, and a bright element light (not the muted particle tint).
 */
const HALO_ALPHA = 0.7;
/** Per-element scale on the halo alpha: earth is a flat dust pall at 0.9 absolute (it was 0.55 and vanished on the brown floor); fire and water are lifted (idle-aura-tune: water read as nothing, fire as marginal). */
export const HALO_SCALE: Readonly<Record<string, number>> = { earth: 0.4 / 0.7, fire: 0.93, water: 1.7 }; // fire 1.6 to 0.93, round 2 (art-director REVISE: Sindarosa's wing glow merged into the fire floor; element-wide, there is no per-hero scale)
/** Peak alpha of one hero's halo. Pure. */
export function haloAlpha(element: string, pulse: number, amount: number, dim: number, highContrast: boolean): number {
  return HALO_ALPHA * (HALO_SCALE[element] ?? 1) * pulse * amount * dim * (highContrast ? 0.5 : 1);
}
/** Parts drawn flatter than tall (ground shapes), or taller than wide (flame tongues). */
const FLAT: Readonly<Record<string, number>> = { flame: 2.2, puddle: 0.3, ripple: 0.3, kick: 0.5, dust: 0.5 };
/**
 * Extra lift per part frame on top of SIZE_BOOST / ALPHA_BOOST (idle-aura-readable): at 1280x720 fire embers and flames, water
 * drops and bubbles and the earth dust, grit and pebbles were too small and faint to read. Frames are disjoint per element.
 */
export const PART_LIFT: Readonly<Record<string, { size: number; alpha: number }>> = {
  flame: { size: 1.3, alpha: 1.4 }, ember: { size: 1.5, alpha: 1.5 },
  drop: { size: 1.7, alpha: 1.6 }, bubble: { size: 1.7, alpha: 1.6 }, ripple: { size: 1.3, alpha: 1.8 }, puddle: { size: 1, alpha: 1.8 },
  grit: { size: 2, alpha: 1.6 }, pebble: { size: 1.7, alpha: 1.5 }, dust: { size: 1.3, alpha: 2.2 },
};
const NO_LIFT = { size: 1, alpha: 1 };
/** Earth cracks: a dark burnt-umber core with an amber edge. */
const CRACK_CORE = 0x6a4a20;
const CRACK_EDGE = 0xe0a030;
const COLOR_OF = [mute(ELEMENT_COLORS.fire), mute(ELEMENT_COLORS.air), CRACK_CORE, mute(ELEMENT_COLORS.water), mute(ELEMENT_COLORS.air)];

/** The slice of the view state the draw passes read and write (AuraState satisfies it structurally). */
export interface AuraDrawState {
  readonly arena: Phaser.Scene;
  backG: Phaser.GameObjects.Graphics | undefined;
  frontG: Phaser.GameObjects.Graphics | undefined;
  readonly imgs: Phaser.GameObjects.Image[];
  readonly halos: Phaser.GameObjects.Image[];
  readonly shades: Phaser.GameObjects.Image[];
  readonly haloData: Float32Array;
  readonly haloColor: number[];
  readonly haloAdd: boolean[];
  nHalo: number;
  nPart: number;
  nSeg: number;
  hidden: boolean;
  contrastNow: boolean;
  total: { parts: number; front: number; back: number; segs: number };
}

export function drawLines(st: AuraDrawState): void {
  const back = (st.backG ??= st.arena.add.graphics().setDepth(IDLE_BACK_DEPTH));
  const front = (st.frontG ??= st.arena.add.graphics().setDepth(IDLE_FRONT_DEPTH));
  back.clear();
  front.clear();
  for (let n = 0; n < st.nSeg; n++) {
    const o = n * LINE_STRIDE;
    const kind = LINES[o + 5] ?? 0;
    const a = Math.min(1, (LINES[o + 4] ?? 0) * (st.contrastNow ? 1.6 : LINE_BOOST));
    if (a <= 0.01) continue;
    const g = KIND_FRONT[kind] ? front : back;
    const x1 = LINES[o] ?? 0;
    const y1 = LINES[o + 1] ?? 0;
    const x2 = LINES[o + 2] ?? 0;
    const y2 = LINES[o + 3] ?? 0;
    const col = kind === LineKind.crack ? COLOR_OF[2] ?? 0 : COLOR_OF[kind === LineKind.sheen ? 3 : 1] ?? 0;
    const crack = kind === LineKind.crack;
    if (st.contrastNow) g.lineStyle(4, 0x000000, 0.5 * a).lineBetween(x1, y1, x2, y2);
    else if (crack) g.lineStyle(12, CRACK_EDGE, a * 0.3).lineBetween(x1, y1, x2, y2);
    else g.lineStyle(kind === LineKind.sheen ? 12 : 9, col, a * 0.3).lineBetween(x1, y1, x2, y2);
    g.lineStyle(crack ? 6 : kind === LineKind.sheen ? 5 : 3, col, crack ? 0.6 : Math.min(0.95, a)).lineBetween(x1, y1, x2, y2);
  }
}

export function drawHalos(st: AuraDrawState): void {
  const { arena, halos, shades, haloData } = st;
  for (let i = 0; i < MAX_HALOS; i++) {
    let im = halos[i];
    if (i >= st.nHalo || st.hidden) {
      im?.setVisible(false);
      shades[i]?.setVisible(false);
      continue;
    }
    im ??= halos[i] = arena.add.image(0, 0, ATLAS_KEY, 'halo').setBlendMode(BLEND_ADD).setDepth(IDLE_BACK_DEPTH - 0.01);
    // A dark pool under the light, so the glow reads on warm and bright floors too (light on light vanishes).
    const sh = (shades[i] ??= arena.add.image(0, 0, ATLAS_KEY, 'halo').setTint(0x000000).setDepth(IDLE_BACK_DEPTH - 0.02));
    const o = i * 5;
    sh.setVisible(true).setPosition(haloData[o] ?? 0, (haloData[o + 1] ?? 0) + 4).setScale((haloData[o + 2] ?? 0) * 1.1 / CELL, (haloData[o + 3] ?? 0) * 1.1 / CELL)
      .setAlpha(Math.min(0.6, (haloData[o + 4] ?? 0) * 0.55));
    im.setVisible(true).setPosition(haloData[o] ?? 0, haloData[o + 1] ?? 0).setScale((haloData[o + 2] ?? 0) / CELL, (haloData[o + 3] ?? 0) / CELL)
      .setAlpha(haloData[o + 4] ?? 0).setTint(st.haloColor[i] ?? 0xffffff).setBlendMode(st.haloAdd[i] ? BLEND_ADD : 0);
    if (!st.haloAdd[i]) sh.setVisible(false);
  }
}

/** Four passes keep the batches few: back normal, back additive, front normal, front additive. */
export function drawParts(st: AuraDrawState): void {
  const { arena, imgs } = st;
  let used = 0;
  let front = 0;
  let back = 0;
  for (let pass = 0; pass < 4; pass++) {
    const wantFront = pass >= 2;
    const wantAdd = pass % 2 === 1;
    for (let i = 0; i < st.nPart && used < MAX_PARTS_TOTAL; i++) {
      const p = PARTS[i];
      if (!p || p.front !== wantFront || p.add !== wantAdd || p.alpha <= 0.01) continue;
      let im = imgs[used];
      if (!im) {
        im = arena.add.image(0, 0, ATLAS_KEY, p.frame);
        imgs.push(im);
      }
      if (im.frame.name !== p.frame) im.setFrame(p.frame);
      const lift = PART_LIFT[p.frame] ?? NO_LIFT;
      const sc = (p.size * SIZE_BOOST * lift.size) / CELL;
      im.setVisible(true).setPosition(p.x, p.y).setScale(sc, sc * (FLAT[p.frame] ?? 1)).setRotation(p.rot).setAlpha(Math.min(1, p.alpha * ALPHA_BOOST * lift.alpha)).setTint(p.color)
        .setBlendMode(wantAdd ? BLEND_ADD : 0).setDepth(wantFront ? IDLE_FRONT_DEPTH : IDLE_BACK_DEPTH);
      used++;
      if (wantFront) front++;
      else back++;
    }
  }
  for (let i = used; i < imgs.length; i++) imgs[i]?.setVisible(false);
  if (st.hidden) for (const im of imgs) im.setVisible(false);
  if (st.hidden) { st.backG?.clear(); st.frontG?.clear(); }
  st.total = { parts: used, front, back, segs: st.nSeg };
}
