import { describe, expect, expectTypeOf, it } from 'vitest';
import type { FxSink } from './fx-sink';

/** fx-sink.ts is types only: this pins the contract (required vs optional members) with a recording fake. */
type Call = [name: string, ...args: unknown[]];

/** Minimal sink: only the required members, recording every call. */
function requiredOnly(calls: Call[]): FxSink {
  return {
    flash: (...a) => void calls.push(['flash', ...a]),
    burst: (...a) => void calls.push(['burst', ...a]),
    spark: (...a) => void calls.push(['spark', ...a]),
    shake: (...a) => void calls.push(['shake', ...a]),
    jitter: (...a) => void calls.push(['jitter', ...a]),
    number: (...a) => void calls.push(['number', ...a]),
    superCut: (...a) => void calls.push(['superCut', ...a]),
  };
}

const OPTIONAL = [
  'koPunch',
  'koWash',
  'ring',
  'superHit',
  'streaks',
  'debris',
  'recoil',
  'lunge',
  'impact',
  'frost',
  'signature',
  'pop',
] as const;

describe('FxSink contract', () => {
  it('a sink with only the required members satisfies the interface and records exact calls', () => {
    const calls: Call[] = [];
    const s = requiredOnly(calls);
    const offsets = new Float32Array([1, 0, 0, 1]);
    s.flash(1, 0xff0000);
    s.flash(2, 0x00ff00, 3);
    s.burst(1, offsets, 2, 0xabcdef, 'fire');
    s.spark(0, 0x123456, 'water', 1);
    s.shake(120, 4);
    s.jitter(1, 77);
    s.number(0, 12, true, false);
    s.superCut(1, 10, 40, false, 5);
    expect(calls).toEqual([
      ['flash', 1, 0xff0000],
      ['flash', 2, 0x00ff00, 3],
      ['burst', 1, offsets, 2, 0xabcdef, 'fire'],
      ['spark', 0, 0x123456, 'water', 1],
      ['shake', 120, 4],
      ['jitter', 1, 77],
      ['number', 0, 12, true, false],
      ['superCut', 1, 10, 40, false, 5],
    ]);
  });

  it('every optional member is absent on a minimal sink, so callers must guard with ?.', () => {
    const s = requiredOnly([]);
    for (const k of OPTIONAL) expect(k in s).toBe(false);
    expect(Object.keys(s).sort()).toEqual(['burst', 'flash', 'jitter', 'number', 'shake', 'spark', 'superCut']);
  });

  it('optional members take the documented argument shapes', () => {
    expectTypeOf<NonNullable<FxSink['ring']>>().parameters.toEqualTypeOf<[number, number, number]>();
    expectTypeOf<NonNullable<FxSink['superHit']>>().parameters.toEqualTypeOf<
      [number, number, number, boolean, boolean]
    >();
    expectTypeOf<NonNullable<FxSink['pop']>>().parameters.toEqualTypeOf<[number, number, number]>();
    expectTypeOf<FxSink['jitter']>().parameters.toEqualTypeOf<[number, number]>();
    expectTypeOf<FxSink['flash']>().parameters.toEqualTypeOf<[number, number, (number | undefined)?]>();
  });

  it('mutation check: dropping a required member is a type error', () => {
    // @ts-expect-error `jitter` is required; a sink without it must not compile
    const bad: FxSink = { ...requiredOnly([]), jitter: undefined };
    expect(Object.keys(bad)).toContain('jitter');
  });
});
