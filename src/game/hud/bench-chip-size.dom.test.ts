import { describe, expect, it } from 'vitest';
import { BENCH_LABEL_PX, BENCH_LABEL_ROW, labelWidth, markerLabelSlot } from './bench-support-markers';
import { CHIP_BOTTOM, CHIP_SIZE, chipRect } from './slim-hud';

// Pins the bench chip size and the "+15%" label size at 1280x720: the chips (and life bars) end by y 128 so the combo counter's
// ceiling is not pushed down, and the label is at least 12 px with rows that fit all three markers inside the chip.
describe('bench chip size and label', () => {
  it('keeps the chip row at or above y 128', () => {
    expect(CHIP_BOTTOM).toBeLessThanOrEqual(128);
    expect(chipRect(0, 0).y + CHIP_SIZE).toBeLessThan(CHIP_BOTTOM);
  });
  it('keeps the chip at least 56 px (qa-r13 readability)', () => {
    expect(CHIP_SIZE).toBeGreaterThanOrEqual(56);
  });
  it('makes the label readable and fits three rows and the "+15%" width inside the chip', () => {
    expect(BENCH_LABEL_PX).toBeGreaterThanOrEqual(12);
    const chip = chipRect(0, 0);
    const last = markerLabelSlot(chip, 2);
    expect(last.y + BENCH_LABEL_PX).toBeLessThanOrEqual(chip.y + chip.size);
    expect(BENCH_LABEL_ROW).toBeGreaterThanOrEqual(BENCH_LABEL_PX + 1);
    expect(labelWidth('+15%')).toBeLessThanOrEqual(chip.size / 2);
  });
});
