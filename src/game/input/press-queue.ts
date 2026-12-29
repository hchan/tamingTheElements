import type { Command } from '@core/index';

/**
 * Presses the sim has not seen yet. The sim reads a press as a bit that was up on the tick before, so a press that was
 * released before its tick is kept, and a bit let go and pressed again between two ticks (a slow frame, a fast screen)
 * is shown up for one tick first: two presses are never read as one long hold.
 */
export interface PressQueue {
  /** A fresh press of these bits. The same bit again before it was sent is a second press (no more are kept). */
  add(bits: Command): void;
  /** The command for this tick: `held` (what is down now) plus the presses still owed. */
  take(held: Command): Command;
  /** The command of the last `take` was not used: owe it again, as if it had not been taken. */
  putBack(): void;
  /** True while a press has not been shown yet. */
  owes(): boolean;
  /** Forget what is owed of these bits. */
  drop(bits: Command): void;
}

export function createPressQueue(): PressQueue {
  let once = 0;
  let twice = 0;
  /** The bits of the last command taken: what the sim still sees as down. */
  let last = 0;
  /** How things stood before the last `take`. */
  let before = { once, twice, last };
  return {
    add(bits) {
      twice |= once & bits;
      once |= bits;
    },
    take(held) {
      before = { once, twice, last };
      // While one press waits for its release to show, the others wait too: keys pressed together stay together.
      const out = (once & last) === 0 ? held | once : held & ~once;
      const shown = once & out;
      once = (once & ~shown) | (twice & shown);
      twice &= ~shown;
      last = out;
      return out;
    },
    putBack() {
      ({ once, twice, last } = before);
    },
    owes() {
      return once !== 0;
    },
    drop(bits) {
      once &= ~bits;
      twice &= ~bits;
    },
  };
}
