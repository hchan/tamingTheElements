import { describe, expect, it } from 'vitest';
import { ACTIONS, ALL_ROWS, DIRS, FRAME, entryBox, entryFrame, frameRect, rowIndex, rowKey, type SheetEntry, type SheetsManifest } from './sheet-spec';

const manifest: SheetsManifest = { spec: { frame: 80, maxSize: 2048, dirs: [], actions: [] }, sheets: [] };
const entry = (over: Partial<SheetEntry> = {}): SheetEntry => ({ sprite: 'x', rows: [], ...over });

describe('sheet-spec row indexing', () => {
  it('rowIndex is action block times direction count plus direction position', () => {
    expect(rowIndex('idle', 'E')).toBe(0);
    expect(rowIndex('idle', 'NE')).toBe(DIRS.length - 1);
    expect(rowIndex('walk', 'E')).toBe(DIRS.length);
    expect(rowIndex('walk', 'S')).toBe(DIRS.length + 2);
  });

  it('rowIndex rejects an unknown action', () => {
    expect(() => rowIndex('nope' as never, 'E')).toThrow('unknown action nope');
  });

  it('ALL_ROWS lists every action x dir once, in index order', () => {
    expect(ALL_ROWS).toHaveLength(ACTIONS.length * DIRS.length);
    expect(ALL_ROWS.map((r) => r.index)).toEqual(ALL_ROWS.map((_, i) => i));
    expect(ALL_ROWS[9]).toEqual({ action: 'walk', dir: 'SE', key: rowKey('walk', 'SE'), index: 9, frames: 4 });
  });
});

describe('sheet-spec frame geometry', () => {
  const row = { key: 'idle/E', frames: [[0, 0], [80, 160]] as const };

  it('frameRect returns the frame rect, honouring a custom frame size', () => {
    expect(frameRect(row, 1)).toEqual({ x: 80, y: 160, w: FRAME, h: FRAME });
    expect(frameRect(row, 0, 240)).toEqual({ x: 0, y: 0, w: 240, h: 240 });
  });

  it('frameRect is undefined out of range', () => {
    expect(frameRect(row, 2)).toBeUndefined();
    expect(frameRect(row, -1)).toBeUndefined();
  });

  it('entryFrame prefers the entry frame over the manifest spec', () => {
    expect(entryFrame(entry(), manifest)).toBe(80);
    expect(entryFrame(entry({ frame: 240 }), manifest)).toBe(240);
  });

  it('entryBox is the whole frame when absent, else the explicit box', () => {
    expect(entryBox(entry({ frame: 240 }), manifest)).toEqual({ x: 0, y: 0, w: 240, h: 240 });
    expect(entryBox(entry({ box: [10, 20, 30, 40] }), manifest)).toEqual({ x: 10, y: 20, w: 30, h: 40 });
  });
});
