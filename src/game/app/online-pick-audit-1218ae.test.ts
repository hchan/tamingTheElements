import { describe, expect, it } from 'vitest';
import { ARCADE_RACES } from './arcade-pick';
import { decodePick, encodePick, onlineSetup } from './online-pick';

type Race = (typeof ARCADE_RACES)[number];
const R: readonly Race[] = ARCADE_RACES;
const r = (i: number): Race => R[i] as Race;

describe('online pick audit 1218ae', () => {
  it('decodes from a subarray view of a larger buffer (byteOffset honoured)', () => {
    const enc = encodePick({ race: r(0), bench: [r(1)], seed: 0xdeadbeef });
    const big = new Uint8Array(enc.length + 5);
    big.set(enc, 3);
    expect(decodePick(big.subarray(3, 3 + enc.length))).toEqual({ race: r(0), bench: [r(1)], seed: 0xdeadbeef });
  });

  it('keeps a full 32-bit seed, writes the layout bytes, refuses a wrong tag and a short body', () => {
    const enc = encodePick({ race: r(2), seed: -1 });
    expect(enc[0]).toBe(10);
    expect(enc[1]).toBe(r(2).length);
    expect(enc.length).toBe(2 + r(2).length + 4);
    expect(Array.from(enc.subarray(enc.length - 4))).toEqual([255, 255, 255, 255]);
    expect(decodePick(enc)?.seed).toBe(0xffffffff);
    const wrong = Uint8Array.from(enc);
    wrong[0] = 11;
    expect(decodePick(wrong)).toBeUndefined();
    expect(decodePick(enc.subarray(0, enc.length - 1))).toBeUndefined();
    expect(decodePick(Uint8Array.from(enc.subarray(0, enc.length - 1)))).toBeUndefined();
  });

  it('refuses a bench count of 3 even when three heroes follow', () => {
    const enc = encodePick({ race: r(0), bench: [r(1), r(2)], seed: 1 });
    const slug = (x: Race): number[] => Array.from(x, (c) => c.charCodeAt(0));
    const head = enc.subarray(0, 2 + r(0).length + 4);
    const bad = Uint8Array.of(...head, 3, r(1).length, ...slug(r(1)), r(2).length, ...slug(r(2)), r(3).length, ...slug(r(3)));
    expect(decodePick(bad)).toBeUndefined();
  });

  it('uses the host seed and teams; a smaller join bench trims the host bench', () => {
    const s = onlineSetup({ race: r(0), bench: [r(1), r(2)], seed: 11 }, { race: r(3), bench: [r(4), r(5)], seed: 99 });
    expect(s.seed).toBe(11);
    expect(s.p1.map((m) => m.character)).toEqual([r(0), r(1), r(2)]);
    expect(s.p2.map((m) => m.character)).toEqual([r(3), r(4), r(5)]);
    const t = onlineSetup({ race: r(0), bench: [r(1)], seed: 1 }, { race: r(3), bench: [r(4), r(5)], seed: 2 });
    expect(t.p1).toHaveLength(2);
    expect(t.p2.map((m) => m.character)).toEqual([r(3), r(4)]);
  });
});
