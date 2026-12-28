/**
 * Two players at one computer: which gamepad a friend joined with, shared by the join screen (which opens the hero picker on
 * Start), the fight's seats (which hand the pad to Player 2) and the controls hint.
 *
 * Start on a pad is the friend's while a join is offered, unless Player 1 is using that pad. Player 1 is a gamepad player when
 * the first thing they played a fight with was the pad, and not when it was a key; before either, when a pad had been used by
 * the time the fight began (a press read later may be the friend's own).
 */
import { createPinnedPad, type PadSeats, type PadSnapshot } from './pad-select';
import { padUsed } from './pad-used';

export const PAD_START = 9;

type PadRef = { readonly index: number; readonly id: string | undefined };
type Device = 'pad' | 'keys';

let offering = false;
/** A pad had been used when the current fight began. */
let menus = false;
/** What Player 1 first played the current fight with. */
let one: Device | undefined;
/** The pad a friend is picking a hero with. */
let joiner: PadRef | undefined;
/** The pad a friend joined with, until the hero picker or a keyboard join replaces it. */
let joined: { readonly two: PadRef; readonly oneByPad: boolean } | undefined;

export const playerOneUsesPad = (): boolean => (one === undefined ? menus : one === 'pad');

export function notePlayerOneDevice(device: Device): void {
  one ??= device;
}

/** A join is on offer until the returned function is called. A new fight forgets what Player 1 played the last one with. */
export function openPadJoin(newFight: boolean): () => void {
  offering = true;
  if (newFight) {
    one = undefined;
    menus = padUsed();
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
  if (!offering || playerOneUsesPad() || pad.buttons[PAD_START]?.pressed !== true) return pad;
  // Built field by field: a real Gamepad keeps these on its prototype, where a spread would drop them.
  return {
    ...(pad.connected === undefined ? {} : { connected: pad.connected }),
    ...(pad.index === undefined ? {} : { index: pad.index }),
    ...(pad.id === undefined ? {} : { id: pad.id }),
    axes: pad.axes,
    buttons: Array.from(pad.buttons, (b, i) => (i === PAD_START ? { pressed: false, value: 0 } : b)),
  };
}
