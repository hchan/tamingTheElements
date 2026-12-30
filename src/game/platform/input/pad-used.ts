/**
 * Whether the player has pressed something on a gamepad since the page loaded. Text over a fight names pad buttons only then,
 * so a keyboard player is not told about a pad they do not use. `pad-nav.ts` reports the presses (it reads the pad every
 * frame, in fights too).
 *
 * Also what the player last played with (`lastDevice`), for who owns Start on a gamepad (`pad-join.ts`): `pad-nav.ts` notes
 * menu keys and menu pad presses, and `pad-join.ts` Player 1's in a fight.
 *
 * And which pads have had a button pressed, followed from screen to screen, so that one pulled out while nothing of the next
 * fight is listening yet (versus splash, loading) is still noticed when it starts (`padsAtStart`).
 */
import { dropHand, handIndex, type Press } from './pad-hand';
import { createPinnedPad, type PadSeats, type PadSnapshot } from './pad-select';

export type Device = 'pad' | 'keys';

let used = false;
let last: Device | undefined;
const listeners = new Set<() => void>();

export const padUsed = (): boolean => used;

/** What the player last played with, menus included; undefined while they have only used the mouse. */
export const lastDevice = (): Device | undefined => last ?? (used ? 'pad' : undefined);

/** Whether words for the player name pad buttons: only while the pad is what they last played with. */
export const padInHand = (): boolean => lastDevice() === 'pad';

export function noteDevice(device: Device): void {
  last = device;
}

export function notePadUsed(): void {
  if (used) return;
  used = true;
  for (const f of [...listeners]) f();
}

/** Calls `fn` when the first pad press is seen; returns the remover. */
export function onPadUsed(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** A pressed pad, pinned as a fight's seat is: it follows the pad that comes back under another number. */
interface Followed {
  readonly read: ReturnType<typeof createPinnedPad>;
  readonly side: number;
  /** Where it is, or last was. */
  index: number;
  gone: boolean;
  /** Which press, counted over all the pads, was its latest. */
  pressed: number;
}

type Pads = ArrayLike<PadSnapshot | null> | null | undefined;

const seats: PadSeats = new Map();
/** The latest pressed is last. */
let followed: Followed[] = [];
/** Side numbers for `createPinnedPad`: never 0, whose pin Player 1 taking up a pad deals again. */
let sides = 0;
let pressCount = 0;

/** A place in the run of pad presses, for `pressedSince`. */
export const pressMark = (): number => pressCount;

export const pressedSince = (index: number, mark: number): boolean => followed.some((f) => f.index === index && f.pressed > mark);

/** Call on every reading of the pads, with the presses that began on it. */
export function followPads(pads: Pads, presses: readonly Press[] = []): void {
  for (const f of followed) {
    const at = f.read(pads)?.index;
    f.gone = at === undefined;
    f.index = at ?? f.index;
  }
  for (const { pad, button } of presses) {
    // A stick can drift.
    if (!button || pad.index === undefined) continue;
    let f = followed.find((o) => o.index === pad.index);
    if (!f) {
      const side = ++sides;
      seats.set(side, { index: pad.index, id: pad.id });
      f = { read: createPinnedPad(side, seats), side, index: pad.index, gone: false, pressed: 0 };
      // Notes which pads are connected beside it, none of which is it coming back.
      f.read(pads);
    }
    f.pressed = ++pressCount;
    followed = [...followed.filter((o) => o !== f), f];
  }
}

/** The player has gone on without the pads that are gone: they are not told of again. */
export function forgetLostPads(): void {
  for (const f of followed) if (f.gone) seats.delete(f.side);
  followed = followed.filter((f) => !f.gone);
}

/** The pads by number, the pressed ones that have gone still in their places. */
function withGone(pads: Pads): (PadSnapshot | null)[] {
  const all = Array.from(pads ?? []);
  for (const f of followed.filter((o) => o.gone)) {
    while (all.length < f.index) all.push(null);
    all[f.index] = { index: f.index, axes: [], buttons: [] };
  }
  return all;
}

/**
 * For a fight about to start: `here` are the connected pads its players were using, `lost` says one of theirs has gone. One
 * player's is the pad in their hand, else the last one pressed, and only while they play by pad. Of two players, `playersOn`
 * names the pads they are on, out of all of them as they were: a spare one is not missed.
 */
export function padsAtStart(pads: Pads, playersOn?: (asItWas: Pads) => readonly number[]): { readonly lost: boolean; readonly here: readonly number[] } {
  followPads(pads);
  const hand = followed.find((f) => f.index === handIndex()) ?? followed.at(-1);
  const two = playersOn?.(withGone(pads));
  const theirs = two ? followed.filter((f) => two.includes(f.index)) : lastDevice() === 'pad' && hand ? [hand] : [];
  const out = { lost: theirs.some((f) => f.gone), here: theirs.filter((f) => !f.gone).map((f) => f.index) };
  forgetLostPads();
  return out;
}

/** Tests only. */
export function resetPadUsed(): void {
  used = false;
  last = undefined;
  followed = [];
  seats.clear();
  dropHand();
}
