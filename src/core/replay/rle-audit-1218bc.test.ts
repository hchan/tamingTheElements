import { describe, expect, it } from 'vitest';
import { CMD_MAX } from '../sim/commands';
import { rleDecode, rleEncode } from './rle';

describe('rle audit 1218bc', () => {
  it('encodes runs as value,count pairs', () => {
    expect(rleEncode([])).toEqual([]);
    expect(rleEncode([5])).toEqual([5, 1]);
    expect(rleEncode([0, 0, 0, 7, 7, 0])).toEqual([0, 3, 7, 2, 0, 1]);
    expect(rleEncode([1, 2, 1, 2])).toEqual([1, 1, 2, 1, 1, 1, 2, 1]);
  });

  it('decode inverts encode', () => {
    const v = [0, 0, 3, 3, 3, CMD_MAX, 0];
    expect(rleDecode(rleEncode(v))).toEqual(v);
    expect(rleDecode([4, 3])).toEqual([4, 4, 4]);
  });

  it('decode rejects odd length and bad counts', () => {
    expect(() => rleDecode([1])).toThrow(RangeError);
    expect(() => rleDecode([1, 0])).toThrow(RangeError);
    expect(() => rleDecode([1, -2])).toThrow(RangeError);
    expect(() => rleDecode([1, 1.5])).toThrow(RangeError);
  });

  it('decode enforces the command value range inclusively', () => {
    expect(rleDecode([CMD_MAX, 1])).toEqual([CMD_MAX]);
    expect(rleDecode([0, 1])).toEqual([0]);
    expect(() => rleDecode([CMD_MAX + 1, 1])).toThrow(RangeError);
    expect(() => rleDecode([-1, 1])).toThrow(RangeError);
    expect(() => rleDecode([0.5, 1])).toThrow(RangeError);
  });
});
