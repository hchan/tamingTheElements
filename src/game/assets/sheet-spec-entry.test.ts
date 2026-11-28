import { describe, expect, it } from 'vitest';
import { entryBox, entryFrame, type SheetEntry, type SheetsManifest } from './sheet-spec';

const manifest: SheetsManifest = { spec: { frame: 80, maxSize: 2048, dirs: ['E'], actions: [] }, sheets: [] };
const entry = (extra: Omit<SheetEntry, 'sprite' | 'rows'> = {}): SheetEntry => ({ sprite: 'fiara', rows: [], ...extra });

describe('entryFrame', () => {
  it('falls back to the spec frame when the entry has none', () => {
    expect(entryFrame(entry(), manifest)).toBe(80);
  });

  it('prefers the entry frame', () => {
    expect(entryFrame(entry({ frame: 240 }), manifest)).toBe(240);
  });
});

describe('entryBox', () => {
  it('is the whole spec frame when the entry has no box', () => {
    expect(entryBox(entry(), manifest)).toEqual({ x: 0, y: 0, w: 80, h: 80 });
  });

  it('is the whole entry frame when the entry has a frame but no box', () => {
    expect(entryBox(entry({ frame: 240 }), manifest)).toEqual({ x: 0, y: 0, w: 240, h: 240 });
  });

  it('maps a box tuple to x, y, w, h', () => {
    expect(entryBox(entry({ frame: 240, box: [20, 30, 200, 190] }), manifest)).toEqual({ x: 20, y: 30, w: 200, h: 190 });
  });
});
