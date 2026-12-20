import { describe, expect, it } from 'vitest';
import { assertNoNaN, hash } from './hash';
import { createSimState, F64_FIELDS, I32_FIELDS } from './state';

describe('hash audit 1218aq', () => {
  it('-0 equals +0 and every NaN hashes the same, but differs from 0', () => {
    const f = F64_FIELDS[0] as (typeof F64_FIELDS)[number];
    const a = createSimState(1);
    const b = createSimState(1);
    b[f][3] = -0;
    expect(hash(b)).toBe(hash(a));
    a[f][3] = NaN;
    const buf = new Float64Array(new Uint32Array([1, 0x7ff80001]).buffer);
    b[f][3] = buf[0] as number;
    expect(hash(a)).toBe(hash(b));
    expect(hash(a)).not.toBe(hash(createSimState(1)));
    b[f][3] = 1.5;
    expect(hash(b)).not.toBe(hash(createSimState(1)));
  });

  it('is sensitive to position, high bits and int fields', () => {
    const f = F64_FIELDS[0] as (typeof F64_FIELDS)[number];
    const i = I32_FIELDS[0] as (typeof I32_FIELDS)[number];
    const base = hash(createSimState(1));
    const lo = createSimState(1);
    lo[f][0] = 1;
    const hi = createSimState(1);
    hi[f][1] = 1;
    const neg = createSimState(1);
    neg[i][0] = -1;
    const big = createSimState(1);
    big[i][0] = 0x01000000;
    const hs = [base, hash(lo), hash(hi), hash(neg), hash(big)];
    expect(new Set(hs).size).toBe(5);
  });

  it('assertNoNaN throws on NaN or Infinity unless disabled', () => {
    const f = F64_FIELDS[0] as (typeof F64_FIELDS)[number];
    const s = createSimState(1);
    expect(() => { assertNoNaN(s); }).not.toThrow();
    s[f][2] = Infinity;
    expect(() => { assertNoNaN(s); }).toThrow(/index 2/);
    expect(() => { assertNoNaN(s, false); }).not.toThrow();
    s[f][2] = NaN;
    expect(() => { assertNoNaN(s); }).toThrow();
  });

  it('pins exact FNV values for a fresh state and a high-byte int', () => {
    const s = createSimState(1);
    expect(hash(s)).toBe(3898694196);
    const i = I32_FIELDS[0] as (typeof I32_FIELDS)[number];
    s[i][0] = 0x01000000;
    expect(hash(s)).toBe(638666035);
  });
});
