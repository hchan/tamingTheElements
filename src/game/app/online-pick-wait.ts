import type { QuickState } from './online-quick-model';

/** How long the pick screen waits for the opponent before saying they may have gone. */
export const PICK_WAIT_MS = 60_000;

interface PickWait {
  /** Every state change: the wait runs while ours is in and theirs (or the setup check) is not done. */
  watch(state: QuickState): void;
  stop(): void;
}

/**
 * The pick screen has no end of its own: a player whose link dies without the service noticing leaves the other waiting.
 * After `PICK_WAIT_MS`, `offer` says so; it returns false when something else is on the status line, and the wait runs again.
 * Nothing is ended here: a slow opponent's pick still starts the match.
 */
export function createPickWait(after: (ms: number, fn: () => void) => () => void, offer: () => boolean): PickWait {
  let off: (() => void) | undefined;
  const stop = (): void => { off?.(); off = undefined; };
  const arm = (): void => {
    off = after(PICK_WAIT_MS, () => { if (!offer()) arm(); });
  };
  return {
    watch(state) {
      stop();
      if (state === 'waiting-pick' || state === 'checking') arm();
    },
    stop,
  };
}
