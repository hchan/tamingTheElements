import { BOARD_SIZE, bandOf, type BoardBand } from '../../core';
import type { BoardCursor } from './board-cursor';

/** Board screen layout (docs/design/archon-board.md slice D, pure part): bands and cells to rectangles, no Phaser. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

interface CellLayout {
  readonly cx: number;
  readonly cy: number;
  readonly band: BoardBand;
  readonly rect: Rect;
  /** True for the one cell under the cursor. */
  readonly cursor: boolean;
  /** True for squares the selected piece can move to. */
  readonly target: boolean;
}

interface BandLayout {
  readonly band: BoardBand;
  /** Word label so a band never relies on colour alone. */
  readonly label: string;
  /** Outer rectangle of the ring (the single centre square for the Nexus). */
  readonly rect: Rect;
}

export interface BoardLayout {
  readonly cell: number;
  readonly board: Rect;
  /** Outer ring first, centre last. */
  readonly bands: readonly BandLayout[];
  /** Row-major, y down. */
  readonly cells: readonly CellLayout[];
}

const BAND_ORDER: readonly BoardBand[] = ['earth', 'water', 'air', 'fire', 'void'];
const LABELS: Readonly<Record<BoardBand, string>> = { earth: 'Earth', water: 'Water', air: 'Air', fire: 'Fire', void: 'Nexus' };

export function bandLabel(band: BoardBand): string {
  return LABELS[band];
}

/** Lays a square board of whole-pixel cells centred in width x height, leaving `margin` px around it. */
export function layoutBoard(width: number, height: number, cursor?: BoardCursor, margin = 0): BoardLayout {
  const cell = Math.max(1, Math.floor((Math.min(width, height) - 2 * margin) / BOARD_SIZE));
  const side = cell * BOARD_SIZE;
  const ox = Math.floor((width - side) / 2);
  const oy = Math.floor((height - side) / 2);
  const cells: CellLayout[] = [];
  for (let cy = 0; cy < BOARD_SIZE; cy++) {
    for (let cx = 0; cx < BOARD_SIZE; cx++) {
      cells.push({
        cx, cy, band: bandOf(cx, cy),
        rect: { x: ox + cx * cell, y: oy + cy * cell, w: cell, h: cell },
        cursor: cursor !== undefined && cursor.x === cx && cursor.y === cy,
        target: cursor !== undefined && cursor.targets.some((t) => t.x === cx && t.y === cy),
      });
    }
  }
  const bands = BAND_ORDER.map((band, ring): BandLayout => {
    const span = (BOARD_SIZE - 2 * ring) * cell;
    return { band, label: LABELS[band], rect: { x: ox + ring * cell, y: oy + ring * cell, w: span, h: span } };
  });
  return { cell, board: { x: ox, y: oy, w: side, h: side }, bands, cells };
}

/** The board as the screen shows it: about 18 px clear above and below at 720 high, scaled with the view. */
export function screenBoard(width: number, height: number, cursor?: BoardCursor): BoardLayout {
  return layoutBoard(width, height, cursor, Math.round(18 * Math.min(width / 1280, height / 720)));
}

/** The cell rectangle for a board square, or undefined off the board. */
export function cellRect(layout: BoardLayout, x: number, y: number): Rect | undefined {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= BOARD_SIZE || y >= BOARD_SIZE) return undefined;
  return layout.cells[y * BOARD_SIZE + x]?.rect;
}
