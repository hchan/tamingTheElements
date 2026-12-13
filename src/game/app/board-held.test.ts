import { describe, expect, it } from 'vitest';
import { dirFromKeys } from './board-cursor';
import { BoardKeys } from './board-held';

describe('BoardKeys', () => {
  it('tracks down, up and new presses', () => {
    const k = new BoardKeys();
    k.down('ArrowRight');
    k.down('ArrowRight');
    expect(dirFromKeys(k.held)).toBe('e');
    expect(k.drain()).toEqual(['ArrowRight']);
    expect(k.drain()).toEqual([]);
    k.up('ArrowRight');
    expect(k.held.size).toBe(0);
  });

  it('blur drops held keys and pending presses so the cursor stops stepping', () => {
    const k = new BoardKeys();
    k.down('ArrowRight');
    k.blur();
    expect(k.held.size).toBe(0);
    expect(dirFromKeys(k.held)).toBeUndefined();
    expect(k.drain()).toEqual([]);
  });
});
