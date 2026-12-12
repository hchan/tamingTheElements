import { BOARD_SIZE, type BoardBand, type BoardElement, type BoardState } from '../../core';
import type { BoardLayout, Rect } from './board-layout';

/** Board draw list (docs/design/archon-board.md slice D, pure part): ordered items a scene loops over. No Phaser. */
export const BAND_COLORS: Readonly<Record<BoardBand, number>> = {
  fire: 0xd8501f, water: 0x2f7fc4, air: 0xb9d7e6, earth: 0x7a5a32, void: 0x8a5cc8,
};
export const REACH_COLOR = 0x6fd36f;
export const REACH_CONTEST_COLOR = 0xe04040;
export const SIDE_COLORS: readonly [number, number] = [0xf2e6c8, 0x24202c];

export type DrawItem =
  | { readonly kind: 'band'; readonly rect: Rect; readonly color: number; readonly label: string; readonly band: BoardBand }
  | { readonly kind: 'cell'; readonly rect: Rect; readonly color: number; readonly cx: number; readonly cy: number }
  | { readonly kind: 'point'; readonly rect: Rect; readonly color: number; readonly element: BoardElement }
  | { readonly kind: 'piece'; readonly rect: Rect; readonly color: number; readonly text: string; readonly pieceId: number; readonly side: 0 | 1 }
  | { readonly kind: 'target'; readonly rect: Rect; readonly color: number }
  | { readonly kind: 'reach'; readonly rect: Rect; readonly color: number; readonly contest: boolean }
  | { readonly kind: 'cursor'; readonly rect: Rect; readonly color: number };

/** A power point mark (local type, not core's): drawn on its cell in its element colour. */
export interface DrawPoint { readonly x: number; readonly y: number; readonly element: BoardElement }
export type DrawState = Pick<BoardState, 'pieces'> & { readonly points?: readonly DrawPoint[]; readonly reach?: readonly { readonly x: number; readonly y: number; readonly contest: boolean }[] };

/** Bands outer to centre, then cells, power point marks, piece labels, target marks, and the cursor mark last so it is never covered. */
export function boardDrawList(layout: BoardLayout, state: DrawState): DrawItem[] {
  const items: DrawItem[] = [];
  for (const b of layout.bands) items.push({ kind: 'band', rect: b.rect, color: BAND_COLORS[b.band], label: b.label, band: b.band });
  for (const c of layout.cells) items.push({ kind: 'cell', rect: c.rect, color: BAND_COLORS[c.band], cx: c.cx, cy: c.cy });
  for (const r of state.reach ?? []) {
    const c = layout.cells[r.y * BOARD_SIZE + r.x];
    if (c !== undefined) items.push({ kind: 'reach', rect: c.rect, color: r.contest ? REACH_CONTEST_COLOR : REACH_COLOR, contest: r.contest });
  }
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

/** Power points held per side (a living piece of that side on the square); the same rule as core's heldPoints, on the local point type. */
export function heldCounts(points: readonly DrawPoint[], pieces: BoardState['pieces']): readonly [number, number] {
  const n: [number, number] = [0, 0];
  for (const q of points) {
    const p = pieces.find((pc) => pc.hp > 0 && pc.x === q.x && pc.y === q.y);
    if (p !== undefined) n[p.side] += 1;
  }
  return n;
}

/** Readout text for the board corner; undefined when there are no power points (the readout stays dark). */
export function heldText(points: readonly DrawPoint[] | undefined, pieces: BoardState['pieces']): string | undefined {
  if (points === undefined || points.length === 0) return undefined;
  const [a, b] = heldCounts(points, pieces);
  return `Power points held: ${String(a)} - ${String(b)} of ${String(points.length)}`;
}

/** How the scene paints one item (view only): marks sit inset in their cell with an outline so a point or piece never melts into the band colour it shares. */
export interface ItemStyle { readonly inset: number; readonly round: boolean; readonly outline: number | undefined; readonly alpha: number }
export function itemStyle(it: DrawItem): ItemStyle {
  if (it.kind === 'point') return { inset: 0.28, round: false, outline: 0xffffff, alpha: 1 };
  if (it.kind === 'piece') return { inset: 0.16, round: true, outline: it.side === 0 ? 0x24202c : 0xf2e6c8, alpha: 1 };
  return { inset: 0, round: false, outline: undefined, alpha: it.kind === 'reach' ? 0.5 : 1 };
}
