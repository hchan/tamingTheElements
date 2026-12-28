import { el } from '@ui/dom';
import { showErrorScreen, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { retryLoad } from '../platform/retry-load';
import { destroyGame, type GameHandle } from './game-handle';
import type { ArcadeAiLevel } from './arcade-pick';

/**
 * Starts the Board scene in a fresh `#game` host inside `battle` (lazy Phaser chunk) and returns the game for teardown. It resumes
 * a saved unfinished game unless `fresh`; `level` is for a new game, a resumed one keeps its own.
 */
export async function openBoard(battle: HTMLElement, seed: number, fresh = false, level?: ArcadeAiLevel): Promise<GameHandle> {
  const [{ createGame }, { openBoardRun }] = await Promise.all([retryLoad(() => import('../boot/phaser-config')), retryLoad(() => import('./board-save'))]);
  const host = el('div');
  host.id = 'game';
  battle.replaceChildren(host);
  const run = openBoardRun(seed, fresh);
  return createGame(host, false, false, run.resumed || !level ? run : { ...run, level });
}

/** Shows the Board in `battle`: a no-WebGL or load failure gets the usual error screen; a result for a screen already left is torn down. */
export function launchBoard(battle: HTMLElement, seed: number, o: { readonly forceNoWebgl: boolean; readonly fresh?: boolean; readonly level?: ArcadeAiLevel; readonly current: () => boolean; readonly onGame: (g: GameHandle) => void }): void {
  if (!detectWebgl(o.forceNoWebgl)) {
    showWebglError(battle);
    return;
  }
  openBoard(battle, seed, o.fresh, o.level)
    .then((g) => {
      if (o.current()) o.onGame(g);
      else destroyGame(g, undefined);
    })
    .catch((e: unknown) => {
      if (o.current()) showErrorScreen(battle, 'The board could not start', e instanceof Error ? e.message : String(e));
    });
}
