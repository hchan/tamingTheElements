import type { SimEvent } from '@core/index';
import { describe, expect, it } from 'vitest';
import { URCHIN_ARM_CUE, URCHIN_ARMED, URCHIN_OWNER, URCHIN_SHATTER_CUE, URCHIN_TRAP, URCHIN_TRIGGERED, urchinCueOf } from './rime-urchin-cue';

const ev = (kind: number, trap: number = URCHIN_TRAP, sourceId = 4): SimEvent => ({ kind, sourceId, trap }) as unknown as SimEvent;
const owner = (id: number) => (id === 4 ? URCHIN_OWNER : 'other');

describe('rime-urchin-cue exact values (1218bv)', () => {
  it('pins constants and cues', () => {
    expect([URCHIN_OWNER, URCHIN_ARMED, URCHIN_TRIGGERED, URCHIN_TRAP]).toEqual(['morblass', 71, 72, 3]);
    expect(URCHIN_ARM_CUE.layers).toEqual([[4, 5200, 3000, 40, 0.18], [1, 2637, 3520, 70, 0.1, 10]]);
    expect(URCHIN_SHATTER_CUE.layers).toEqual([
      [4, 6000, 1200, 320, 0.3],
      [0, 2093, 784, 260, 0.14, 20],
      [2, 220, 90, 200, 0.2, 40],
    ]);
  });
  it('maps events to cues', () => {
    expect(urchinCueOf(ev(71), owner, true)).toBe(URCHIN_ARM_CUE);
    expect(urchinCueOf(ev(72), owner, true)).toBe(URCHIN_SHATTER_CUE);
  });
  it('rejects non-matching events', () => {
    expect(urchinCueOf(ev(71), owner, false)).toBeUndefined();
    expect(urchinCueOf(ev(71, 2), owner, true)).toBeUndefined();
    expect(urchinCueOf(ev(70), owner, true)).toBeUndefined();
    expect(urchinCueOf(ev(73), owner, true)).toBeUndefined();
    expect(urchinCueOf(ev(71, 3, 9), owner, true)).toBeUndefined();
    expect(urchinCueOf(ev(72, 3, 9), owner, true)).toBeUndefined();
    expect(urchinCueOf(ev(71), () => undefined, true)).toBeUndefined();
  });
});
