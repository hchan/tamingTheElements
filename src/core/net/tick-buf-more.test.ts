import { describe, expect, it } from 'vitest';
import { TickBuf } from './tick-buf';

function filled(n: number): TickBuf<number> {
  const b = new TickBuf<number>();
  for (let i = 0; i < n; i++) b.push(i * 10);
  return b;
}

describe('TickBuf', () => {
  it('starts empty', () => {
    const b = new TickBuf<number>();
    expect(b.length).toBe(0);
    expect(b.first).toBe(0);
    expect(b.get(0)).toBeUndefined();
  });

  it('push appends at absolute ticks', () => {
    const b = filled(3);
    expect(b.length).toBe(3);
    expect(b.get(0)).toBe(0);
    expect(b.get(2)).toBe(20);
    expect(b.get(3)).toBeUndefined();
    expect(b.get(-1)).toBeUndefined();
  });

  it('set overwrites in place and can extend', () => {
    const b = filled(3);
    b.set(1, 99);
    expect(b.get(1)).toBe(99);
    expect(b.get(0)).toBe(0);
    expect(b.get(2)).toBe(20);
    b.set(3, 7);
    expect(b.length).toBe(4);
    expect(b.get(3)).toBe(7);
  });

  it('slice is half open and clamps below the base', () => {
    const b = filled(5);
    expect(b.slice(1, 3)).toEqual([10, 20]);
    expect(b.slice(0, 5)).toEqual([0, 10, 20, 30, 40]);
    expect(b.slice(2, 2)).toEqual([]);
    expect(b.slice(-5, 2)).toEqual([0, 10]);
  });

  it('dropBelow under the batch size is a no-op', () => {
    const b = filled(100);
    b.dropBelow(31);
    expect(b.first).toBe(0);
    expect(b.get(0)).toBe(0);
  });

  it('dropBelow compacts exactly at the batch size', () => {
    const b = filled(100);
    b.dropBelow(32);
    expect(b.first).toBe(32);
    expect(b.length).toBe(100);
    expect(b.get(31)).toBeUndefined();
    expect(b.get(32)).toBe(320);
    expect(b.get(99)).toBe(990);
  });

  it('dropBelow is bounded by the held items', () => {
    const b = filled(40);
    b.dropBelow(500);
    expect(b.first).toBe(40);
    expect(b.length).toBe(40);
    expect(b.get(39)).toBeUndefined();
    b.push(5);
    expect(b.length).toBe(41);
    expect(b.get(40)).toBe(5);
  });

  it('set below the base is ignored, at the base is kept', () => {
    const b = filled(64);
    b.dropBelow(32);
    b.set(31, 1);
    expect(b.get(31)).toBeUndefined();
    expect(b.length).toBe(64);
    b.set(32, 1);
    expect(b.get(32)).toBe(1);
  });

  it('slice after compaction clamps to the base and uses absolute ticks', () => {
    const b = filled(64);
    b.dropBelow(32);
    expect(b.slice(0, 34)).toEqual([320, 330]);
    expect(b.slice(33, 35)).toEqual([330, 340]);
  });

  it('repeated drops accumulate the base', () => {
    const b = filled(100);
    b.dropBelow(32);
    b.dropBelow(64);
    expect(b.first).toBe(64);
    expect(b.get(64)).toBe(640);
    b.dropBelow(70);
    expect(b.first).toBe(64);
  });
});
