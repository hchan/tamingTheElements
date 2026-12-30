/**
 * The pad's assist flick. The right stick also turns Tag into Tag 2 (3v3), so while a second benched hero can come in the
 * assist cannot be sent on the push: it waits for a quick return to the deadzone with no Tag press. Pure; time is counted
 * in observations (sim ticks), never in frames or wall clock.
 */
import { getPadDeadzone } from '../platform/input/pad-bindings';
import { STICK_FLICK_DEADZONE, createStickFlick } from './stick-flick';
import type { PadSnapshot } from './gamepad';

/** A waiting push still calls the assist if the stick is back after at most this many observations (about 0.24 s). */
export const ASSIST_TAP_MAX_OBSERVATIONS = 12;

export interface AssistFlick {
  /**
   * Look at the pad (any number of times per observation). `waitForRelease`: a push made now waits for its release.
   * True when the assist is to be sent. No pad, or an unplugged one, drops a waiting push.
   */
  sample(pad: PadSnapshot | null, waitForRelease: boolean): boolean;
  /** One observation has passed: a push held too long is dropped. */
  tick(): void;
  /** Drop a waiting push (Tag was pressed, or held input was dropped). The stick must recentre before the next flick. */
  cancel(): void;
}

export function createAssistFlick(): AssistFlick {
  // Read when the fight's controls are made: Settings cannot be opened during a fight.
  const dead = Math.max(STICK_FLICK_DEADZONE, getPadDeadzone());
  const flick = createStickFlick(dead);
  /** Observations a waiting push has been out for; undefined: nothing waits. */
  let waited: number | undefined;
  return {
    sample(pad, waitForRelease) {
      if (pad === null || pad.connected === false) {
        waited = undefined;
        return false;
      }
      const x = pad.axes[2] ?? 0;
      const y = pad.axes[3] ?? 0;
      if (flick.update(x, y)) {
        if (!waitForRelease) return true;
        waited = 0;
        return false;
      }
      if (waited === undefined || Math.abs(x) > dead || Math.abs(y) > dead) return false;
      waited = undefined;
      return true;
    },
    tick() {
      if (waited !== undefined && ++waited > ASSIST_TAP_MAX_OBSERVATIONS) waited = undefined;
    },
    cancel() {
      waited = undefined;
    },
  };
}
