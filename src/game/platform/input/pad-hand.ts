/**
 * The pad in Player 1's hands, for a computer that lists an idle device first (a spare pad, a wheel, a virtual pad): the one
 * `takeHand` was last given. With none, or once it is unplugged, the first connected pad stands in (`pad-select.ts`). It changes
 * only where one person plays: menus (`ui/pad-nav.ts`) and a one-player fight (`pad-join.ts`), and there only on a button: a
 * stick can drift. No Phaser, no DOM.
 */

/** The part of the Gamepad API the mapping needs (`navigator.getGamepads()` entries satisfy it). */
export interface PadSnapshot {
  readonly connected?: boolean;
  /** `Gamepad.index`: stable while the pad stays plugged in, unlike its position among connected pads. */
  readonly index?: number;
  /** `Gamepad.id`: the model, not the unit. */
  readonly id?: string;
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean; readonly value?: number }[];
}

/** How far the left stick goes before it counts as a press (as in the menus). */
const STICK = 0.6;

let hand: number | undefined;
let moves = 0;

export const handIndex = (): number | undefined => hand;

/**
 * Counts the takes of the hand, so a seat pinned before one is dealt again: also a take of the same pad, whose seat may have gone
 * elsewhere while it was asleep.
 */
export const handMoves = (): number => moves;

export function takeHand(pad: Pick<PadSnapshot, 'index'>): void {
  if (pad.index === undefined) return;
  hand = pad.index;
  moves++;
}

/** No pad is known to be Player 1's: the first listed one stands in again. */
export function dropHand(): void {
  hand = undefined;
  moves++;
}

/** What is down on a pad: button numbers, and a negative number for each way the left stick is pushed. */
function inputs(pad: PadSnapshot): ReadonlySet<number> {
  const down = new Set<number>();
  pad.buttons.forEach((b, i) => {
    if (b.pressed || (b.value ?? 0) > 0.5) down.add(i);
  });
  const [x = 0, y = 0] = pad.axes;
  if (x < -STICK) down.add(-1);
  if (x > STICK) down.add(-2);
  if (y < -STICK) down.add(-3);
  if (y > STICK) down.add(-4);
  return down;
}

/**
 * What is remembered of a pad's last reading, kept for each pad on its own, so a pad pulled out is not one let go and what rests
 * on another is not a new press. Every connected pad goes through `next`; the reader returns `pad`'s result.
 */
export function createPadMemory<T>(
  next: (pad: PadSnapshot, was: T | undefined) => T,
): (pads: ArrayLike<PadSnapshot | null> | null | undefined, pad: PadSnapshot | null) => T | undefined {
  let last = new Map<number | undefined, T>();
  return (pads, pad) => {
    const now = new Map<number | undefined, T>();
    for (const p of Array.from(pads ?? [])) if (p !== null && p.connected !== false) now.set(p.index, next(p, last.get(p.index)));
    last = now;
    return pad === null ? undefined : now.get(pad.index);
  };
}

/** A copy of `pad` with the buttons `hide` names shown up. */
export function withButtonsUp(pad: PadSnapshot, hide: (button: number) => boolean): PadSnapshot {
  // Built field by field: a real Gamepad keeps these on its prototype, where a spread would drop them.
  return {
    ...(pad.connected === undefined ? {} : { connected: pad.connected }),
    ...(pad.index === undefined ? {} : { index: pad.index }),
    ...(pad.id === undefined ? {} : { id: pad.id }),
    axes: pad.axes,
    buttons: Array.from(pad.buttons, (b, i) => (hide(i) ? { pressed: false, value: 0 } : b)),
  };
}

/** Buttons 12 to 15: a direction, held into a fight's start as the stick is. */
const isDpad = (button: number): boolean => button >= 12 && button <= 15;

/**
 * A pad's reading without the buttons that were down when it was first read (a stuck Start, one held since the last screen):
 * such a button counts as nothing until it has been let go. The d-pad and stick are left alone. Call on every reading of the
 * pads.
 */
export function createPadSettle(): (pads: ArrayLike<PadSnapshot | null> | null | undefined, pad: PadSnapshot | null) => PadSnapshot | null {
  const read = createPadMemory<ReadonlySet<number>>((p, was) => {
    const down = inputs(p);
    // Negative numbers are stick directions.
    return new Set([...(was ?? down)].filter((i) => i >= 0 && !isDpad(i) && down.has(i)));
  });
  return (pads, pad) => {
    const stuck = read(pads, pad);
    return pad === null || !stuck?.size ? pad : withButtonsUp(pad, (i) => stuck.has(i));
  };
}

/** The `buttons` let go on `pad` since its last reading. Each must first be seen up on it, so one already held does not count. */
export function createPadRelease(
  buttons: readonly number[],
): (pads: ArrayLike<PadSnapshot | null> | null | undefined, pad: PadSnapshot | null) => readonly number[] {
  interface Seen { readonly up: ReadonlySet<number>; readonly armed: readonly number[]; readonly released: readonly number[] }
  const read = createPadMemory<Seen>((p, was) => {
    const down = buttons.filter((b) => p.buttons[b]?.pressed === true);
    const up = new Set([...(was?.up ?? []), ...buttons.filter((b) => !down.includes(b))]);
    return { up, armed: down.filter((b) => up.has(b)), released: (was?.armed ?? []).filter((b) => !down.includes(b)) };
  });
  return (pads, pad) => read(pads, pad)?.released ?? [];
}

/** True on the reading where `isDown` begins on `pad`; what is down when a pad is first seen is not a press. */
export function createPadPress(
  isDown: (pad: PadSnapshot) => boolean,
): (pads: ArrayLike<PadSnapshot | null> | null | undefined, pad: PadSnapshot | null) => boolean {
  const read = createPadMemory<{ readonly down: boolean; readonly pressed: boolean }>((p, was) => {
    const down = isDown(p);
    return { down, pressed: down && was?.down === false };
  });
  return (pads, pad) => read(pads, pad)?.pressed === true;
}

export interface Press {
  readonly pad: PadSnapshot;
  /** A button (the d-pad is one), not only the stick. */
  readonly button: boolean;
}

/**
 * The pads with a press that began since the last reading. What is down when a pad is first seen is not a press, so a device
 * whose stick rests off centre never counts.
 */
export function createPressWatch(): (pads: ArrayLike<PadSnapshot | null> | null | undefined) => Press[] {
  let was = new Map<number, ReadonlySet<number>>();
  return (pads) => {
    const now = new Map<number, ReadonlySet<number>>();
    const fresh: Press[] = [];
    for (const p of Array.from(pads ?? [])) {
      if (p === null || p.connected === false || p.index === undefined) continue;
      const down = inputs(p);
      const before = was.get(p.index);
      const began = before ? [...down].filter((i) => !before.has(i)) : [];
      if (began.length > 0) fresh.push({ pad: p, button: began.some((i) => i >= 0) });
      now.set(p.index, down);
    }
    was = now;
    return fresh;
  };
}
