import { describe, expect, it } from 'vitest';
import { sheetKey } from './sheet-frames';
import { DIRS, LEGACY_FRAME, MIRROR_OF, SHEET_MAX_BYTES } from './sheet-spec';

describe('sheet constants and keys', () => {
  it('namespaces the texture key per sprite', () => {
    expect(sheetKey('fiara')).toBe('sheet:fiara');
    expect(sheetKey('a')).not.toBe(sheetKey('b'));
  });

  it('keeps the legacy frame at 80 px', () => {
    expect(LEGACY_FRAME).toBe(80);
  });

  it('caps a sheet at 16 MiB', () => {
    expect(SHEET_MAX_BYTES).toBe(16 * 1024 * 1024);
  });

  it('mirrors only west-side directions, from known east-side ones', () => {
    for (const [west, east] of Object.entries(MIRROR_OF)) {
      expect(west.includes('W')).toBe(true);
      expect(east.includes('E')).toBe(true);
      expect(DIRS).toContain(west);
      expect(DIRS).toContain(east);
    }
    expect(Object.keys(MIRROR_OF)).toEqual(['W', 'NW', 'SW']);
  });
});
