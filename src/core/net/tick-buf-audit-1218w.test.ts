import { describe, expect, it } from 'vitest';
import { TickBuf } from './tick-buf';

describe('TickBuf audit 1218w', () => {
  it('compacts at exactly 32 dead, and set at exactly base lands', () => {
    const b = new TickBuf<number>();
    for (let i = 0; i < 40; i++) b.push(i);
    b.dropBelow(32);
    expect(b.first).toBe(32);
    b.set(32, 900);
    expect(b.get(32)).toBe(900);
    expect(b.slice(32, 34)).toEqual([900, 33]);
    b.set(31, 5);
    expect(b.get(31)).toBeUndefined();
    expect(b.length).toBe(40);
  });
  it('31 dead is not compacted; slice end is absolute', () => {
    const b = new TickBuf<number>();
    for (let i = 0; i < 40; i++) b.push(i);
    b.dropBelow(31);
    expect(b.first).toBe(0);
    b.dropBelow(32);
    expect(b.slice(33, 36)).toEqual([33, 34, 35]);
    expect(b.slice(0, 33)).toEqual([32]);
  });
});
