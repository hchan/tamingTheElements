import { actionFromKey, actionFromPad, CONCEDE_ASK_MS, DirRepeat, type BoardAction } from './board-keys';
import { boardInput, type BoardAction as ControllerAction } from './board-controller';
import { dirFromKeys, dirFromPad, type BoardCursor, type BoardDir } from './board-cursor';
import { boardDrawList, heldText, type DrawItem, type DrawPoint } from './board-draw';
import { screenBoard } from './board-layout';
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
  /** When the open give-up question was asked (frame time); undefined with none open. */
  concedeAskedAt?: number | undefined;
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

interface FrameResult {
  readonly items: DrawItem[];
  /** Power points held per side, e.g. "Power points held: 1 - 0 of 6"; undefined when no points were passed. */
  readonly held?: string;
  /** Announcer lines of this frame joined with a space; undefined when none. */
  readonly line?: string;
  /** The same lines one by one, when the frame has more than one, so the announcer can treat each by its kind. */
  readonly parts?: readonly string[];
  /** Set when a contest was confirmed; the caller runs the fight. */
  readonly fight?: FightRequest;
  readonly pending?: Move;
  /** The line is a question waiting on the player: speak it at once. */
  readonly urgent?: boolean;
}

export function newBoardFrameModel(run: BoardRun, cursor: BoardCursor): BoardFrameModel {
  return { run, cursor, repeat: new DirRepeat(), showReach: false };
}

/** The direction held now. Keys win: the pad direction counts only when no key direction is held. */
function heldDir(input: Pick<FrameInput, 'held' | 'pad'>): BoardDir | undefined {
  const ax = input.pad?.axes;
  return dirFromKeys(input.held) ?? (ax === undefined ? undefined : dirFromPad(ax[0], ax[1]));
}

/** Takes the direction held now as already stepped, so it moves only after the repeat time (the press that closed a card). */
export function swallowHeldDir(model: BoardFrameModel, input: Pick<FrameInput, 'held' | 'pad' | 'nowMs'>): void {
  model.repeat.update(heldDir(input), input.nowMs);
}

function toggleReach(model: BoardFrameModel, points: FrameInput['points']): string | undefined {
  model.showReach = !model.showReach;
  const piece = model.showReach ? pieceAt(model.run.state, model.cursor.x, model.cursor.y) : undefined;
  if (piece === undefined) return undefined;
  const reach = reachSquares(model.run.state, piece.x, piece.y, points);
  return boardLine({ kind: 'reach', hero: piece.hero.id, squares: reach.length, contests: reach.filter((q) => q.contest).length });
}

/** The frame's new key and pad presses. Giving up takes two: the first only asks, and any other action drops the question. */
function pressActions(model: BoardFrameModel, input: FrameInput): { actions: ControllerAction[]; reachLine?: string; askLine?: string } {
  const presses: { a: BoardAction | undefined; by: 'Backspace' | 'Select' }[] = [
    ...input.pressed.map((code) => ({ a: actionFromKey(code), by: 'Backspace' as const })),
    ...(input.pad?.pressed ?? []).map((button) => ({ a: actionFromPad(button), by: 'Select' as const })),
  ];
  const actions: ControllerAction[] = [];
  let reachLine: string | undefined;
  let askLine: string | undefined;
  for (const { a, by } of presses) {
    if (a === undefined) continue;
    if (a === 'concede' && model.concedeAskedAt === undefined) {
      if (model.run.state.endedBy !== null) continue;
      model.concedeAskedAt = input.nowMs;
      askLine = boardLine({ kind: 'concede-ask', by });
      continue;
    }
    model.concedeAskedAt = undefined;
    if (a === 'reach') reachLine = toggleReach(model, input.points);
    else actions.push({ kind: a });
  }
  return { actions, ...(reachLine !== undefined && { reachLine }), ...(askLine !== undefined && { askLine }) };
}

/** One frame: held directions (auto-repeated) and pressed keys go through the controller, then the draw list is rebuilt. */
export function frameStep(model: BoardFrameModel, input: FrameInput): FrameResult {
  const askedBefore = model.concedeAskedAt;
  // One DirRepeat sees one direction per frame.
  const dir = model.repeat.update(heldDir(input), input.nowMs);
  if (askedBefore !== undefined && (dir !== undefined || input.nowMs - askedBefore >= CONCEDE_ASK_MS)) model.concedeAskedAt = undefined;
  const { actions, reachLine, askLine } = pressActions(model, input);
  if (dir !== undefined) actions.unshift({ kind: 'dir', dir });
  const lines: string[] = reachLine === undefined ? [] : [reachLine];
  let fight: FightRequest | undefined;
  let pending: Move | undefined;
  for (const action of actions) {
    const r = boardInput({ run: model.run, cursor: model.cursor, points: input.points }, action);
    model.cursor = r.cursor;
    if (r.boardLine !== undefined) lines.push(r.boardLine);
    if (r.fight !== undefined) { fight = r.fight; pending = r.pending; }
  }
  const asking = askLine !== undefined && model.concedeAskedAt !== undefined;
  if (asking) lines.push(askLine);
  // A dropped question must not stay in the caption; Escape may have let a hero go in the same press.
  else if (askedBefore !== undefined && model.concedeAskedAt === undefined && (lines.length === 0 || actions.some((a) => a.kind === 'cancel'))) lines.unshift(boardLine({ kind: 'concede-drop' }));
  const items = boardDrawList(screenBoard(input.width, input.height, model.cursor), { pieces: model.run.state.pieces, points: input.points, reach: model.showReach ? reachSquares(model.run.state, model.cursor.x, model.cursor.y, input.points) : undefined });
  const line = lines.length > 0 ? lines.join(' ') : undefined;
  const held = heldText(input.points, model.run.state.pieces);
  return { items, ...(held !== undefined && { held }), ...(line !== undefined && { line }), ...(lines.length > 1 && { parts: lines }), ...(fight !== undefined && { fight, pending }), ...(asking && { urgent: true }) };
}
