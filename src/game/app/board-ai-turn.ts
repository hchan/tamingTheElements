import { chooseBoardMove, legalMoves, seedSfc32, type Move } from '../../core';
import type { BoardFrameModel, FrameInput } from './board-frame';
import { actionFromKey, actionFromPad } from './board-keys';
import type { BoardRun } from './board-run';

/** The computer's side on the Board; the player is side 0. */
const AI_SIDE = 1;
/** Pause before the computer moves, so the player sees their own move first. */
export const AI_BEAT_MS = 600;

export function isAiTurn(run: BoardRun): boolean {
  return run.state.turn === AI_SIDE && run.state.endedBy === null;
}

/** The computer's move for this turn; undefined when it is not its turn or it cannot move. Seeded from the run seed and the turn, so a run is repeatable. */
export function aiBoardMove(run: BoardRun): Move | undefined {
  if (!isAiTurn(run) || legalMoves(run.state).length === 0) return undefined;
  const turn = (run.state.round - 1) * 2 + run.state.turn;
  // Only Easy changes the board play: the core's 'hard' is no stronger than 'normal' there, so Hard shows in the fights.
  return chooseBoardMove(run.state, seedSfc32(run.seed, `board-ai:${String(turn)}`), run.level === 'easy' ? 'easy' : 'normal');
}

/** What replaces the player's input on the computer's turn. */
type AiInput = Pick<FrameInput, 'held' | 'pressed'>;

interface AiFrame {
  /** Time of this frame in ms (the scene's update time). */
  readonly nowMs: number;
  /** A contest is waiting for its result. */
  readonly busy: boolean;
  /** The player's key codes and pad buttons newly pressed this frame; read only to retry a failed contest. */
  readonly pressed: readonly string[];
  readonly padPressed: readonly number[];
}

/** The computer's turn of one Board: the beat and the hold after a failed contest. It counts frame time and owns no timer, so a closed scene plays nothing. */
export class BoardAiTurn {
  private since: number | undefined;
  private held = false;

  reset(): void {
    this.since = undefined;
    this.held = false;
  }

  /** The computer's contest could not finish: it does not try again until the player confirms. */
  hold(): void {
    this.held = true;
  }

  /**
   * Call once per frame. Undefined on the player's turn. On the computer's turn the result replaces the player's input: nothing,
   * or on the frame it moves a confirm, with the cursor put on its move so the usual controller path plays it.
   */
  frame(model: BoardFrameModel, f: AiFrame): AiInput | undefined {
    if (!isAiTurn(model.run)) {
      this.reset();
      return undefined;
    }
    const idle: AiInput = { held: [], pressed: [] };
    if (f.busy) {
      this.since = undefined;
      return idle;
    }
    if (this.held) {
      if (f.pressed.some((c) => actionFromKey(c) === 'confirm') || f.padPressed.some((b) => actionFromPad(b) === 'confirm')) this.held = false;
      return idle;
    }
    this.since ??= f.nowMs;
    if (f.nowMs - this.since < AI_BEAT_MS) return idle;
    this.since = undefined;
    const move = aiBoardMove(model.run);
    if (move === undefined) return idle;
    model.cursor = { x: move.x, y: move.y, selected: move.pieceId, targets: [move] };
    return { held: [], pressed: ['Enter'] };
  }
}
