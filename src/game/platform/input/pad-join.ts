/**
 * Two players at one computer: which gamepad a friend joined with, shared by the join screen (which opens the hero picker on
 * Start), the fight's seats (which hand the pad to Player 2) and the controls hint.
 *
 * Start on Player 1's own pad is the friend's only while a join is offered and Player 1 plays by keyboard; with no key and no
 * pad seen yet it is taken for a solo player's pause. What Player 1 plays with in a fight is what they first played it with,
 * and before that what they last used when the fight began. A keyboard player's pad is taken for theirs only after
 * `SWITCH_PRESSES` separate presses, so a friend's stray button does not cost the friend the join.
 */
import { createPinnedPad, type PadSeats, type PadSnapshot } from './pad-select';
import { lastDevice, noteDevice, padUsed, type Device } from './pad-used';

export const PAD_START = 9;
export const SWITCH_PRESSES = 3;

type PadRef = { readonly index: number; readonly id: string | undefined };

let offering = false;
/** What Player 1 had last used when the current fight began. */
let before: Device | undefined;
/** What Player 1 first played the current fight with. */
let one: Device | undefined;
/** Player 1's presses on their pad in the current fight, and whether one is down. */
let presses = 0;
let padDown = false;
/** The pad a friend is picking a hero with. */
let joiner: PadRef | undefined;
/** The pad a friend joined with, until the hero picker or a keyboard join replaces it. */
let joined: { readonly two: PadRef; readonly oneByPad: boolean } | undefined;

export const playerOneUsesPad = (): boolean => (one ?? before) === 'pad';

/** Whether Start on Player 1's own pad is theirs while a join is offered. */
export const playerOneKeepsStart = (): boolean => (one ?? before) !== 'keys';

export function notePlayerOneKey(): void {
  one ??= 'keys';
  noteDevice('keys');
}

/** Every reading of Player 1's pad: whether a button or stick is in use. */
export function notePlayerOnePad(inUse: boolean): void {
  if (inUse && !padDown) presses++;
  padDown = inUse;
  if (!inUse || one !== undefined || (before === 'keys' && presses < SWITCH_PRESSES)) return;
  one = 'pad';
  noteDevice('pad');
}

/** A join is on offer until the returned function is called. A new fight forgets what Player 1 played the last one with. */
export function openPadJoin(newFight: boolean): () => void {
  offering = true;
  if (newFight) {
    one = undefined;
    before = lastDevice();
    presses = 0;
    padDown = false;
  }
  return () => {
    offering = false;
    joiner = undefined;
  };
}

export function startPadPick(pad: PadSnapshot): void {
  joiner = pad.index === undefined ? undefined : { index: pad.index, id: pad.id };
}

export function cancelPadPick(): void {
  joiner = undefined;
}

/** The friend has a hero. Without a pad pick this was a keyboard join, and the pads keep their usual seats. */
export function confirmPadJoin(): void {
  joined = joiner ? { two: joiner, oneByPad: playerOneUsesPad() } : undefined;
  joiner = undefined;
}

export function forgetJoinedPad(): void {
  joined = undefined;
}

/** The seats a two-player fight starts with: Player 2's when they joined by pad, else none (first pad, second pad). */
export const playerTwoSeats = (): PadSeats => new Map(joined ? [[1, joined.two]] : []);

/** Whether a player of a two-player fight arrived holding a gamepad. */
export const cameByPad = (side: number): boolean => (joined ? side === 1 || joined.oneByPad : padUsed());

/** Whether that player's words name pad buttons as the fight starts: they came by pad and a pad is seated for them. */
export function startsOnPad(side: number): boolean {
  if (!cameByPad(side) || typeof navigator.getGamepads !== 'function') return false;
  return createPinnedPad(side, playerTwoSeats())(navigator.getGamepads()) !== null;
}

/** Player 1's reading of their seated pad: nothing from a pad a friend is picking with, and no Start from one a friend may join with. */
export function playerOnePad(pad: PadSnapshot | null): PadSnapshot | null {
  if (!pad || (joiner && pad.index === joiner.index)) return null;
  if (!offering || playerOneKeepsStart() || pad.buttons[PAD_START]?.pressed !== true) return pad;
  // Built field by field: a real Gamepad keeps these on its prototype, where a spread would drop them.
  return {
    ...(pad.connected === undefined ? {} : { connected: pad.connected }),
    ...(pad.index === undefined ? {} : { index: pad.index }),
    ...(pad.id === undefined ? {} : { id: pad.id }),
    axes: pad.axes,
    buttons: Array.from(pad.buttons, (b, i) => (i === PAD_START ? { pressed: false, value: 0 } : b)),
  };
}
