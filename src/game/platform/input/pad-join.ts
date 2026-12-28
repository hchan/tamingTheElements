/**
 * Two players at one computer: which gamepad a friend joined with, shared by the join screen (which opens the hero picker on
 * Start), the fight's seats (which hand the pad to Player 2) and the controls hint.
 *
 * The rule, which only matters while a join is offered and Player 1 plays by keyboard:
 * - While a Player 1 key is held, and for `KEY_BUSY_MS` after one is pressed, the pad does nothing in the fight: two devices in
 *   use at once are two people.
 * - After that the pad drives the hero, and `SWITCH_PRESSES` separate presses with no key between make it Player 1's, so a
 *   solo player can switch. Their next key undoes that.
 * - Until then Start on it is the friend's. With no key and no pad seen yet it is taken for a solo player's pause.
 *
 * A Player 1 who came by pad keeps it for the fight. What Player 1 plays with in a fight is what they first played it with,
 * and before that what they last used when the fight began.
 *
 * Which pad is Player 1's (`pad-hand.ts`): in a one-player fight the seated one keeps the seat once pressed in that fight, and
 * until then a press on another pad moves Player 1 there. While a join is offered that other pad may be the friend's, so it moves
 * only when no pad of Player 1's is known, they do not play by keyboard, and the press is not Start.
 */
import { createPressWatch, handIndex, takeHand } from './pad-hand';
import { createPinnedPad, type PadSeats, type PadSnapshot } from './pad-select';
import { lastDevice, noteDevice, padUsed, type Device } from './pad-used';

export const PAD_START = 9;
export const SWITCH_PRESSES = 3;
export const KEY_BUSY_MS = 1000;

type PadRef = { readonly index: number; readonly id: string | undefined };

let offering = false;
/** What Player 1 had last used when the current fight began. */
let before: Device | undefined;
/** What Player 1 first played the current fight with. */
let one: Device | undefined;
/** Player 1's presses on their pad since their last key in the current fight, and whether one is down. */
let presses = 0;
let padDown = false;
/** A keyboard Player 1 has moved to the pad. */
let switched = false;
let keyAt = -Infinity;
/** The pad a friend is picking a hero with. */
let joiner: PadRef | undefined;
/** The pad a friend joined with, until the hero picker or a keyboard join replaces it. */
let joined: { readonly two: PadRef; readonly oneByPad: boolean } | undefined;

const playsWith = (): Device | undefined => (switched ? 'pad' : (one ?? before));

export const playerOneUsesPad = (): boolean => playsWith() === 'pad';

/** Whether Start on Player 1's own pad is theirs while a join is offered. */
export const playerOneKeepsStart = (): boolean => playsWith() !== 'keys';

export function notePlayerOneKey(): void {
  one ??= 'keys';
  switched = false;
  presses = 0;
  keyAt = performance.now();
  noteDevice('keys');
}

/** Every reading of Player 1's pad: whether a button or stick is in use. */
export function notePlayerOnePad(inUse: boolean): void {
  if (inUse && !padDown) presses++;
  padDown = inUse;
  if (!inUse) return;
  if ((one ?? before) !== 'keys') one = 'pad';
  else if (presses >= SWITCH_PRESSES) switched = true;
  else return;
  noteDevice('pad');
}

/** Whether a fresh press on `pad` may move Player 1 to it. */
export function mayTakeOver(pad: PadSnapshot): boolean {
  if (!offering) return true;
  if (handIndex() !== undefined || playsWith() === 'keys') return false;
  return pad.index !== joiner?.index && pad.buttons[PAD_START]?.pressed !== true;
}

/** Player 1's claim on a pad in a one-player fight: call on every reading of the pads, before `seat` (their pinned pad) is read. */
export function createPlayerOneClaim(seat: (pads: ArrayLike<PadSnapshot | null> | null) => PadSnapshot | null): (pads: ArrayLike<PadSnapshot | null> | null) => void {
  const watch = createPressWatch();
  let kept = false;
  return (pads) => {
    const fresh = watch(pads);
    if (fresh.length === 0) return;
    const mine = seat(pads);
    const own = fresh.find((p) => p.index === mine?.index);
    if (own) {
      kept = true;
      // Not a friend's pad that a keyboard Player 1's seat happens to hold.
      if (!offering || playerOneKeepsStart()) takeHand(own);
      return;
    }
    const other = kept ? undefined : fresh.find(mayTakeOver);
    if (!other) return;
    kept = true;
    takeHand(other);
  };
}

/** A join is on offer until the returned function is called. A new fight forgets what Player 1 played the last one with. */
export function openPadJoin(newFight: boolean): () => void {
  offering = true;
  if (newFight) {
    one = undefined;
    before = lastDevice();
    presses = 0;
    padDown = false;
    switched = false;
    keyAt = -Infinity;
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

/**
 * Player 1's reading of their seated pad: nothing from a pad a friend is picking with or may be holding while the keys are in
 * use, and no Start from one a friend may join with. `keyHeld`: a Player 1 key is down now.
 */
export function playerOnePad(pad: PadSnapshot | null, keyHeld: boolean): PadSnapshot | null {
  if (!pad || (joiner && pad.index === joiner.index)) return null;
  if (!offering || playerOneKeepsStart()) return pad;
  if (keyHeld || performance.now() - keyAt < KEY_BUSY_MS) return null;
  if (pad.buttons[PAD_START]?.pressed !== true) return pad;
  // Built field by field: a real Gamepad keeps these on its prototype, where a spread would drop them.
  return {
    ...(pad.connected === undefined ? {} : { connected: pad.connected }),
    ...(pad.index === undefined ? {} : { index: pad.index }),
    ...(pad.id === undefined ? {} : { id: pad.id }),
    axes: pad.axes,
    buttons: Array.from(pad.buttons, (b, i) => (i === PAD_START ? { pressed: false, value: 0 } : b)),
  };
}
