import { describe, expect, it } from 'vitest';
import type { Element } from '@core/index';
import { gemCue, type GemCueKind } from './gem-cues';

const ELEMENTS: Element[] = ['fire', 'water', 'earth', 'air'];
const KINDS: GemCueKind[] = ['pickup', 'fizzle'];

describe('gem audio cues', () => {
  it('gives every gem element a pickup and a fizzle cue', () => {
    for (const e of ELEMENTS) for (const k of KINDS) expect(gemCue(e, k)?.layers.length).toBeGreaterThan(0);
  });

  it('sounds different per element and between pickup and fizzle', () => {
    const seen = new Set<string>();
    for (const e of ELEMENTS) for (const k of KINDS) seen.add(JSON.stringify(gemCue(e, k)));
    expect(seen.size).toBe(8);
  });

  it('keeps numbers finite and in range', () => {
    for (const e of ELEMENTS) for (const k of KINDS) {
      for (const [wave, f0, f1, ms, gain, delay = 0] of gemCue(e, k)?.layers ?? []) {
        for (const n of [wave, f0, f1, ms, gain, delay]) expect(Number.isFinite(n)).toBe(true);
        expect(f0).toBeGreaterThan(0);
        expect(f1).toBeGreaterThan(0);
        expect(ms).toBeGreaterThan(0);
        expect(gain).toBeGreaterThan(0);
        expect(gain).toBeLessThanOrEqual(1);
        expect(delay).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('has no cue for an element without a gem, and is stable', () => {
    expect(gemCue('void', 'pickup')).toBeUndefined();
    expect(gemCue('fire', 'pickup')).toBe(gemCue('fire', 'pickup'));
  });
});
