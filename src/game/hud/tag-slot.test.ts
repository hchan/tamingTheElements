import { describe, expect, it } from 'vitest';
import { tagSlot } from './tag-slot';

const DEFAULT = { x: 193.5, y: 640 };

describe('tagSlot', () => {
  it('defaults to the third box of a left-aligned 77px bar', () => {
    expect(tagSlot).toEqual(DEFAULT);
  });

  it('is one shared mutable object: a write is visible to a later importer', async () => {
    const other = (await import('./tag-slot')).tagSlot;
    expect(other).toBe(tagSlot);
    try {
      tagSlot.x = 400;
      tagSlot.y = 600;
      expect(other).toEqual({ x: 400, y: 600 });
    } finally {
      Object.assign(tagSlot, DEFAULT);
    }
    expect(other).toEqual(DEFAULT);
  });
});
