import { describe, expect, it } from 'vitest';
import { elementRingColor, heroAbbrev, labelColor, pieceLabels } from './board-piece-label';
import type { DrawItem } from './board-draw';

describe('board-piece-label audit 1218al', () => {
  it('abbrev, colours', () => {
    expect(heroAbbrev('fiara')).toBe('FIA');
    expect(heroAbbrev('ab')).toBe('AB');
    expect(labelColor(0)).toBe('#24202c');
    expect(labelColor(1)).toBe('#f2e6c8');
    expect(elementRingColor('water')).toBe(0x2f7fc4);
  });
  it('labels pieces only, geometry exact', () => {
    const items = [
      { kind: 'piece', rect: { x: 10, y: 20, w: 100, h: 50 }, color: 0, text: '', pieceId: 2, side: 1 },
      { kind: 'target', rect: { x: 0, y: 0, w: 5, h: 5 }, color: 0 },
      { kind: 'piece', rect: { x: 0, y: 0, w: 10, h: 10 }, color: 0, text: '', pieceId: 99, side: 0 },
    ] as unknown as DrawItem[];
    const pieces = [{ id: 2, hero: { id: 'treenoc', element: 'earth' } }] as never;
    expect(pieceLabels(items, pieces)).toEqual([
      { pieceId: 2, cx: 60, cy: 45, element: 'earth', side: 1, text: 'TRE', portrait: 'map:treenocLarge', color: '#f2e6c8', ring: 0x7a5a32, size: 50 * 0.9 * 1.07 },
    ]);
  });
});
