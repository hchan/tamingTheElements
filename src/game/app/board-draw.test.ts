import { describe, expect, it } from 'vitest';
import { BOARD_SIZE, newBoard } from '../../core';
import { moveCursor, newCursor, select } from './board-cursor';
import { BAND_COLORS, boardDrawList, heldCounts, heldText, itemStyle, tokenOutline } from './board-draw';
import { layoutBoard } from './board-layout';

describe('board draw list', () => {
  const s = newBoard(7);
  const first = s.pieces[0] ?? { x: 0, y: 0 };
  const cur = select({ ...newCursor(first.x, first.y), x: first.x, y: first.y }, s);
  const list = boardDrawList(layoutBoard(1280, 720, moveCursor(cur, 'n'), 20), s);

  it('draws 81 cells', () => {
    expect(list.filter((i) => i.kind === 'cell')).toHaveLength(BOARD_SIZE * BOARD_SIZE);
  });

  it('puts bands first and the cursor mark last', () => {
    expect(list[0]?.kind).toBe('band');
    expect(list.filter((i) => i.kind === 'cursor')).toHaveLength(1);
    expect(list[list.length - 1]?.kind).toBe('cursor');
  });

  it('labels each living piece once with its health', () => {
    const labels = list.filter((i) => i.kind === 'piece');
    expect(labels).toHaveLength(s.pieces.filter((p) => p.hp > 0).length);
    for (const p of s.pieces) expect(labels.some((l) => l.pieceId === p.id && l.text === `${p.hero.id} ${String(p.hp)}`)).toBe(true);
  });

  it('labels the void band as the Nexus and fills bands in element colours', () => {
    const bands = list.flatMap((i) => (i.kind === 'band' ? [i] : []));
    expect(bands.map((b) => b.label)).toEqual(['Earth', 'Water', 'Air', 'Fire', 'Nexus']);
    expect(bands[4]?.band).toBe('void');
    for (const b of bands) expect(b.color).toBe(BAND_COLORS[b.band]);
  });

  it('draws power points after cells and before pieces, in element colours', () => {
    const els = ['fire', 'water', 'air', 'earth', 'fire', 'water'] as const;
    const points = els.map((element, i) => ({ x: i, y: 1, element }));
    const withPts = boardDrawList(layoutBoard(1280, 720, moveCursor(cur, 'n'), 20), { ...s, points });
    const kinds = withPts.map((i) => i.kind);
    const pts = withPts.flatMap((i) => (i.kind === 'point' ? [i] : []));
    expect(pts).toHaveLength(6);
    for (const [i, p] of pts.entries()) expect(p.color).toBe(BAND_COLORS[els[i] ?? 'fire']);
    const lastCell = kinds.lastIndexOf('cell');
    const firstPiece = kinds.indexOf('piece');
    const idx = kinds.flatMap((k, i) => (k === 'point' ? [i] : []));
    expect(Math.min(...idx)).toBeGreaterThan(lastCell);
    expect(Math.max(...idx)).toBeLessThan(firstPiece);
  });

  it('gives the same list when there are no points', () => {
    const l = layoutBoard(1280, 720, moveCursor(cur, 'n'), 20);
    expect(boardDrawList(l, { ...s, points: [] })).toEqual(boardDrawList(l, s));
    expect(list.some((i) => i.kind === 'point')).toBe(false);
  });

  it('counts power points held per side and words the readout; dark without points', () => {
    const live = s.pieces.filter((p) => p.hp > 0);
    const a = live.find((p) => p.side === 0);
    const b = live.find((p) => p.side === 1);
    if (a === undefined || b === undefined) throw new Error('need both sides');
    const points = [
      { x: a.x, y: a.y, element: 'fire' as const },
      { x: b.x, y: b.y, element: 'water' as const },
      { x: 4, y: 4, element: 'air' as const },
    ];
    const empty = points.filter((q) => !live.some((p) => p.x === q.x && p.y === q.y));
    expect(heldCounts(points, s.pieces)).toEqual([1, 1]);
    expect(heldCounts(empty, s.pieces)).toEqual([0, 0]);
    expect(heldText(points, s.pieces)).toBe('Power points held: 1 - 1 of 3');
    expect(heldText([], s.pieces)).toBeUndefined();
    expect(heldText(undefined, s.pieces)).toBeUndefined();
  });
});

describe('itemStyle', () => {
  const rect = { x: 0, y: 0, w: 80, h: 80 };
  it('insets and outlines power points and pieces so they stay visible on a same-colour band', () => {
    const pt = itemStyle({ kind: 'point', rect, color: 1, element: 'fire' });
    const pc = itemStyle({ kind: 'piece', rect, color: 1, text: 'x 1', pieceId: 1, side: 0 });
    expect([pt.inset, pc.inset]).toEqual([0.28, 0.05]);
    expect([pt.outline, pc.outline]).toEqual([0xffffff, 0x0a0806]);
    expect(pc.round).toBe(true);
  });
  it('tells the sides apart by token shape, not only colour', () => {
    expect(itemStyle({ kind: 'piece', rect, color: 1, text: 'x 1', pieceId: 2, side: 1 }).round).toBe(false);
    expect(tokenOutline(0)).toBeUndefined();
    expect(tokenOutline(1)?.length).toBeGreaterThan(3);
  });
  it('fills cells and bands edge to edge', () => {
    expect(itemStyle({ kind: 'cell', rect, color: 1, cx: 0, cy: 0 })).toMatchObject({ inset: 0, outline: undefined });
  });
});
