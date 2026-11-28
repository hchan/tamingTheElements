import { describe, expect, it } from 'vitest';
import { ACTIONS, ALL_ROWS, DIRS, framesIn, rowIndex, rowKey, sheetCharacters, type Action } from './sheet-spec';

describe('sheet-spec', () => {
  it('rowKey joins action and direction', () => {
    expect(rowKey('walk', 'SW')).toBe('walk/SW');
  });

  it('framesIn returns the frame count per action and 0 for an unknown one', () => {
    expect(framesIn('hurt')).toBe(2);
    expect(framesIn('dash')).toBe(3);
    expect(framesIn('nope' as Action)).toBe(0);
  });

  it('rowIndex is action-block major, direction minor', () => {
    expect(rowIndex('idle', 'E')).toBe(0);
    expect(rowIndex('idle', 'NE')).toBe(DIRS.length - 1);
    expect(rowIndex('walk', 'E')).toBe(DIRS.length);
  });

  it('rowIndex throws on an unknown action', () => {
    expect(() => rowIndex('nope' as Action, 'E')).toThrow(/unknown action/);
  });

  it('ALL_ROWS covers every action x direction once, with dense indexes and unique keys', () => {
    expect(ALL_ROWS).toHaveLength(ACTIONS.length * DIRS.length);
    expect(ALL_ROWS.map((r) => r.index)).toEqual(ALL_ROWS.map((_, i) => i));
    expect(new Set(ALL_ROWS.map((r) => r.key)).size).toBe(ALL_ROWS.length);
    for (const r of ALL_ROWS) expect(r.frames).toBe(framesIn(r.action));
  });

  it('sheetCharacters is sorted, unique, and excludes Large and Up/Down variants', () => {
    const names = sheetCharacters();
    expect(names.length).toBeGreaterThan(0);
    expect(names).toEqual([...names].sort());
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(n).not.toMatch(/Large$|(Up|Down)$/);
  });
});
