/**
 * The pad in Player 1's hands, for a computer that lists an idle device first (a spare pad, a wheel, a virtual pad): the one
 * `takeHand` was last given. With none, or once it is unplugged, the first connected pad stands in (`pad-select.ts`). It changes
 * only where one person plays: menus (`ui/pad-nav.ts`) and a one-player fight (`pad-join.ts`). No Phaser, no DOM.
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

/** Counts the changes of hand, so a seat taken before one can be taken again. */
export const handMoves = (): number => moves;

export function takeHand(pad: PadSnapshot): void {
  if (pad.index === undefined || pad.index === hand) return;
  hand = pad.index;
  moves++;
}

/** Tests only. */
export function resetHand(): void {
  hand = undefined;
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
 * The pads with a press that began since the last reading. What is down when a pad is first seen is not a press, so a device
 * whose stick rests off centre never counts.
 */
export function createPressWatch(): (pads: ArrayLike<PadSnapshot | null> | null | undefined) => PadSnapshot[] {
  let was = new Map<number, ReadonlySet<number>>();
  return (pads) => {
    const now = new Map<number, ReadonlySet<number>>();
    const fresh: PadSnapshot[] = [];
    for (const p of Array.from(pads ?? [])) {
      if (p === null || p.connected === false || p.index === undefined) continue;
      const down = inputs(p);
      const before = was.get(p.index);
      if (before && [...down].some((i) => !before.has(i))) fresh.push(p);
      now.set(p.index, down);
    }
    was = now;
    return fresh;
  };
}
