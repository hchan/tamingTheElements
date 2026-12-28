/**
 * One broken piece of the picture or the sound must not stop the fight: its work runs through `run`, and a throw is said
 * once per match (console, and one line for the player) while everything else goes on. Only for work a fight can do
 * without. The sim step and the drawing of the fighters and shots are never wrapped, so they still end the game honestly.
 */
import { notify, withdraw } from '../platform/storage/notices';

export const PART_FAULT_TEXT = 'Part of the game stopped working. The fight goes on.';

/** A throw the fight cannot go on after; `run` lets it through to the game's own guard. */
class MustWork extends Error {}

/** Work inside a guarded part that the fight cannot do without, such as opening the results from a frame listener. */
export function mustWork(what: string, work: () => void): void {
  try {
    work();
  } catch (e) {
    throw new MustWork(what, { cause: e });
  }
}

export class PartFaults {
  private readonly failed = new Set<string>();
  private stuck: Error | undefined;

  readonly run = (part: string, work: () => void): void => {
    try {
      work();
    } catch (e) {
      if (e instanceof MustWork) throw e;
      if (this.failed.has(part)) return;
      if (this.failed.size === 0) notify(PART_FAULT_TEXT);
      this.failed.add(part);
      console.error(`${part} stopped working`, e);
    }
  };

  /**
   * Work run from a timer that the fight cannot do without (the way to the results). The game's own guard only sees
   * what throws inside a frame, so a throw here is kept for `check`.
   */
  orStop(what: string, work: () => void): void {
    try {
      work();
    } catch (e) {
      console.error(what, e);
      this.stuck = new Error(what, { cause: e });
    }
  }

  /** First thing in a frame. */
  check(): void {
    const e = this.stuck;
    this.stuck = undefined;
    if (e) throw e;
  }

  /** The fight is over: the player's line is taken back and the next one says its own faults again. */
  clear(): void {
    if (this.failed.size > 0) withdraw(PART_FAULT_TEXT);
    this.failed.clear();
    this.stuck = undefined;
  }
}

/** The frame events most views draw from. */
const FRAME_EVENTS: ReadonlySet<string> = new Set(['preupdate', 'update', 'postupdate', 'prerender']);

type Listener = (...a: unknown[]) => unknown;
type Method = (event: string, fn?: Listener, ...rest: unknown[]) => unknown;

const guarded = new WeakSet();

/**
 * Phaser calls a scene's frame listeners in a row, so one view that throws would end the frame for all of them and the
 * game with it. Every frame listener added to these scenes from now on runs through `faults`, and `off` still takes the
 * function the view added. Call it before the views are mounted.
 */
export function guardFrameListeners(faults: PartFaults, ...scenes: readonly ({ readonly events?: object } | null | undefined)[]): void {
  for (const scene of scenes) {
    const emitter = scene?.events;
    if (!emitter || guarded.has(emitter)) continue;
    guarded.add(emitter);
    guardEmitter(faults, emitter);
  }
}

function guardEmitter(faults: PartFaults, emitter: Partial<Record<string, Method>>): void {
  const wrappers = new WeakMap<Listener, Listener>();
  let count = 0;
  const wrap = (fn: Listener): Listener => {
    let w = wrappers.get(fn);
    if (!w) {
      const part = `a view (${fn.name || 'unnamed'} ${String(++count)})`;
      w = function (this: unknown, ...a: unknown[]): void { faults.run(part, () => { fn.apply(this, a); }); };
      wrappers.set(fn, w);
    }
    return w;
  };
  const swap = (method: string, pick: (fn: Listener) => Listener): void => {
    const was = emitter[method]?.bind(emitter);
    if (was) emitter[method] = (event, fn, ...rest) => was(event, fn && FRAME_EVENTS.has(event) ? pick(fn) : fn, ...rest);
  };
  for (const method of ['on', 'addListener', 'once']) swap(method, wrap);
  for (const method of ['off', 'removeListener']) swap(method, (fn) => wrappers.get(fn) ?? fn);
}

let padsRefused = false;

/** The browser's pads. A refused read (a permissions policy does that) means no pad, not a stopped game; said once. */
export function readPads(): ReturnType<typeof navigator.getGamepads> | null {
  try {
    return typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : null;
  } catch (e) {
    if (!padsRefused) console.error('the gamepads could not be read', e);
    padsRefused = true;
    return null;
  }
}

/** Runs every teardown, so one that throws cannot leave the others' keys and listeners to the next fight. */
export function runCleanups(cleanups: readonly (() => void)[]): void {
  for (const off of cleanups) {
    try {
      off();
    } catch (e) {
      console.error('a part of the fight could not be closed', e);
    }
  }
}
