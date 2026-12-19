import { describe, expect, it } from 'vitest';
import { REORDER_HOLD_MAX, REORDER_LEAD_MAX, REORDER_SKIP_MS } from './constants';
import { ReorderBuffer } from './seq';

describe('ReorderBuffer audit', () => {
  it('holds a seq exactly REORDER_LEAD_MAX ahead and drops one further', () => {
    const b = new ReorderBuffer<string>();
    expect(b.push(REORDER_LEAD_MAX + 1, 'far', 0)).toEqual([]);
    expect(b.holding).toBe(0);
    expect(b.push(REORDER_LEAD_MAX, 'edge', 0)).toEqual([]);
    expect(b.holding).toBe(1);
  });

  it('holds up to holdMax frames and releases on the next one', () => {
    const b = new ReorderBuffer<number>();
    for (let s = 1; s <= REORDER_HOLD_MAX; s++) expect(b.push(s, s, 0)).toEqual([]);
    expect(b.holding).toBe(REORDER_HOLD_MAX);
    const out = b.push(REORDER_HOLD_MAX + 1, REORDER_HOLD_MAX + 1, 0);
    expect(out).toHaveLength(REORDER_HOLD_MAX + 1);
    expect(b.nextSeq).toBe(REORDER_HOLD_MAX + 2);
    expect(b.holding).toBe(0);
  });

  it('skips exactly at REORDER_SKIP_MS after the gap opened, not before', () => {
    const b = new ReorderBuffer<string>();
    b.push(2, 'x', 100);
    expect(b.poll(100 + REORDER_SKIP_MS - 1)).toEqual([]);
    expect(b.poll(100 + REORDER_SKIP_MS)).toEqual(['x']);
    expect(b.nextSeq).toBe(3);
  });

  it('skip delivers held frames in seq order and a later gap restarts its own timer', () => {
    const c = new ReorderBuffer<string>();
    c.push(5, 'five', 0);
    c.push(3, 'three', 0);
    expect(c.poll(REORDER_SKIP_MS)).toEqual(['three', 'five']);
    expect(c.nextSeq).toBe(6);
    c.push(8, 'eight', 1000);
    expect(c.poll(1000 + REORDER_SKIP_MS - 1)).toEqual([]);
    expect(c.poll(1000 + REORDER_SKIP_MS)).toEqual(['eight']);
    const d = new ReorderBuffer<string>();
    d.push(2, 'first', 0);
    d.push(2, 'dup', 0);
    expect(d.push(0, 'zero', 0)).toEqual(['zero']);
    expect(d.push(1, 'one', 0)).toEqual(['one', 'first']);
  });
});
