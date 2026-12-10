import { BOARD_SIZE, type BoardBand, type BoardElement, type BoardState } from '../../core';
import type { BoardLayout, Rect } from './board-layout';

/** Board draw list (docs/design/archon-board.md slice D, pure part): ordered items a scene loops over. No Phaser. */
export const BAND_COLORS: Readonly<Record<BoardBand, number>> = {
  fire: 0xd8501f, water: 0x2f7fc4, air: 0xb9d7e6, earth: 0x7a5a32, void: 0x8a5cc8,
};
export const SIDE_COLORS: readonly [number, number] = [0xf2e6c8, 0x24202c];

export type DrawItem =
  | { readonly kind: 'band'; readonly rect: Rect; readonly color: number; readonly label: string; readonly band: BoardBand }
  | { readonly kind: 'cell'; readonly rect: Rect; readonly color: number; readonly cx: number; readonly cy: number }
  | { readonly kind: 'point'; readonly rect: Rect; readonly color: number; readonly element: BoardElement }
  | { readonly kind: 'piece'; readonly rect: Rect; readonly color: number; readonly text: string; readonly pieceId: number; readonly side: 0 | 1 }
  | { readonly kind: 'target'; readonly rect: Rect; readonly color: number }
  | { readonly kind: 'cursor'; readonly rect: Rect; readonly color: number };

/** A power point mark (local type, not core's): drawn on its cell in its element colour. */
export interface DrawPoint { readonly x: number; readonly y: number; readonly element: BoardElement }
export type DrawState = Pick<BoardState, 'pieces'> & { readonly points?: readonly DrawPoint[] };

/** Bands outer to centre, then cells, power point marks, piece labels, target marks, and the cursor mark last so it is never covered. */
export function boardDrawList(layout: BoardLayout, state: DrawState): DrawItem[] {
  const items: DrawItem[] = [];
  for (const b of layout.bands) items.push({ kind: 'band', rect: b.rect, color: BAND_COLORS[b.band], label: b.label, band: b.band });
  for (const c of layout.cells) items.push({ kind: 'cell', rect: c.rect, color: BAND_COLORS[c.band], cx: c.cx, cy: c.cy });
  for (const q of state.points ?? []) {
    const c = layout.cells[q.y * BOARD_SIZE + q.x];
    if (c !== undefined) items.push({ kind: 'point', rect: c.rect, color: BAND_COLORS[q.element], element: q.element });
  }
  for (const p of state.pieces) {
    const c = layout.cells[p.y * BOARD_SIZE + p.x];
    if (c === undefined || p.hp <= 0) continue;
    items.push({ kind: 'piece', rect: c.rect, color: SIDE_COLORS[p.side], text: `${p.hero.id} ${String(p.hp)}`, pieceId: p.id, side: p.side });
  }
  for (const c of layout.cells) if (c.target) items.push({ kind: 'target', rect: c.rect, color: BAND_COLORS[c.band] });
  for (const c of layout.cells) if (c.cursor) items.push({ kind: 'cursor', rect: c.rect, color: BAND_COLORS[c.band] });
  return items;
}
