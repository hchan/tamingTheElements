import { describe, expect, it } from 'vitest';
import { BOARD_SIZE, newBoard } from '../../core';
import { moveCursor, newCursor, select } from './board-cursor';
import { BAND_COLORS, boardDrawList } from './board-draw';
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
});
