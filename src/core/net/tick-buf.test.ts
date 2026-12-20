import { describe, expect, it } from 'vitest';
import { TickBuf } from './tick-buf';

function filled(n: number): TickBuf<number> {
  const b = new TickBuf<number>();
  for (let i = 0; i < n; i++) b.push(i * 2);
  return b;
}

describe('TickBuf', () => {
  it('uses absolute tick indices for length, get and set', () => {
    const b = filled(5);
    expect(b.length).toBe(5);
    expect(b.first).toBe(0);
    expect(b.get(3)).toBe(6);
    expect(b.get(99)).toBeUndefined();
    b.set(3, 77);
    expect(b.get(3)).toBe(77);
  });

  it('dropBelow does nothing under the 32-entry batch', () => {
    const b = filled(100);
    b.dropBelow(31);
    expect(b.first).toBe(0);
    expect(b.get(0)).toBe(0);
  });

  it('dropBelow compacts once 32 are dead and keeps absolute indices', () => {
    const b = filled(100);
    b.dropBelow(40);
    expect(b.first).toBe(40);
    expect(b.length).toBe(100);
    expect(b.get(39)).toBeUndefined();
    expect(b.get(40)).toBe(80);
    expect(b.get(99)).toBe(198);
  });

  it('dropBelow never drops more than it holds', () => {
    const b = filled(40);
    b.dropBelow(1000);
    expect(b.first).toBe(40);
    expect(b.length).toBe(40);
    b.push(5);
    expect(b.get(40)).toBe(5);
    expect(b.length).toBe(41);
  });

  it('set below the base is ignored', () => {
    const b = filled(50);
    b.dropBelow(32);
    b.set(5, 123);
    expect(b.get(5)).toBeUndefined();
    expect(b.length).toBe(50);
  });

  it('slice clamps its start to the base and returns absolute ranges', () => {
    const b = filled(50);
    b.dropBelow(32);
    expect(b.slice(30, 34)).toEqual([64, 66]);
    expect(b.slice(34, 36)).toEqual([68, 70]);
  });
});
