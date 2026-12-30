import type { OnlineClient } from '../net/ws/online-client';
import { decodeFrame } from '../net/ws/wire';
import { OPPONENT_LEFT_TEXT } from './online-quick-model';
import { REMATCH_OFFER_TIMEOUT_MS, RematchWire, rematchLine, requeueNote, type RematchState } from './online-rematch';

export interface QuickRematchOptions {
  readonly now: () => number;
  readonly after: (ms: number, fn: () => void) => () => void;
  /** The line for the ended state ("Waiting for your opponent..."); `gone`: the opponent can no longer be reached. */
  readonly say: (text: string, gone?: boolean) => void;
  /** The same-opponent path is over: run the normal queue, with `note` (why) in front of its line. */
  readonly requeue: (note: string) => void;
}

export interface QuickRematch {
  /** The match ended on `c`: listen for 0x29 and the no-rematch ERROR, tick once a second. */
  arm(c: OnlineClient): void;
  /** Play again pressed: true when the rematch wire took it, false when the caller re-queues as before (no cap, not armed). */
  again(): boolean;
  /** MATCH_START arrived. True when it is the same-opponent match this player asked for. */
  matchStart(): boolean;
  disarm(): void;
}

/** Routes the ended state's "Play again" through RematchWire (docs/ONLINE-PROTOCOL.md 4c) when the relay offers it (WELCOME caps bit 2). */
export function createQuickRematch(o: QuickRematchOptions): QuickRematch {
  let wire: RematchWire | undefined;
  let offFrame: (() => void) | undefined;
  let stopTick: (() => void) | undefined;
  let pressed = false;
  const disarm = (): void => {
    offFrame?.();
    stopTick?.();
    offFrame = stopTick = wire = undefined;
  };
  return {
    arm(c) {
      disarm();
      pressed = false;
      const onChange = (s: RematchState): void => {
        if (s.phase !== 'requeue') { o.say(rematchLine(s)); return; }
        disarm();
        // Only a player who pressed Play again is searched for again; anyone else keeps the result screen and its buttons.
        if (pressed) o.requeue(requeueNote(s.reason)); else o.say(OPPONENT_LEFT_TEXT, true);
      };
      // An offer (byte 1 set) waits for the service to have both results; a withdraw goes at once.
      const send = (f: Uint8Array): boolean => (f[1] === 1 ? c.sendFrameAfterResult(f, REMATCH_OFFER_TIMEOUT_MS) : c.sendFrame(f));
      const w = new RematchWire({ send }, c.relayCaps(), onChange, o.now, o.after);
      wire = w;
      offFrame = c.onFrame((b) => {
        if (w.onFrame(b)) return;
        const e = decodeFrame(b);
        if (e?.t === 'error') w.onError(e.code);
      });
      const tick = (): void => { w.tick(); if (wire === w) stopTick = o.after(1000, tick); };
      stopTick = o.after(1000, tick);
    },
    again() {
      if (wire === undefined || !wire.available) return false;
      pressed = true;
      wire.again();
      return true;
    },
    matchStart() {
      wire?.onMatchStart();
      return wire !== undefined && pressed;
    },
    disarm,
  };
}
