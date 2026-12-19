import { describe, expect, it } from 'vitest';
import { TickBuf } from './tick-buf';

function filled(n: number): TickBuf<number> {
  const b = new TickBuf<number>();
  for (let i = 0; i < n; i++) b.push(i * 10);
  return b;
}

describe('TickBuf exact behaviour', () => {
  it('push/get/length/first', () => {
    const b = filled(5);
    expect(b.length).toBe(5);
    expect(b.first).toBe(0);
    expect(b.get(0)).toBe(0);
    expect(b.get(4)).toBe(40);
    expect(b.get(5)).toBeUndefined();
  });
  it('slice is half-open', () => {
    const b = filled(5);
    expect(b.slice(1, 3)).toEqual([10, 20]);
    expect(b.slice(0, 5)).toEqual([0, 10, 20, 30, 40]);
  });
  it('dropBelow under 32 dead entries does nothing', () => {
    const b = filled(40);
    b.dropBelow(31);
    expect(b.first).toBe(0);
    expect(b.get(0)).toBe(0);
  });
  it('dropBelow at exactly 32 compacts', () => {
    const b = filled(40);
    b.dropBelow(32);
    expect(b.first).toBe(32);
    expect(b.length).toBe(40);
    expect(b.get(31)).toBeUndefined();
    expect(b.get(32)).toBe(320);
    expect(b.get(39)).toBe(390);
  });
  it('dropBelow is capped by held items', () => {
    const b = filled(40);
    b.dropBelow(1000);
    expect(b.first).toBe(40);
    expect(b.length).toBe(40);
  });
  it('set ignores ticks below base, writes at or above it', () => {
    const b = filled(40);
    b.dropBelow(32);
    b.set(31, 777);
    expect(b.get(31)).toBeUndefined();
    b.set(32, 555);
    expect(b.get(32)).toBe(555);
    b.set(35, 666);
    expect(b.get(35)).toBe(666);
  });
  it('slice after compaction clamps from below and keeps absolute ticks', () => {
    const b = filled(40);
    b.dropBelow(32);
    expect(b.slice(0, 35)).toEqual([320, 330, 340]);
    expect(b.slice(36, 40)).toEqual([360, 370, 380, 390]);
    expect(b.slice(28, 35)).toEqual([320, 330, 340]);
  });
  it('push after compaction extends length', () => {
    const b = filled(40);
    b.dropBelow(32);
    b.push(1);
    expect(b.length).toBe(41);
    expect(b.get(40)).toBe(1);
  });
});
