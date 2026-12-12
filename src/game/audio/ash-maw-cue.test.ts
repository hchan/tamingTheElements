import { describe, expect, it } from 'vitest';
import { MAW_OWNER as CORE_MAW_OWNER, SimEventKind, TrapKind, TrapReason } from '@core/index';
import { MAW_BITE, MAW_OWNER, MAW_PLACED, MAW_PLANT, MAW_TRIGGERED, mawCueOf } from './ash-maw-cue';

const heroOf = (id: number): string | undefined => (id === 0 ? 'sindarosa' : id === 1 ? 'pax' : undefined);
const ev = (kind: number, sourceId: number, extra: Record<string, number> = {}) => ({ tick: 1, seq: 0, kind, sourceId, trap: TrapKind.spike, ...extra });

describe('ash maw cue', () => {
  it('pins its owner and event kinds to the core', () => {
    expect(MAW_OWNER).toBe(CORE_MAW_OWNER);
    expect(MAW_PLACED).toBe(SimEventKind.trapPlaced);
    expect(MAW_TRIGGERED).toBe(SimEventKind.trapTriggered);
  });

  it('ends every layer within 700 ms and keeps numbers in range', () => {
    for (const layers of [MAW_PLANT, MAW_BITE]) {
      expect(layers.length).toBeGreaterThan(0);
      for (const [, f0, f1, ms, gain, delay = 0] of layers) {
        expect(ms + delay).toBeLessThanOrEqual(700);
        expect(f0).toBeGreaterThan(0);
        expect(f1).toBeGreaterThan(0);
        expect(gain).toBeGreaterThan(0);
        expect(gain).toBeLessThanOrEqual(1);
      }
    }
  });

  it('fires for a Sindarosa Spike plant and overlap trigger only, with the flag on', () => {
    expect(mawCueOf(ev(SimEventKind.trapPlaced, 0), heroOf, true)).toBe(MAW_PLANT);
    expect(mawCueOf(ev(SimEventKind.trapTriggered, 0, { reason: TrapReason.overlap }), heroOf, true)).toBe(MAW_BITE);
    expect(mawCueOf(ev(SimEventKind.trapTriggered, 0, { reason: TrapReason.timeout }), heroOf, true)).toBeUndefined();
    expect(mawCueOf(ev(SimEventKind.trapTriggered, 0, { reason: TrapReason.doused }), heroOf, true)).toBeUndefined();
    expect(mawCueOf(ev(SimEventKind.trapPlaced, 1), heroOf, true)).toBeUndefined();
    expect(mawCueOf(ev(SimEventKind.trapPlaced, 2), heroOf, true)).toBeUndefined();
    expect(mawCueOf(ev(SimEventKind.trapPlaced, 0, { trap: TrapKind.puddle }), heroOf, true)).toBeUndefined();
    expect(mawCueOf(ev(SimEventKind.trapPlaced, 0), heroOf, false)).toBeUndefined();
    expect(mawCueOf(ev(SimEventKind.trapTriggered, 0, { reason: TrapReason.overlap }), heroOf, false)).toBeUndefined();
  });
});
