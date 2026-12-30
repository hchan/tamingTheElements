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
 * Which pad is Player 1's (`pad-hand.ts`): in a one-player fight the seated one keeps the seat once used in that fight, and
 * until then a button on another pad moves Player 1 there. That press may have been a bump, so until the new pad has a second
 * press, a button on the pad that lost the seat takes it back. While a join is offered the other pad may be the friend's:
 * - A fight started by keyboard seats the first listed pad, whatever the menus saw.
 * - Start never takes a seat back (it joins), except from a lent pad.
 * - For a Player 1 not at the keys it moves only to the pad known as theirs or to the first listed one (the known one may have been
 *   a bump in the menus); with none known, to any. A press of Start moves it only to the known one.
 * - With none known the pad is only lent. Its Start stays the friend's, and a Player 1 key, the first pad's button or the friend's
 *   pick takes the seat back, however long it has been played.
 */
import { createPressWatch, dropHand, handIndex, takeHand, withButtonsUp } from './pad-hand';
import { createPinnedPad, listedPad, type PadSeats, type PadSnapshot } from './pad-select';
import { lastDevice, noteDevice, padUsed, pressedSince, pressMark, type Device } from './pad-used';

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
/** The index of a pad a join offer let Player 1 move to without knowing it was theirs. */
let lent: number | undefined;
/** The pad a friend is picking a hero with. */
let joiner: PadRef | undefined;
/** The friend who joined, and their pad unless they came by the keyboard; until the hero picker or another join replaces it. */
let joined: { readonly two: PadRef | undefined; readonly oneByPad: boolean } | undefined;
/** Where the run of pad presses stood when Player 2 last used their keys on the hero picker; undefined while they have not. */
let twoKeyed: number | undefined;
/** The seats of the last two-player fight, for its Rematch or Restart; until the hero picker or another join replaces them. */
let kept: PadSeats | undefined;

const playsWith = (): Device | undefined => (switched ? 'pad' : (one ?? before));

export const playerOneUsesPad = (): boolean => playsWith() === 'pad';

/** Whether Start on Player 1's own pad is theirs while a join is offered. */
export const playerOneKeepsStart = (): boolean => playsWith() !== 'keys';

/** Whether the key took the seat back from a lent pad. */
export function notePlayerOneKey(): boolean {
  // Only under the offer: seats of the two-player fight that may follow never move.
  const took = offering && lent !== undefined;
  if (took) {
    lent = undefined;
    dropHand();
    one = 'keys';
  }
  one ??= 'keys';
  switched = false;
  presses = 0;
  keyAt = performance.now();
  noteDevice('keys');
  return took;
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
  if (playsWith() === 'keys' || pad.index === joiner?.index) return false;
  if (handIndex() !== undefined) return pad.index === handIndex();
  return pad.buttons[PAD_START]?.pressed !== true;
}

/** The first listed pad is Player 1's on a computer with nothing idle, so under a join offer an unused seat may still go to it. */
function mayTakeAsListed(pad: PadSnapshot, listed: number | undefined): boolean {
  if (pad.index !== listed || pad.index === joiner?.index) return false;
  return playsWith() !== 'keys' && pad.buttons[PAD_START]?.pressed !== true;
}

interface PlayerOneClaim {
  (pads: ArrayLike<PadSnapshot | null> | null): void;
  /** The index of the pad another took the seat from on one press only. That may have been a bump: it is still Player 1's. */
  readonly displaced: () => number | undefined;
}

/** Player 1's claim on a pad in a one-player fight: call on every reading of the pads, before `seat` (their pinned pad) is read. */
export function createPlayerOneClaim(seat: (pads: ArrayLike<PadSnapshot | null> | null) => PadSnapshot | null): PlayerOneClaim {
  const watch = createPressWatch();
  let kept = false;
  /** The index of the pad whose seat another took in this fight, while its button can still take it back. */
  let displaced: number | undefined;
  const claim = (pads: ArrayLike<PadSnapshot | null> | null): void => {
    const fresh = watch(pads);
    if (fresh.length === 0) return;
    const mine = seat(pads);
    const joins = (p: PadSnapshot): boolean => offering && lent === undefined && p.buttons[PAD_START]?.pressed === true;
    const back = fresh.find((p) => p.button && p.pad.index === displaced && p.pad.index !== joiner?.index && !joins(p.pad));
    if (back) {
      displaced = lent = undefined;
      takeHand(back.pad);
      return;
    }
    const own = fresh.find((p) => p.pad.index === mine?.index);
    if (own) {
      kept = true;
      // A second press: Player 1 is playing on this pad. A lent one stays on loan.
      if (own.button && lent === undefined) displaced = undefined;
      // Not a friend's pad that a keyboard Player 1's seat happens to hold.
      if (own.button && (!offering || playerOneKeepsStart())) takeHand(own.pad);
      return;
    }
    const listed = mine ? listedPad(pads)?.index : undefined;
    const other = kept ? undefined : fresh.find((p) => p.button && (mayTakeOver(p.pad) || mayTakeAsListed(p.pad, listed)));
    if (!other) return;
    kept = true;
    // The known pad taken up again under a join offer: whatever stood in for it is the friend's from now on.
    displaced = offering && other.pad.index === handIndex() ? undefined : mine?.index;
    if (offering && handIndex() === undefined) lent = other.pad.index;
    takeHand(other.pad);
  };
  return Object.assign(claim, { displaced: () => displaced });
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
    lent = undefined;
    // The keys are in use, so a pad the menus saw may be the friend's: the first listed one is Player 1's.
    if (before === 'keys') dropHand();
  }
  return () => {
    offering = false;
    joiner = undefined;
  };
}

/** The pad Player 1's Start is on: their seated one, or the first listed while the seat is only lent. */
export function playerOneStartPad(pads: ArrayLike<PadSnapshot | null>, seated: PadSnapshot | null): PadSnapshot | null {
  return lent === undefined ? seated : listedPad(pads);
}

export function startPadPick(pad: PadSnapshot): void {
  joiner = pad.index === undefined ? undefined : { index: pad.index, id: pad.id };
  // A lent pad that joins was the friend's: Player 1 is back on the first one while it picks.
  if (lent !== undefined && pad.index === lent) dropHand();
}

export function cancelPadPick(): void {
  if (joiner && joiner.index === lent) takeHand(joiner);
  joiner = undefined;
}

/** The friend has a hero. Without a pad pick this was a keyboard join: the pads keep their usual seats, none of them theirs. */
export function confirmPadJoin(): void {
  // What a lent pad did was the friend's doing, not Player 1's.
  joined = { two: joiner, oneByPad: !(joiner && joiner.index === lent) && playerOneUsesPad() };
  joiner = undefined;
  lent = undefined;
  kept = undefined;
}

export function forgetJoinedPad(): void {
  kept = undefined;
  joined = undefined;
  twoKeyed = undefined;
}

/** Player 2 used one of their keys on the two-player hero picker. */
export function notePlayerTwoKey(): void {
  twoKeyed = pressMark();
}

/**
 * The seats a two-player fight starts with: those of the fight before it on these teams, else Player 2's when they joined by pad,
 * else none (first pad, second pad).
 */
export const playerTwoSeats = (): PadSeats => new Map(kept?.size ? kept : joined?.two ? [[1, joined.two]] : []);

/** A two-player fight's seats, filled in as it is played. */
export function keepSeats(seats: PadSeats): void {
  kept = seats;
}

/** Whether a player of a two-player fight arrived holding a gamepad. */
export const cameByPad = (side: number): boolean => (joined ? (side === 1 ? joined.two !== undefined : joined.oneByPad) : padUsed());

/** Player 2 picked by key and the pad their seat is dealt has not been pressed since: it is not known to be theirs. */
const leftForKeys = (side: number, index: number): boolean => side === 1 && !joined && twoKeyed !== undefined && !pressedSince(index, twoKeyed);

/**
 * The numbers of the pads the players of a two-player fight arrive on, dealt from `pads` as their seats will be. Any other pad
 * is spare, one seated for a player who came by the keyboard included.
 */
export function playersPads(pads: ArrayLike<PadSnapshot | null> | null | undefined): number[] {
  const seats = playerTwoSeats();
  return [0, 1].flatMap((side) => {
    const index = createPinnedPad(side, seats)(pads)?.index;
    return index !== undefined && cameByPad(side) && !leftForKeys(side, index) ? [index] : [];
  });
}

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
  if (!offering || (playerOneKeepsStart() && pad.index !== lent)) return pad;
  if (keyHeld || performance.now() - keyAt < KEY_BUSY_MS) return null;
  return pad.buttons[PAD_START]?.pressed === true ? withButtonsUp(pad, (i) => i === PAD_START) : pad;
}
