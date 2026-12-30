import { bandOf, type BoardElement, legalMoves, passTurn, pieceAt, type Move } from '../../core';
import { cancel, confirm, moveCursor, select, type BoardCursor, type BoardDir } from './board-cursor';
import { boardLine } from './board-lines';
import { fightFor, playMove, type BoardRun, type FightRequest } from './board-run';

/** Board input reducer (archon-board-layer slice D wiring): pure apart from `run`, which `playMove` and `passTurn` advance in place. */
export type BoardAction =
  | { readonly kind: 'dir'; readonly dir: BoardDir }
  | { readonly kind: 'confirm' }
  | { readonly kind: 'cancel' }
  | { readonly kind: 'pass' }
  | { readonly kind: 'concede' };

/** A power point square (local type, not core's). */
interface BoardPoint { readonly x: number; readonly y: number; readonly element: BoardElement }

interface BoardInput {
  readonly run: BoardRun;
  readonly cursor: BoardCursor;
  /** Power point squares; when given, a step onto one announces it. */
  readonly points?: readonly BoardPoint[];
}

interface BoardInputResult {
  readonly cursor: BoardCursor;
  /** Announcer line for what just happened; undefined when nothing changed. */
  readonly boardLine: string | undefined;
  /** Set when a contest was confirmed: the caller runs the fight, then calls `playMove(run, pending, attackerWins)`. Nothing is played yet. */
  readonly fight: FightRequest | undefined;
  /** The contest move waiting for the fight result (set together with `fight`). */
  readonly pending: Move | undefined;
}

const NONE = { fight: undefined, pending: undefined } as const;

function cursorLine(run: BoardRun, c: BoardCursor): string {
  const p = pieceAt(run.state, c.x, c.y);
  const band = bandOf(c.x, c.y);
  return boardLine(p === undefined ? { kind: 'cursor', band } : { kind: 'cursor', band, hero: p.hero.id, health: p.hp, ...(p.side === 1 && { theirs: true }) });
}

function endLine(run: BoardRun): string | undefined {
  const s = run.state;
  if (s.endedBy === null) return undefined;
  if (s.winner === -1) return s.endedBy === 'cap' ? boardLine({ kind: 'tie' }) : undefined;
  return boardLine({ kind: 'win', endedBy: s.endedBy, winner: s.winner });
}

/** How long `side` has held the Nexus, while the game is on; a fight advances the count as a step does. The computer is always named. */
export function holdLine(run: BoardRun, side: 0 | 1, named = side === 1): string | undefined {
  const turns = run.state.endedBy !== null ? 0 : run.state.hold[side];
  return turns > 0 ? boardLine({ kind: 'nexus-hold', turns, ...(named && { by: side }) }) : undefined;
}

/** `hero` arriving on a power point, when `at` is one. */
export function pointLine(points: readonly BoardPoint[] | undefined, at: { readonly x: number; readonly y: number }, hero: string): string | undefined {
  const pt = points?.find((q) => q.x === at.x && q.y === at.y);
  return pt === undefined ? undefined : boardLine({ kind: 'power-point', element: pt.element, hero });
}

/** Why a confirm did nothing: the picked hero cannot go there, or there is no hero of the player's to pick. */
function noMoveLine(run: BoardRun, c: BoardCursor): string | undefined {
  if (run.state.endedBy !== null) return undefined;
  const picked = run.state.pieces.find((p) => p.id === c.selected);
  if (picked !== undefined) return boardLine({ kind: 'no-move', hero: picked.hero.id });
  return boardLine({ kind: 'no-move', theirs: pieceAt(run.state, c.x, c.y) !== undefined });
}

export function boardInput(input: BoardInput, action: BoardAction): BoardInputResult {
  const { run, cursor, points } = input;
  switch (action.kind) {
    case 'dir': {
      const next = moveCursor(cursor, action.dir);
      return { cursor: next, boardLine: cursorLine(run, next), ...NONE };
    }
    case 'cancel': {
      const dropped = run.state.pieces.find((p) => p.id === cursor.selected);
      return { cursor: cancel(cursor), boardLine: dropped === undefined ? undefined : boardLine({ kind: 'unselected', hero: dropped.hero.id }), ...NONE };
    }
    case 'pass': {
      if (run.state.endedBy !== null || legalMoves(run.state).length > 0) return { cursor, boardLine: undefined, ...NONE };
      passTurn(run.state);
      return { cursor: cancel(cursor), boardLine: boardLine({ kind: 'pass' }), ...NONE };
    }
    case 'concede': {
      const s = run.state;
      if (s.endedBy !== null) return { cursor, boardLine: undefined, ...NONE };
      const side = s.turn;
      // Own core end reason: the other side wins and the record says concede.
      s.winner = side === 0 ? 1 : 0;
      s.endedBy = 'concede';
      return { cursor: cancel(cursor), boardLine: boardLine({ kind: 'concede', side }), ...NONE };
    }
    case 'confirm': {
      const m = confirm(cursor, run.state);
      if (m !== undefined) {
        const mover = run.state.pieces.find((p) => p.id === m.pieceId);
        const fight = fightFor(run, m);
        if (fight !== undefined) {
          const line = boardLine({ kind: 'contest', attacker: fight.attackerHero, defender: fight.defenderHero, band: fight.stage });
          return { cursor, boardLine: line, fight, pending: m };
        }
        playMove(run, m);
        const step = boardLine({ kind: 'step', hero: mover?.hero.id ?? '', band: bandOf(m.x, m.y) });
        const end = endLine(run);
        const hold = mover === undefined ? undefined : holdLine(run, mover.side);
        const point = mover === undefined ? undefined : pointLine(points, m, mover.hero.id);
        const text = [step, point, hold, end].filter((l) => l !== undefined).join(' ');
        return { cursor: cancel(cursor), boardLine: text, ...NONE };
      }
      const sel = select(cursor, run.state);
      if (sel === cursor) return { cursor, boardLine: noMoveLine(run, cursor), ...NONE };
      const p = run.state.pieces.find((q) => q.id === sel.selected);
      return { cursor: sel, boardLine: boardLine({ kind: 'selected', hero: p?.hero.id ?? '', targets: sel.targets.length }), ...NONE };
    }
  }
}
