import { describe, expect, it } from 'vitest';
import { CHIP_MARGIN, MAX_PATCHES, SLOT_HOLD } from './terrain-fx';
import { createChipArrays, placeChipsIn, type ChipArrays } from './terrain-view-chips';
import type { TerrainParts } from './terrain-view-draw';

interface Pos { x: number; y: number }
const W = 40;
const H = 10;
const VIEW = { x: 0, w: 800 };

/** One chip at i=0: base centre 400, base y 100 (box top 90), alt y 60, patch 300..500. */
function setup(): { a: ChipArrays; p: TerrainParts; label: Pos[]; chip: Pos[] } {
  const a = createChipArrays();
  a.chipBox[2] = W; a.chipBox[3] = H;
  a.chipCx[0] = 400; a.chipPatchL[0] = 300; a.chipPatchR[0] = 500; a.chipYBase[0] = 100; a.chipYAlt[0] = 60;
  const label: Pos[] = [];
  const chip: Pos[] = [];
  const p = {
    labels: [{ setPosition: (x: number, y: number) => { label.push({ x, y }); } }],
    chips: [{ setPosition: (x: number, y: number) => { chip.push({ x, y }); } }],
  } as unknown as TerrainParts;
  return { a, p, label, chip };
}
const covers = (top: number) => (_l: number, t: number): boolean => t === top;
const never = (): boolean => false;

describe('createChipArrays', () => {
  it('sizes every array to MAX_PATCHES (boxes x4) with NaN positions and opaque fade', () => {
    const a = createChipArrays();
    expect(a.chipBox.length).toBe(MAX_PATCHES * 4);
    for (const k of ['chipCx', 'chipPatchL', 'chipPatchR', 'chipYBase', 'chipYAlt', 'chipX', 'chipY', 'chipSlot', 'chipClear', 'chipFade'] as const) expect(a[k].length, k).toBe(MAX_PATCHES);
    expect(Number.isNaN(a.chipX[0])).toBe(true);
    expect(Number.isNaN(a.chipY[MAX_PATCHES - 1])).toBe(true);
    expect(Array.from(a.chipFade)).toEqual(new Array(MAX_PATCHES).fill(1));
    expect(Array.from(a.chipSlot)).toEqual(new Array(MAX_PATCHES).fill(0));
  });
});

describe('placeChipsIn', () => {
  it('places an uncovered chip at its base slot and moves label and chip once', () => {
    const { a, p, label, chip } = setup();
    placeChipsIn(a, p, 1, VIEW, never);
    expect(label).toEqual([{ x: 400, y: 100 }]);
    expect(chip).toEqual([{ x: 400, y: 100 }]);
    expect(a.chipBox[0]).toBe(380);
    expect(a.chipBox[1]).toBe(90);
    expect(a.chipSlot[0]).toBe(0);
    // unchanged next frame: no further setPosition calls
    placeChipsIn(a, p, 1, VIEW, never);
    expect(label.length).toBe(1);
  });
  it('skips chips without a label', () => {
    const { a, p, label } = setup();
    (p as { labels: unknown[] }).labels = [undefined];
    placeChipsIn(a, p, 1, VIEW, never);
    expect(label).toEqual([]);
    expect(Number.isNaN(a.chipX[0])).toBe(true);
  });
  it('pulls a chip inside the view margin', () => {
    const { a, p, label } = setup();
    placeChipsIn(a, p, 1, { x: 0, w: 410 }, never);
    expect(label[0]?.x).toBe(410 - CHIP_MARGIN - W / 2);
  });
  it('escapes to the alternate slot when the base is covered and the alternate is clear, landing opaque', () => {
    const { a, p, chip } = setup();
    a.chipFade[0] = 0.2;
    a.chipClear[0] = 7;
    placeChipsIn(a, p, 1, VIEW, covers(90));
    expect(a.chipSlot[0]).toBe(1);
    expect(a.chipFade[0]).toBe(1);
    expect(a.chipClear[0]).toBe(0);
    expect(chip).toEqual([{ x: 400, y: 60 }]);
    expect(a.chipBox[1]).toBe(50);
  });
  it('stays in the base slot when both slots are covered or there is no alternate', () => {
    const both = setup();
    placeChipsIn(both.a, both.p, 1, VIEW, () => true);
    expect(both.a.chipSlot[0]).toBe(0);
    const none = setup();
    none.a.chipYAlt[0] = 100;
    placeChipsIn(none.a, none.p, 1, VIEW, covers(90));
    expect(none.a.chipSlot[0]).toBe(0);
  });
  it('returns to the base slot only after SLOT_HOLD clear frames', () => {
    const { a, p } = setup();
    placeChipsIn(a, p, 1, VIEW, covers(90));
    expect(a.chipSlot[0]).toBe(1);
    a.chipFade[0] = 0.5;
    for (let i = 1; i < SLOT_HOLD; i++) {
      placeChipsIn(a, p, 1, VIEW, never);
      expect(a.chipSlot[0], `frame ${String(i)}`).toBe(1);
      expect(a.chipClear[0]).toBe(i);
    }
    placeChipsIn(a, p, 1, VIEW, never);
    expect(a.chipSlot[0]).toBe(0);
    expect(a.chipFade[0]).toBe(1);
    expect(a.chipBox[1]).toBe(90);
  });
  it('returns at once when the alternate slot gets covered, and resets the clear count while the base is covered', () => {
    const { a, p } = setup();
    placeChipsIn(a, p, 1, VIEW, covers(90));
    placeChipsIn(a, p, 1, VIEW, never);
    expect(a.chipClear[0]).toBe(1);
    placeChipsIn(a, p, 1, VIEW, covers(90));
    expect(a.chipClear[0]).toBe(0);
    expect(a.chipSlot[0]).toBe(1);
    placeChipsIn(a, p, 1, VIEW, covers(50));
    expect(a.chipSlot[0]).toBe(0);
  });
  it('a saturated clear counter (255) still returns to the base slot', () => {
    const { a, p } = setup();
    a.chipSlot[0] = 1;
    a.chipClear[0] = 255;
    placeChipsIn(a, p, 1, VIEW, never);
    expect(a.chipSlot[0]).toBe(0);
  });
});
