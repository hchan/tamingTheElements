import { describe, expect, it } from 'vitest';
import { checkHello, decodeHello, encodeHello, type Hello } from './handshake';

const H: Hello = { simVersion: 0x0102, flags: 0x0a0b0c0d, cheats: false, seed: 0x01020304, chapter: 3, difficulty: 1.5, p1: [{ character: 'ab', xp: 0x11223344 }], p2: [] };
const roster = (n: number, slug = 'a'): Hello['p1'] => Array.from({ length: n }, () => ({ character: slug, xp: 1 }));
const dec = (h: Partial<Hello>): Hello | undefined => decodeHello(encodeHello({ ...H, ...h }));

describe('handshake audit 1218ai', () => {
  it('pins the exact wire bytes', () => {
    expect([...encodeHello(H)]).toEqual([
      0x54, 0x54, 0x45, 0x02, 0x01, 0x02, 0x0a, 0x0b, 0x0c, 0x0d, 0, 1, 2, 3, 4, 3, 0x3f, 0xc0, 0, 0,
      1, 2, 97, 98, 0x11, 0x22, 0x33, 0x44, 0,
    ]);
    expect(dec({ cheats: true })?.cheats).toBe(true);
  });

  it('decode size boundaries: 22 bytes minimum, roster max 4, slug 1..40', () => {
    expect(dec({ p1: [], p2: [] })).toEqual({ ...H, p1: [], p2: [] });
    expect(encodeHello({ ...H, p1: [], p2: [] }).length).toBe(22);
    expect(decodeHello(encodeHello({ ...H, p1: [], p2: [] }).subarray(0, 21))).toBeUndefined();
    expect(dec({ p1: roster(4), p2: roster(4) })?.p2.length).toBe(4);
    expect(dec({ p1: roster(5) })).toBeUndefined();
    expect(dec({ p2: roster(5) })).toBeUndefined();
    expect(dec({ p1: roster(1, 'a'.repeat(40)) })?.p1[0]?.character).toBe('a'.repeat(40));
    expect(dec({ p1: roster(1, 'a'.repeat(41)) })).toBeUndefined();
    expect(dec({ p1: roster(1, '') })).toBeUndefined();
  });

  it('decode rejects bad slugs, cheats byte, non-finite difficulty, truncation', () => {
    for (const s of ['A', 'a--b', '-a', 'a-', 'a_b']) expect(dec({ p1: roster(1, s) })).toBeUndefined();
    expect(dec({ p1: roster(1, 'a-b9') })?.p1[0]?.character).toBe('a-b9');
    const b = encodeHello(H).slice();
    b[10] = 2;
    expect(decodeHello(b)).toBeUndefined();
    expect(dec({ difficulty: NaN })).toBeUndefined();
    expect(dec({ difficulty: Infinity })).toBeUndefined();
    const g = encodeHello(H);
    expect(decodeHello(g.subarray(0, g.length - 1))).toBeUndefined();
    expect(decodeHello(g.subarray(0, 22))).toBeUndefined();
    expect(decodeHello(g.subarray(0, 24))).toBeUndefined();
    expect(decodeHello(Uint8Array.from([...g, 0]))).toBeUndefined();
  });

  it('checkHello precedence and roster detail', () => {
    const x = (o: Partial<Hello>): ReturnType<typeof checkHello> => checkHello(H, { ...H, ...o });
    expect(x({ cheats: true, simVersion: 9 })).toBe('cheats');
    expect(x({ simVersion: 9, flags: 9, seed: 9 })).toBe('simVersion');
    expect(x({ flags: 9, seed: 9 })).toBe('flags');
    expect(x({ seed: 9, chapter: 9 })).toBe('seed');
    expect(x({ chapter: 9, difficulty: 9 })).toBe('chapter');
    expect(x({ difficulty: 9, p1: [] })).toBe('difficulty');
    expect(x({ p1: [{ character: 'ab', xp: 1 }] })).toBe('roster');
    expect(x({ p2: roster(1) })).toBe('roster');
    expect(x({})).toBeUndefined();
  });
});
