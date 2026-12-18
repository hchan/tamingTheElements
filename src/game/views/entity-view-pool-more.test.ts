import { describe, expect, it } from 'vitest';
import { EntityViewPool } from './entity-view-pool';

function make() {
  let made = 0;
  const parked: number[] = [];
  const pool = new EntityViewPool<{ n: number }>(
    () => ({ n: made++ }),
    (v) => parked.push(v.n),
  );
  return { pool, parked, made: () => made };
}

describe('EntityViewPool (more)', () => {
  it('reuses the most recently parked view first', () => {
    const { pool, parked } = make();
    pool.begin();
    pool.acquire(1);
    pool.acquire(2);
    pool.end();
    pool.begin();
    pool.end();
    expect(parked).toEqual([0, 1]);
    pool.begin();
    expect(pool.acquire(7).n).toBe(1);
    expect(pool.acquire(8).n).toBe(0);
    pool.end();
  });

  it('clear drops active and parked views, so the next acquire creates a new one', () => {
    const { pool, made } = make();
    pool.begin();
    pool.acquire(1);
    pool.acquire(2);
    pool.end();
    pool.begin();
    pool.acquire(1);
    pool.end();
    pool.clear();
    const seen: number[] = [];
    pool.forEachView((v) => seen.push(v.n));
    expect(seen).toEqual([]);
    expect(pool.peek(1)).toBeUndefined();
    pool.begin();
    expect(pool.acquire(5).n).toBe(2);
    expect(made()).toBe(3);
  });

  it('forEachView visits each view once, active first', () => {
    const { pool } = make();
    pool.begin();
    pool.acquire(1);
    pool.acquire(2);
    pool.end();
    pool.begin();
    pool.acquire(2);
    pool.end();
    const order: number[] = [];
    pool.forEachView((v) => order.push(v.n));
    expect(order).toEqual([1, 0]);
  });

  it('a view acquired only in begin..end survives end; peek never acquires', () => {
    const { pool, parked } = make();
    expect(pool.peek(4)).toBeUndefined();
    pool.begin();
    pool.end();
    expect(parked).toEqual([]);
    pool.begin();
    pool.acquire(4);
    pool.end();
    expect(parked).toEqual([]);
    expect(pool.peek(4)?.n).toBe(0);
  });
});
