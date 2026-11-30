import type Phaser from 'phaser';
import { EntityFlag, type RenderCharacter, type RenderView } from '@core/index';
import { coreDisplayWidth } from '../boot/viewport';
import { LABEL_COLOR, hex } from './terrain-chip-icons';
import { placeChipsIn, type ChipArrays } from './terrain-view-chips';
import { makeText, paintChip, type TerrainParts } from './terrain-view-draw';
import {
  AMBIENT_DEPTH, ARENA_H, ARENA_W, BADGE_PX, CHIP_DEPTH, CHIP_GAP, FIELD_BOTTOM_Y, FIELD_MID_Y, FIELD_TOP_Y, FLOOR_DEPTH, FX_DEPTH,
  GLOW_DEPTH, HUD_DEPTH, LABEL_DEPTH, LABEL_PX, type TerrainState,
} from './terrain-view-consts';
import { mountAmbient } from './terrain-ambient';
import { arcadeHeroScale, visualBox, type Box } from '../views/hero-scale';
import { MAX_PATCHES, PATCH_COLORS, PATCH_WORDS, chipOwner } from './terrain-fx';

const BODY_PAD = 8;
const MAX_BODIES = 16;

/** The floor chips' preallocated layout state and the drawn fighters' boxes (nothing allocates per frame). */
export interface ChipSet {
  readonly arrays: ChipArrays;
  readonly chipBox: Float64Array;
  readonly chipNear: Uint8Array;
  readonly chipFade: Float64Array;
  readonly chipAlpha: Float64Array;
  readonly chipShown: Uint8Array;
  readonly chipSlot: Uint8Array;
  readonly bodyBox: Float64Array;
  readonly viewRect: { x: number; y: number; w: number; h: number };
  /** How many fighter boxes `collect` stored this frame. */
  bodies: number;
  /** The one patch whose chip shows (the others' chips stay laid out but hidden; see chipOwner). */
  chipOwnerIdx: number;
  collect: (c: RenderCharacter) => void;
  near: (c: RenderCharacter) => void;
  meetsBody: (l: number, t: number, w: number, h: number) => boolean;
  place: (p: TerrainParts, count: number) => void;
}

export function createChipSet(): ChipSet {
  const chipBox = new Float64Array(MAX_PATCHES * 4);
  const chipNear = new Uint8Array(MAX_PATCHES);
  const chipSlot = new Uint8Array(MAX_PATCHES);
  const chipFade = new Float64Array(MAX_PATCHES).fill(1);
  const bodyBox = new Float64Array(MAX_BODIES * 4);
  const scratch: Box = { x: 0, y: 0, w: 0, h: 0 };
  const arrays: ChipArrays = {
    chipBox, chipCx: new Float64Array(MAX_PATCHES), chipPatchL: new Float64Array(MAX_PATCHES), chipPatchR: new Float64Array(MAX_PATCHES),
    chipYBase: new Float64Array(MAX_PATCHES), chipYAlt: new Float64Array(MAX_PATCHES), chipX: new Float64Array(MAX_PATCHES).fill(Number.NaN),
    chipY: new Float64Array(MAX_PATCHES).fill(Number.NaN), chipSlot, chipClear: new Uint8Array(MAX_PATCHES), chipFade,
  };
  const set: ChipSet = {
    arrays, chipBox, chipNear, chipFade, chipSlot, bodyBox,
    chipAlpha: new Float64Array(MAX_PATCHES),
    chipShown: new Uint8Array(MAX_PATCHES),
    viewRect: { x: 0, y: 0, w: ARENA_W, h: ARENA_H },
    bodies: 0,
    chipOwnerIdx: -1,
    near(c): void {
      if ((c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0) return;
      for (let i = 0; i < MAX_PATCHES; i++) {
        const x = chipBox[i * 4] ?? 0;
        const y = chipBox[i * 4 + 1] ?? 0;
        if (c.x < x + (chipBox[i * 4 + 2] ?? 0) + 72 && c.x + c.w > x - 72 && c.y < y + (chipBox[i * 4 + 3] ?? 0) + 24 && c.y + c.h > y - 24) chipNear[i] = 1;
      }
    },
    collect(c): void {
      if ((c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0 || set.bodies >= MAX_BODIES) return;
      const b = visualBox(c.x, c.y, c.w, c.h, arcadeHeroScale(c.h), scratch, ARENA_W);
      bodyBox[set.bodies * 4] = b.x - BODY_PAD;
      bodyBox[set.bodies * 4 + 1] = b.y - BODY_PAD;
      bodyBox[set.bodies * 4 + 2] = b.w + BODY_PAD * 2;
      bodyBox[set.bodies * 4 + 3] = b.h + BODY_PAD * 2;
      set.bodies++;
    },
    /** True when the chip rect (left, top, w, h) meets any drawn fighter box. */
    meetsBody(l, t, w, h): boolean {
      for (let b = 0; b < set.bodies; b++) {
        const bx = bodyBox[b * 4] ?? 0;
        const by = bodyBox[b * 4 + 1] ?? 0;
        if (l < bx + (bodyBox[b * 4 + 2] ?? 0) && l + w > bx && t < by + (bodyBox[b * 4 + 3] ?? 0) && t + h > by) return true;
      }
      return false;
    },
    place(p, count): void { placeChipsIn(arrays, p, count, set.viewRect, (l, t, w, h) => set.meetsBody(l, t, w, h)); },
  };
  return set;
}

/** The terrain view's Phaser objects, made on the first frame the Hud runs. */
export function makeTerrainParts(arena: Phaser.Scene, hud: Phaser.Scene): TerrainParts {
  // Up to 1.3x on a phone (the weather badge's boost), so the words stay near 8 CSS px.
  const boost = Math.min(1.3, Math.max(1, 900 / (coreDisplayWidth(hud) || 900)));
  return {
    bg: undefined,
    next: undefined,
    glow: arena.add.graphics().setDepth(GLOW_DEPTH),
    floor: arena.add.graphics().setDepth(FLOOR_DEPTH),
    fx: arena.add.graphics().setDepth(FX_DEPTH),
    labels: Array.from({ length: MAX_PATCHES }, () => makeText(arena, Math.round(LABEL_PX * boost), 5).setOrigin(0.5, 1).setPadding(8, 2, 8, 3).setDepth(LABEL_DEPTH)),
    chips: Array.from({ length: MAX_PATCHES }, () => arena.add.graphics().setDepth(CHIP_DEPTH).setVisible(false)),
    plate: hud.add.graphics().setDepth(HUD_DEPTH),
    badge: makeText(hud, Math.round(BADGE_PX * boost), 5).setOrigin(0, 0).setDepth(HUD_DEPTH),
    ambient: mountAmbient(arena, hud, AMBIENT_DEPTH),
  };
}

/** Sets each patch's word, chip slot candidates and chip art after the layout changed; fills `labels` with the words shown. */
export function layoutLabels(set: ChipSet, p: TerrainParts, stage: number, count: number, rects: readonly number[], highContrast: boolean, labels: string[]): void {
  const { chipCx, chipPatchL, chipPatchR, chipYBase, chipYAlt, chipSlot, chipClear, chipX } = set.arrays;
  const { chipBox } = set;
  labels.length = 0;
  set.chipOwnerIdx = chipOwner(rects, count, ARENA_W / 2);
  const word = PATCH_WORDS[stage - 1] ?? '';
  for (let i = 0; i < MAX_PATCHES; i++) {
    const t = p.labels[i];
    if (!t) continue;
    if (i >= count) {
      t.setVisible(false);
      continue;
    }
    labels.push(word);
    if (t.text !== word) t.setText(word);
    const cx = (rects[i * 4] ?? 0) + (rects[i * 4 + 2] ?? 0) / 2;
    // Chips sit out toward the nearer horizontal edge of the field (above the patch in the top half, below it in the bottom half), clear of the fighters' row.
    const top = rects[i * 4 + 1] ?? 0;
    const rh = rects[i * 4 + 3] ?? 0;
    const lower = top + rh / 2 > FIELD_MID_Y;
    const above = Math.max(FIELD_TOP_Y, Math.min(FIELD_BOTTOM_Y, top - CHIP_GAP));
    const below = Math.max(FIELD_TOP_Y, Math.min(FIELD_BOTTOM_Y, top + rh + t.height + CHIP_GAP));
    const cy = lower ? below : above;
    chipCx[i] = cx;
    chipPatchL[i] = rects[i * 4] ?? 0;
    chipPatchR[i] = (rects[i * 4] ?? 0) + (rects[i * 4 + 2] ?? 0);
    chipYBase[i] = cy;
    chipYAlt[i] = lower ? above : below;
    chipSlot[i] = 0;
    chipClear[i] = 0;
    chipX[i] = Number.NaN;
    t.setColor(highContrast ? hex(0xffffff) : LABEL_COLOR).setPosition(cx, cy);
    paintChip(p.chips[i], stage, t.width, t.height, PATCH_COLORS[stage - 1] ?? 0xffffff, i, highContrast, cx, cy);
    chipBox[i * 4] = cx - t.width / 2;
    chipBox[i * 4 + 1] = cy - t.height;
    chipBox[i * 4 + 2] = t.width;
    chipBox[i * 4 + 3] = t.height;
  }
}

/** Per frame: which chip words show, and their fade (easing faint while a fighter stands on or beside the chip). */
export function fadeChips(set: ChipSet, p: TerrainParts, count: number, hint: number, bannerUp: boolean, cut: boolean, stage: number, alpha: number, ease: number): void {
  const { chipFade, chipNear, chipShown, chipAlpha } = set;
  p.labels.forEach((t, i) => {
    // Hidden under the ROUND / FIGHT! banners so the chip words never bleed through their letters; not under the super cut-in band (qa-r98).
    const on = hint > 0 && stage !== 3 && i < count && i === set.chipOwnerIdx && !bannerUp && !cut;
    // A chip that appears (round start, after a banner) with a fighter already on it starts faint instead of fading down in plain view.
    if (on && !chipShown[i] && chipNear[i]) chipFade[i] = 0.15;
    chipShown[i] = on ? 1 : 0;
    chipFade[i] = Math.max(0.15, Math.min(1, (chipFade[i] ?? 1) + (chipNear[i] ? -ease / 64 : ease / 100)));
    const a = alpha * hint * (chipFade[i] ?? 1);
    chipAlpha[i] = on ? a : 0;
    t.setVisible(on).setAlpha(a);
    p.chips[i]?.setVisible(on).setAlpha(a);
  });
}

/** Per frame: collects the drawn fighters' boxes, lays the chips out clear of them and marks the chips a fighter stands over. */
export function refreshChips(set: ChipSet, view: RenderView, p: TerrainParts, count: number): void {
  set.bodies = 0;
  view.forEachCharacter(set.collect);
  set.place(p, count);
  set.chipNear.fill(0);
  view.forEachCharacter(set.near);
  const b = set.chipBox;
  for (let i = 0; i < count; i++) if (set.meetsBody(b[i * 4] ?? 0, b[i * 4 + 1] ?? 0, b[i * 4 + 2] ?? 0, b[i * 4 + 3] ?? 0)) set.chipNear[i] = 1;
}

/** The test probe's chip and fighter-box lists. */
export function chipProbe(set: ChipSet, count: number): Pick<TerrainState, 'chips' | 'bodies'> {
  const b = set.chipBox;
  const d = set.bodyBox;
  return {
    chips: Array.from({ length: Math.max(0, count) }, (_, i) => ({ x: b[i * 4] ?? 0, y: b[i * 4 + 1] ?? 0, w: b[i * 4 + 2] ?? 0, h: b[i * 4 + 3] ?? 0, alpha: set.chipAlpha[i] ?? 0, slot: set.chipSlot[i] ?? 0 })),
    bodies: Array.from({ length: set.bodies }, (_, k) => ({ x: d[k * 4] ?? 0, y: d[k * 4 + 1] ?? 0, w: d[k * 4 + 2] ?? 0, h: d[k * 4 + 3] ?? 0 })),
  };
}

/** Destroys every Phaser object the parts hold. */
export function destroyParts(parts: TerrainParts): void {
  parts.ambient.destroy();
  for (const o of [parts.bg, parts.next, parts.glow, parts.floor, parts.fx, parts.plate, parts.badge, ...parts.labels, ...parts.chips]) o?.destroy();
}
