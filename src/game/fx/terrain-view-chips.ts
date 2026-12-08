import { CHIP_MARGIN, MAX_PATCHES, SLOT_HOLD, chipCentreX } from './terrain-fx';
import type { TerrainParts } from './terrain-view-draw';

/** The per-chip typed arrays the view owns and `placeChipsIn` updates in place (move-only split of terrain-view.ts). */
export interface ChipArrays {
  chipBox: Float64Array; chipCx: Float64Array; chipPatchL: Float64Array; chipPatchR: Float64Array; chipYBase: Float64Array; chipYAlt: Float64Array;
  chipX: Float64Array; chipY: Float64Array; chipSlot: Uint8Array; chipClear: Uint8Array; chipFade: Float64Array;
}

/** Fresh preallocated chip arrays (nothing allocates per frame): x/y/w/h boxes, slot candidates, fade levels. */
export function createChipArrays(): ChipArrays {
  const n = MAX_PATCHES;
  return {
    chipBox: new Float64Array(n * 4), chipCx: new Float64Array(n), chipPatchL: new Float64Array(n), chipPatchR: new Float64Array(n),
    chipYBase: new Float64Array(n), chipYAlt: new Float64Array(n), chipX: new Float64Array(n).fill(Number.NaN), chipY: new Float64Array(n).fill(Number.NaN),
    chipSlot: new Uint8Array(n), chipClear: new Uint8Array(n), chipFade: new Float64Array(n).fill(1),
  };
}

/** Per frame: the chip's slot (escape a head now, return after SLOT_HOLD clear frames), its x inside the view, and its plate box. */
export const placeChipsIn = (
a: ChipArrays, p: TerrainParts, count: number, viewRect: { x: number; w: number }, meetsBody: (l: number, t: number, w: number, h: number) => boolean,
): void => {
const { chipBox, chipCx, chipPatchL, chipPatchR, chipYBase, chipYAlt, chipX, chipY, chipSlot, chipClear, chipFade } = a;
  for (let i = 0; i < count; i++) {
    const t = p.labels[i];
    if (!t) continue;
    const w = chipBox[i * 4 + 2] ?? 0;
    const h = chipBox[i * 4 + 3] ?? 0;
    const x = chipCentreX(chipCx[i] ?? 0, w, chipPatchL[i] ?? 0, chipPatchR[i] ?? 0, viewRect.x, viewRect.x + viewRect.w, CHIP_MARGIN);
    const yBase = chipYBase[i] ?? 0;
    const yAlt = chipYAlt[i] ?? 0;
    const hasAlt = yAlt !== yBase;
    let slot = chipSlot[i] ?? 0;
    const baseCovered = meetsBody(x - w / 2, yBase - h, w, h);
    if (slot === 0) {
      if (baseCovered && hasAlt && !meetsBody(x - w / 2, yAlt - h, w, h)) {
        slot = 1;
        chipClear[i] = 0;
        chipFade[i] = 1; // the new slot is clear of every body by construction: land opaque (CHIP-FADE-1)
      }
    } else if (baseCovered) {
      chipClear[i] = 0;
      // Both slots covered: stay (the fade handles it); only the alternate covered: escape now.
    } else {
      chipClear[i] = Math.min(255, (chipClear[i] ?? 0) + 1);
      if ((chipClear[i] ?? 0) >= SLOT_HOLD || meetsBody(x - w / 2, yAlt - h, w, h)) {
        slot = 0;
        chipFade[i] = 1;
      }
    }
    chipSlot[i] = slot;
    const y = slot === 0 ? yBase : yAlt;
    chipBox[i * 4] = x - w / 2;
    chipBox[i * 4 + 1] = y - h;
    if (Math.abs(x - (chipX[i] ?? Number.NaN)) > 0.25 || Math.abs(y - (chipY[i] ?? Number.NaN)) > 0.25 || Number.isNaN(chipX[i] ?? Number.NaN)) {
      chipX[i] = x;
      chipY[i] = y;
      t.setPosition(x, y);
      p.chips[i]?.setPosition(x, y);
    }
  }
};
