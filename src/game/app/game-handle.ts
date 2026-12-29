import { isDeadGame } from '../boot/game-guard';
import { teardown } from '../platform/test-hook';

export type GameHandle = {
  destroy(removeCanvas: boolean): void;
  events: { once(event: string, fn: () => void): unknown };
  /** Phaser's scale manager, for a screen that changes the box the game is in. */
  scale?: { getParentBounds(): boolean; refresh(): unknown };
};

/** Phaser destroys on its next frame; keep the DOM until then so the canvas is removed by Phaser itself. */
export function destroyGame(doomed: GameHandle | undefined, doomedNode: HTMLElement | undefined): void {
  if (!doomed || isDeadGame(doomed)) {
    doomedNode?.remove();
    return;
  }
  // The next page mounts before that: its heading, not this dead one, must take the focus.
  for (const h of doomedNode?.querySelectorAll('h1') ?? []) h.remove();
  const done = new Promise<void>((resolve) => {
    doomed.events.once('destroy', () => {
      doomedNode?.remove();
      resolve();
    });
  });
  teardown.settled = Promise.all([teardown.settled, done]).then(() => undefined);
  doomed.destroy(true);
}
