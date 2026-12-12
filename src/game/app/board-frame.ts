import { actionFromKey, actionFromPad, DirRepeat, type BoardAction } from './board-keys';
import { boardInput, type BoardAction as ControllerAction } from './board-controller';
import { dirFromKeys, dirFromPad, type BoardCursor } from './board-cursor';
import { boardDrawList, heldText, type DrawItem, type DrawPoint } from './board-draw';
import { layoutBoard } from './board-layout';
import type { BoardRun, FightRequest } from './board-run';
import { boardLine } from './board-lines';
import { reachSquares } from './board-reach';
import { pieceAt, type Move } from '../../core';

/** Board scene model (archon-board-layer slice D, last pure step before the Phaser scene): input to draw list. No Phaser, no DOM. */
export interface BoardFrameModel {
  readonly run: BoardRun;
  /** Replaced each frame by the controller's result. */
  cursor: BoardCursor;
  readonly repeat: DirRepeat;
  /** Reach preview of the piece under the cursor (R key toggles). */
  showReach: boolean;
}

export interface FrameInput {
  /** Key codes held now (KeyboardEvent.code). */
  readonly held: Iterable<string>;
  /** Key codes newly pressed this frame. */
  readonly pressed: readonly string[];
  /** Monotonic time in ms. */
  readonly nowMs: number;
  readonly width: number;
  readonly height: number;
  readonly points?: readonly DrawPoint[];
  /** Gamepad: standard-mapping buttons newly pressed this frame and stick or d-pad axes (-1..1). */
  readonly pad?: { readonly pressed: readonly number[]; readonly axes?: readonly [number, number] };
}

export interface FrameResult {
  readonly items: DrawItem[];
  /** Power points held per side, e.g. "Power points held: 1 - 0 of 6"; undefined when no points were passed. */
  readonly held?: string;
  /** Announcer lines of this frame joined with a space; undefined when none. */
  readonly line?: string;
  /** Set when a contest was confirmed; the caller runs the fight. */
  readonly fight?: FightRequest;
  readonly pending?: Move;
}

export function newBoardFrameModel(run: BoardRun, cursor: BoardCursor): BoardFrameModel {
  return { run, cursor, repeat: new DirRepeat(), showReach: false };
}

/** One frame: held directions (auto-repeated) and pressed keys go through the controller, then the draw list is rebuilt. */
export function frameStep(model: BoardFrameModel, input: FrameInput): FrameResult {
  const actions: ControllerAction[] = [];
  let reachLine: string | undefined;
  // Keys win: the pad direction counts only when no key direction is held; one DirRepeat sees one direction per frame.
  const ax = input.pad?.axes;
  const dir = model.repeat.update(dirFromKeys(input.held) ?? (ax === undefined ? undefined : dirFromPad(ax[0], ax[1])), input.nowMs);
  if (dir !== undefined) actions.push({ kind: 'dir', dir });
  const pressedActions: (BoardAction | undefined)[] = [...input.pressed.map(actionFromKey), ...(input.pad?.pressed ?? []).map(actionFromPad)];
  for (const a of pressedActions) {
    if (a === 'confirm') actions.push({ kind: 'confirm' });
    else if (a === 'cancel') actions.push({ kind: 'cancel' });
    else if (a === 'concede') actions.push({ kind: 'concede' });
    else if (a === 'reach') {
      model.showReach = !model.showReach;
      const piece = model.showReach ? pieceAt(model.run.state, model.cursor.x, model.cursor.y) : undefined;
      if (piece !== undefined) {
        const reach = reachSquares(model.run.state, piece.x, piece.y);
        reachLine = boardLine({ kind: 'reach', hero: piece.hero.id, squares: reach.length, contests: reach.filter((q) => q.contest).length });
      }
    }
  }
  const lines: string[] = reachLine === undefined ? [] : [reachLine];
  let fight: FightRequest | undefined;
  let pending: Move | undefined;
  for (const action of actions) {
    const r = boardInput({ run: model.run, cursor: model.cursor, points: input.points }, action);
    model.cursor = r.cursor;
    if (r.boardLine !== undefined) lines.push(r.boardLine);
    if (r.fight !== undefined) { fight = r.fight; pending = r.pending; }
  }
  const items = boardDrawList(layoutBoard(input.width, input.height, model.cursor), { pieces: model.run.state.pieces, points: input.points, reach: model.showReach ? reachSquares(model.run.state, model.cursor.x, model.cursor.y) : undefined });
  const line = lines.length > 0 ? lines.join(' ') : undefined;
  const held = heldText(input.points, model.run.state.pieces);
  return { items, ...(held !== undefined && { held }), ...(line !== undefined && { line }), ...(fight !== undefined && { fight, pending }) };
}
