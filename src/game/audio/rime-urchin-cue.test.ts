import { describe, expect, it } from 'vitest';
import { CHARACTERS, SimEventKind, TrapKind, URCHIN_OWNER as CORE_OWNER } from '@core/index';
import type { SimEvent } from '@core/index';
import { URCHIN_ARMED, URCHIN_ARM_CUE, URCHIN_OWNER, URCHIN_SHATTER_CUE, URCHIN_TRAP, URCHIN_TRIGGERED, urchinCueOf } from './rime-urchin-cue';

const ev = (kind: number, trap: number, sourceId = 1): SimEvent => ({ kind, tick: 0, sourceId, trap }) as unknown as SimEvent;
const heroOf = (id: number): string | undefined => (id === 1 ? 'morblass' : id === 2 ? 'pax' : undefined);

describe('rime urchin cue', () => {
  it('every layer ends within 700 ms', () => {
    for (const cue of [URCHIN_ARM_CUE, URCHIN_SHATTER_CUE]) {
      expect(cue.layers).toHaveLength(cue === URCHIN_ARM_CUE ? 2 : 3);
      for (const [, , , ms, , delay] of cue.layers) expect(ms + (delay ?? 0)).toBeLessThanOrEqual(700);
    }
  });
  it("fires only for Morblass's Spike with the flag on", () => {
    expect(urchinCueOf(ev(URCHIN_ARMED, URCHIN_TRAP), heroOf, true)).toBe(URCHIN_ARM_CUE);
    expect(urchinCueOf(ev(URCHIN_TRIGGERED, URCHIN_TRAP), heroOf, true)).toBe(URCHIN_SHATTER_CUE);
    expect(urchinCueOf(ev(URCHIN_TRIGGERED, URCHIN_TRAP), heroOf, false)).toBeUndefined();
    expect(urchinCueOf(ev(URCHIN_TRIGGERED, URCHIN_TRAP, 2), heroOf, true)).toBeUndefined();
    expect(urchinCueOf(ev(URCHIN_TRIGGERED, URCHIN_TRAP, 9), heroOf, true)).toBeUndefined();
    expect(urchinCueOf(ev(URCHIN_TRIGGERED, TrapKind.puddle), heroOf, true)).toBeUndefined();
    expect(urchinCueOf(ev(70, URCHIN_TRAP), heroOf, true)).toBeUndefined();
  });
  it('pins match core', () => {
    expect(URCHIN_OWNER).toBe(CORE_OWNER);
    expect(CHARACTERS.some((c) => c.id === URCHIN_OWNER)).toBe(true);
    expect(URCHIN_ARMED).toBe(SimEventKind.trapArmed);
    expect(URCHIN_TRIGGERED).toBe(SimEventKind.trapTriggered);
    expect(URCHIN_TRAP).toBe(TrapKind.spike);
  });
});
