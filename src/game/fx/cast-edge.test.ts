import { describe, expect, it } from 'vitest';
import { ROLLBACK_WINDOW } from '@core/index';
import { CastEdge } from '@game/fx/cast-edge';

describe('CastEdge', () => {
  it('is silent on the first sight, and counts a risen ready tick only', () => {
    const e = new CastEdge<string>();
    expect(e.cast('a', 100)).toBe(false);
    expect(e.cast('a', 100)).toBe(false);
    expect(e.cast('a', 50)).toBe(false);
    expect(e.cast('a', 200)).toBe(true);
  });

  it('counts a rolled-back and replayed cast once, but a later cast again', () => {
    const e = new CastEdge<string>();
    e.cast('a', 0);
    expect(e.cast('a', 300)).toBe(true);
    e.cast('a', 0);
    expect(e.cast('a', 300 + ROLLBACK_WINDOW)).toBe(false);
    e.cast('a', 0);
    expect(e.cast('a', 300 - ROLLBACK_WINDOW)).toBe(false);
    e.cast('a', 0);
    expect(e.cast('a', 300 + ROLLBACK_WINDOW + 1)).toBe(true);
  });

  it('keeps slots apart', () => {
    const e = new CastEdge<number>();
    e.cast(1, 0);
    e.cast(2, 0);
    expect(e.cast(1, 90)).toBe(true);
    expect(e.cast(2, 90)).toBe(true);
  });

  it('forgetCounted lets the same ready tick count again; clear makes the next reading a first sight', () => {
    const e = new CastEdge<string>();
    e.cast('a', 0);
    e.cast('a', 300);
    e.forgetCounted();
    e.cast('a', 0);
    expect(e.cast('a', 300)).toBe(true);
    e.clear();
    expect(e.cast('a', 900)).toBe(false);
  });
});
