import { describe, expect, it } from 'vitest';
import { CMD_MAX } from '../sim/commands';
import { rleDecode, rleEncode } from './rle';

describe('rle', () => {
  it('encodes empty and single values', () => {
    expect(rleEncode([])).toEqual([]);
    expect(rleEncode([7])).toEqual([7, 1]);
  });

  it('merges runs and splits on change, including A B A', () => {
    expect(rleEncode([1, 1, 1, 2, 1])).toEqual([1, 3, 2, 1, 1, 1]);
    expect(rleEncode([0, 0, 5, 5])).toEqual([0, 2, 5, 2]);
  });

  it('does not merge a value equal to a previous run count', () => {
    expect(rleEncode([2, 3])).toEqual([2, 1, 3, 1]);
    expect(rleEncode([1, 2, 2])).toEqual([1, 1, 2, 2]);
  });

  it('decodes runs', () => {
    expect(rleDecode([4, 3, 0, 1])).toEqual([4, 4, 4, 0]);
    expect(rleDecode([])).toEqual([]);
  });

  it('round-trips', () => {
    const v = [0, 0, 3, 3, 3, CMD_MAX, 0, 1, 1];
    expect(rleDecode(rleEncode(v))).toEqual(v);
  });

  it('rejects odd length', () => {
    expect(() => rleDecode([1, 2, 3])).toThrow(RangeError);
    expect(() => rleDecode([1])).toThrow('even');
  });

  it('accepts the value bounds 0 and CMD_MAX, rejects outside', () => {
    expect(rleDecode([0, 1])).toEqual([0]);
    expect(rleDecode([CMD_MAX, 1])).toEqual([CMD_MAX]);
    expect(() => rleDecode([-1, 1])).toThrow('command range');
    expect(() => rleDecode([CMD_MAX + 1, 1])).toThrow('command range');
    expect(() => rleDecode([1.5, 1])).toThrow('command range');
  });

  it('rejects bad run lengths, accepts 1', () => {
    expect(rleDecode([3, 1])).toEqual([3]);
    expect(() => rleDecode([3, 0])).toThrow('run length');
    expect(() => rleDecode([3, -2])).toThrow('run length');
    expect(() => rleDecode([3, 1.5])).toThrow('run length');
  });

  it('validates every pair, not just the first', () => {
    expect(() => rleDecode([1, 1, 2, 0])).toThrow('run length');
    expect(() => rleDecode([1, 1, -4, 1])).toThrow('command range');
  });
});
