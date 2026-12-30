import { getPadDeadzone } from '../platform/input/pad-bindings';
import { BOARD_SIZE, NEXUS, legalMoves, pieceAt, type BoardState, type Move } from '../../core';

/** Board cursor and focus (docs/design/archon-board.md slice D, pure part). Immutable: every call returns a new value. */
export type BoardDir = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

/** y grows downward (row 0 is the top of the board). */
export const DIR_DELTAS: Readonly<Record<BoardDir, readonly [number, number]>> = {
  n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0], nw: [-1, -1],
};

export interface BoardCursor {
  readonly x: number;
  readonly y: number;
  /** Id of the selected piece, or -1 for none. */
  readonly selected: number;
  /** Legal moves of the selected piece (empty when nothing is selected). */
  readonly targets: readonly Move[];
}

const clamp = (n: number): number => Math.max(0, Math.min(BOARD_SIZE - 1, n));

export function newCursor(x = NEXUS, y = NEXUS): BoardCursor {
  return { x: clamp(x), y: clamp(y), selected: -1, targets: [] };
}

/** One 8-way step, clamped to the board; the selection stays. */
export function moveCursor(c: BoardCursor, dir: BoardDir): BoardCursor {
  const [dx, dy] = DIR_DELTAS[dir];
  return { ...c, x: clamp(c.x + dx), y: clamp(c.y + dy) };
}

/** Selects the piece under the cursor when it belongs to the side to move; otherwise the cursor is returned unchanged. */
export function select(c: BoardCursor, s: BoardState): BoardCursor {
  const p = pieceAt(s, c.x, c.y);
  if (p === undefined || p.side !== s.turn || s.endedBy !== null) return c;
  return { ...c, selected: p.id, targets: legalMoves(s).filter((m) => m.pieceId === p.id) };
}

/** The move for the square under the cursor, only when it is one of the selected piece's targets. */
export function confirm(c: BoardCursor, s: BoardState): Move | undefined {
  if (c.selected === -1) return undefined;
  const m = c.targets.find((t) => t.x === c.x && t.y === c.y);
  if (m === undefined) return undefined;
  return legalMoves(s).some((l) => l.pieceId === m.pieceId && l.x === m.x && l.y === m.y && l.targetId === m.targetId) ? m : undefined;
}

export function cancel(c: BoardCursor): BoardCursor {
  return { ...c, selected: -1, targets: [] };
}

/** Keyboard and pad share one mapping from a held direction (per axis, y down) to a dir; undefined when centred. */
export function dirFromAxes(dx: number, dy: number): BoardDir | undefined {
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  for (const d of Object.keys(DIR_DELTAS) as BoardDir[]) if (DIR_DELTAS[d][0] === sx && DIR_DELTAS[d][1] === sy) return d;
  return undefined;
}

const KEY_AXES: Readonly<Record<string, readonly [number, number]>> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
};

/** Held key codes (arrows or WASD) to a dir; diagonals come from two held keys. */
export function dirFromKeys(held: Iterable<string>): BoardDir | undefined {
  let dx = 0;
  let dy = 0;
  for (const k of held) {
    const a = KEY_AXES[k];
    if (a !== undefined) { dx += a[0]; dy += a[1]; }
  }
  return dirFromAxes(dx, dy);
}

/** Pad stick or d-pad axes (-1..1) to a dir with a dead zone, never short of the deadzone set in Settings. */
export function dirFromPad(ax: number, ay: number, dead = Math.max(0.5, getPadDeadzone())): BoardDir | undefined {
  return dirFromAxes(Math.abs(ax) >= dead ? ax : 0, Math.abs(ay) >= dead ? ay : 0);
}
