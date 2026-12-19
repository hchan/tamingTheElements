import { describe, expect, it } from 'vitest';
import { checkHello, decodeHello, encodeHello } from './handshake';
import type { Hello } from './handshake';

const base: Hello = {
  simVersion: 7,
  flags: 5,
  cheats: false,
  seed: 0xdeadbeef,
  chapter: 3,
  difficulty: 1.5,
  p1: [{ character: 'fiara', xp: 10 }],
  p2: [{ character: 'tree-noc', xp: 4000000000 }, { character: 'a1', xp: 0 }],
};

/** Header-only message (no roster bytes) plus the given tail. */
function raw(tail: number[], patch?: (dv: DataView) => void): Uint8Array {
  const buf = new Uint8Array(20 + tail.length);
  const dv = new DataView(buf.buffer);
  dv.setUint32(0, 0x54544502);
  dv.setFloat32(16, 1);
  patch?.(dv);
  buf.set(tail, 20);
  return buf;
}

describe('encode/decode exact', () => {
  it('round-trips every field', () => {
    expect(decodeHello(encodeHello(base))).toEqual(base);
    expect(decodeHello(encodeHello({ ...base, cheats: true }))?.cheats).toBe(true);
  });
  it('wire layout', () => {
    const b = encodeHello({ ...base, p1: [], p2: [] });
    expect([...b.subarray(0, 6)]).toEqual([0x54, 0x54, 0x45, 0x02, 0, 7]);
    expect(b.length).toBe(22);
    expect(b[20]).toBe(0);
    expect(b[21]).toBe(0);
  });
  it('rejects short buffers and a bad magic', () => {
    expect(decodeHello(raw([0, 0]))).toBeDefined();
    expect(decodeHello(raw([0]))).toBeUndefined(); // length 21
    expect(decodeHello(raw([0, 0], (dv) => { dv.setUint32(0, 0x54544503); }))).toBeUndefined();
  });
  it('cheats byte must be 0 or 1', () => {
    expect(decodeHello(raw([0, 0], (dv) => { dv.setUint8(10, 1); }))?.cheats).toBe(true);
    expect(decodeHello(raw([0, 0], (dv) => { dv.setUint8(10, 2); }))).toBeUndefined();
  });
  it('roster size limit is 4', () => {
    const one = [1, 97, 0, 0, 0, 0];
    expect(decodeHello(raw([4, ...one, ...one, ...one, ...one, 0]))?.p1.length).toBe(4);
    expect(decodeHello(raw([5, ...one, ...one, ...one, ...one, ...one, 0]))).toBeUndefined();
  });
  it('truncation is undefined', () => {
    expect(decodeHello(raw([0]))).toBeUndefined();
    expect(decodeHello(raw([1]))).toBeUndefined(); // no len byte
    expect(decodeHello(raw([1, 1, 97, 0, 0, 0]))).toBeUndefined(); // xp cut short
    expect(decodeHello(raw([1, 1, 97, 0, 0, 0, 0]))).toBeUndefined(); // second roster missing
    expect(decodeHello(raw([1, 1, 97, 0, 0, 0, 0, 0]))?.p1).toEqual([{ character: 'a', xp: 0 }]);
  });
  it('trailing bytes are undefined', () => {
    expect(decodeHello(raw([0, 0, 0]))).toBeUndefined();
  });
  it('slug length 0 and over 40 are refused, 40 is allowed', () => {
    expect(decodeHello(raw([1, 0, 0, 0, 0, 0, 0]))).toBeUndefined();
    const s = (n: number): number[] => Array.from({ length: n }, () => 97);
    expect(decodeHello(raw([1, 40, ...s(40), 0, 0, 0, 0, 0]))?.p1[0]?.character.length).toBe(40);
    expect(decodeHello(raw([1, 41, ...s(41), 0, 0, 0, 0, 0]))).toBeUndefined();
  });
  it('slug shape is enforced', () => {
    const w = (str: string): Uint8Array => raw([1, str.length, ...Array.from(str, (c) => c.charCodeAt(0)), 0, 0, 0, 0, 0]);
    expect(decodeHello(w('a-b'))).toBeDefined();
    expect(decodeHello(w('A'))).toBeUndefined();
    expect(decodeHello(w('-a'))).toBeUndefined();
    expect(decodeHello(w('a-'))).toBeUndefined();
    expect(decodeHello(w('a--b'))).toBeUndefined();
    expect(decodeHello(w('a_b'))).toBeUndefined();
  });
  it('non-finite difficulty is refused', () => {
    expect(decodeHello(raw([0, 0], (dv) => { dv.setFloat32(16, Infinity); }))).toBeUndefined();
    expect(decodeHello(raw([0, 0], (dv) => { dv.setFloat32(16, NaN); }))).toBeUndefined();
  });
});

describe('checkHello exact', () => {
  it('agrees on identical hellos', () => {
    expect(checkHello(base, { ...base })).toBeUndefined();
  });
  it('cheats on either side win over everything', () => {
    expect(checkHello({ ...base, cheats: true }, { ...base, seed: 1 })).toBe('cheats');
    expect(checkHello(base, { ...base, cheats: true, simVersion: 9 })).toBe('cheats');
  });
  it('reports each mismatch', () => {
    expect(checkHello(base, { ...base, simVersion: 8 })).toBe('simVersion');
    expect(checkHello(base, { ...base, flags: 6 })).toBe('flags');
    expect(checkHello(base, { ...base, seed: 1 })).toBe('seed');
    expect(checkHello(base, { ...base, chapter: 4 })).toBe('chapter');
    expect(checkHello(base, { ...base, difficulty: 2 })).toBe('difficulty');
    expect(checkHello(base, { ...base, p1: [{ character: 'fiara', xp: 11 }] })).toBe('roster');
    expect(checkHello(base, { ...base, p1: [{ character: 'other', xp: 10 }] })).toBe('roster');
    expect(checkHello(base, { ...base, p2: [] })).toBe('roster');
  });
  it('first difference wins in documented order', () => {
    const all = { ...base, simVersion: 8, flags: 6, seed: 1, chapter: 4, difficulty: 2, p1: [], p2: [] };
    expect(checkHello(base, all)).toBe('simVersion');
    expect(checkHello(base, { ...all, simVersion: 7 })).toBe('flags');
    expect(checkHello(base, { ...all, simVersion: 7, flags: 5 })).toBe('seed');
    expect(checkHello(base, { ...all, simVersion: 7, flags: 5, seed: base.seed })).toBe('chapter');
    expect(checkHello(base, { ...all, simVersion: 7, flags: 5, seed: base.seed, chapter: 3 })).toBe('difficulty');
  });
});
