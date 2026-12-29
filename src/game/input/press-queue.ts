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
  /** Forget what is owed of these bits. */
  drop(bits: Command): void;
}

export function createPressQueue(): PressQueue {
  let once = 0;
  let twice = 0;
  /** The bits of the last command taken: what the sim still sees as down. */
  let last = 0;
  return {
    add(bits) {
      twice |= once & bits;
      once |= bits;
    },
    take(held) {
      // While one press waits for its release to show, the others wait too: keys pressed together stay together.
      const out = (once & last) === 0 ? held | once : held & ~once;
      const shown = once & out;
      once = (once & ~shown) | (twice & shown);
      twice &= ~shown;
      last = out;
      return out;
    },
    drop(bits) {
      once &= ~bits;
      twice &= ~bits;
    },
  };
}

/**
 * Online: the presses no command has carried yet, oldest first, each with the direction held when it was made. A session
 * may refuse a command and the pacer may leave an update out, so nothing is spent until `sent`.
 */
export interface AimedPresses {
  /** The command to offer now, from what is down; a bit that was not down on the call before is a new press. */
  next(held: Command): Command;
  /** The command of the last `next` was taken. */
  sent(): void;
}

/** `directions`: the bits that aim a press. They are not presses themselves. */
export function createAimedPresses(directions: Command): AimedPresses {
  const waiting: { bits: Command; readonly aim: Command }[] = [];
  let before = 0;
  /** The bits of the last command sent: what the sim still sees as down. */
  let last = 0;
  let offered = { command: 0, carries: false };
  const add = (fresh: Command, aim: Command): void => {
    let once = 0;
    let twice = 0;
    for (const p of waiting) {
      twice |= once & p.bits;
      once |= p.bits;
    }
    // The same bit again before it was sent is a second press (no more are kept).
    const bits = fresh & ~twice;
    if (bits === 0) return;
    const newest = waiting[waiting.length - 1];
    // Presses aimed the same way share a command, unless one is the other's button again. After a long wait a third aim
    // shares the second's too: each command of its own would put a press two ticks later.
    if (newest && (newest.bits & bits) === 0 && (newest.aim === aim || waiting.length > 1)) newest.bits |= bits;
    else waiting.push({ bits, aim });
  };
  return {
    next(held) {
      add(held & ~before & ~directions, held & directions);
      before = held;
      const [first, ...later] = waiting;
      // A later press's button stays up until its own turn, or it would be aimed by this one.
      const notYet = later.reduce((all, p) => all | p.bits, 0);
      // One press that waits for its release to show is let go for a command first.
      const carries = first !== undefined && (first.bits & last) === 0;
      let command = held;
      if (carries) command = (held & ~directions & ~notYet) | first.bits | first.aim;
      else if (first !== undefined) command = held & ~(first.bits | notYet);
      offered = { command, carries };
      return command;
    },
    sent() {
      last = offered.command;
      if (offered.carries) waiting.shift();
    },
  };
}
