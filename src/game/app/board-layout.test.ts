import { describe, expect, it } from 'vitest';
import { BOARD_SIZE, bandOf, newBoard } from '../../core';
import { moveCursor, newCursor, select } from './board-cursor';
import { bandLabel, cellRect, layoutBoard, screenBoard } from './board-layout';

describe('board layout', () => {
  const l = layoutBoard(1280, 720, undefined, 20);

  it('has one cell per square', () => {
    expect(l.cells).toHaveLength(BOARD_SIZE * BOARD_SIZE);
    for (const c of l.cells) expect(c.band).toBe(bandOf(c.cx, c.cy));
  });

  it('gives every cell its own rectangle inside the board', () => {
    const keys = new Set(l.cells.map((c) => String(c.rect.x * 100000 + c.rect.y)));
    expect(keys.size).toBe(l.cells.length);
    for (const c of l.cells) {
      expect(c.rect.x).toBeGreaterThanOrEqual(l.board.x);
      expect(c.rect.y).toBeGreaterThanOrEqual(l.board.y);
      expect(c.rect.x + c.rect.w).toBeLessThanOrEqual(l.board.x + l.board.w);
      expect(c.rect.y + c.rect.h).toBeLessThanOrEqual(l.board.y + l.board.h);
    }
    expect(Math.abs(l.board.x + l.board.w / 2 - 640)).toBeLessThanOrEqual(1);
  });

  it('labels every band in words, nested outer to centre', () => {
    expect(l.bands.map((b) => b.label)).toEqual(['Earth', 'Water', 'Air', 'Fire', 'Nexus']);
    for (const b of l.bands) expect(b.label).toMatch(/^[A-Z][a-z]+$/);
    expect(l.bands[4]?.rect.w).toBe(l.cell);
    expect(bandLabel('void')).toBe('Nexus');
    for (const c of l.cells) expect(l.bands.some((b) => b.band === c.band)).toBe(true);
  });

  it('marks exactly the cursor cell, and none without a cursor', () => {
    expect(l.cells.filter((c) => c.cursor)).toHaveLength(0);
    const cur = moveCursor(moveCursor(newCursor(), 'ne'), 'n');
    const m = layoutBoard(800, 600, cur);
    const marked = m.cells.filter((c) => c.cursor);
    expect(marked).toHaveLength(1);
    expect(marked[0]).toMatchObject({ cx: cur.x, cy: cur.y });
    expect(marked[0]?.rect).toEqual(cellRect(m, cur.x, cur.y));
  });

  it('marks move targets of the selected piece', () => {
    const s = newBoard(1);
    let found = false;
    for (let y = 0; y < BOARD_SIZE && !found; y++) {
      for (let x = 0; x < BOARD_SIZE && !found; x++) {
        const c = select(newCursor(x, y), s);
        if (c.selected === -1) continue;
        found = true;
        const m = layoutBoard(800, 600, c);
        expect(m.cells.filter((k) => k.target)).toHaveLength(new Set(c.targets.map((t) => String(t.x * 100 + t.y))).size);
      }
    }
    expect(found).toBe(true);
  });

  it('keeps about 18 px of the 720-high screen clear above and below the board, at any resolution', () => {
    expect(screenBoard(1280, 720)).toMatchObject({ cell: 76, board: { y: 18, h: 684 } });
    expect(screenBoard(1920, 1080)).toMatchObject({ cell: 114, board: { y: 27, h: 1026 } });
    const cur = newCursor(2, 3);
    expect(screenBoard(1280, 720, cur).cells.filter((c) => c.cursor)).toHaveLength(1);
  });

  it('is deterministic and rejects off-board lookups', () => {
    expect(layoutBoard(640, 480)).toEqual(layoutBoard(640, 480));
    expect(cellRect(l, -1, 0)).toBeUndefined();
    expect(cellRect(l, BOARD_SIZE, 0)).toBeUndefined();
  });
});
