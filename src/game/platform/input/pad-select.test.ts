import { describe, expect, it } from 'vitest';
import { createPinnedPad, firstPad, nthPad, type PadSnapshot } from './pad-select';

const pad = (id: number, connected?: boolean): PadSnapshot & { id: number } => ({
  id,
  ...(connected === undefined ? {} : { connected }),
  axes: [],
  buttons: [],
});

describe('firstPad', () => {
  it('returns null for null, undefined and empty lists', () => {
    expect(firstPad(null)).toBeNull();
    expect(firstPad(undefined)).toBeNull();
    expect(firstPad([])).toBeNull();
  });

  it('skips null holes and returns the first pad', () => {
    const a = pad(1);
    expect(firstPad([null, null, a, pad(2)])).toBe(a);
  });

  it('skips disconnected pads but treats a missing connected flag as connected', () => {
    const b = pad(2, true);
    expect(firstPad([pad(1, false), b])).toBe(b);
    const c = pad(3);
    expect(firstPad([c])).toBe(c);
  });

  it('returns null when every pad is a hole or disconnected', () => {
    expect(firstPad([null, pad(1, false)])).toBeNull();
  });

  it('accepts array-likes', () => {
    const a = pad(1);
    expect(firstPad({ length: 2, 0: null, 1: a })).toBe(a);
  });
});

describe('nthPad', () => {
  it('returns null for null, undefined and empty lists', () => {
    expect(nthPad(null, 0)).toBeNull();
    expect(nthPad(undefined, 1)).toBeNull();
    expect(nthPad([], 0)).toBeNull();
  });

  it('returns the first and second connected pad for n = 0 and 1', () => {
    const a = pad(1);
    const b = pad(2);
    expect(nthPad([a, b], 0)).toBe(a);
    expect(nthPad([a, b], 1)).toBe(b);
  });

  it('counts only connected pads, ignoring holes and disconnected ones', () => {
    const a = pad(1);
    const b = pad(2, true);
    expect(nthPad([null, a, pad(9, false), null, b], 0)).toBe(a);
    expect(nthPad([null, a, pad(9, false), null, b], 1)).toBe(b);
  });

  it('returns null when n is beyond the connected pads', () => {
    expect(nthPad([pad(1), null, pad(2, false)], 1)).toBeNull();
    expect(nthPad([pad(1)], 5)).toBeNull();
  });

  it('returns null for a negative n', () => {
    expect(nthPad([pad(1)], -1)).toBeNull();
  });
});

describe('createPinnedPad', () => {
  const ip = (index: number): PadSnapshot => ({ index, axes: [], buttons: [] });
  it('keeps a side on its Gamepad.index when an earlier pad unplugs', () => {
    const a = ip(0);
    const b = ip(1);
    const side0 = createPinnedPad(0);
    const side1 = createPinnedPad(1);
    expect(side0([a, b])).toBe(a);
    expect(side1([a, b])).toBe(b);
    expect(side0([null, b])).toBeNull();
    expect(side1([null, b])).toBe(b);
    expect(side0([a, b])).toBe(a);
  });
  it('falls back to the ordinal pick until assigned, and for pads without an index', () => {
    const x = pad(5);
    expect(createPinnedPad(0)([x])).toBe(x);
    expect(createPinnedPad(0)([null, ip(2)])?.index).toBe(2);
  });
});
