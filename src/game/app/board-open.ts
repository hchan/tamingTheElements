import { el } from '@ui/dom';
import { showErrorScreen, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { destroyGame, type GameHandle } from './game-handle';

/** Starts the Board scene in a fresh `#game` host inside `battle` (lazy Phaser chunk) and returns the game for teardown. It resumes a saved unfinished game unless `fresh`. */
export async function openBoard(battle: HTMLElement, seed: number, fresh = false): Promise<GameHandle> {
  const [{ createGame }, { openBoardRun }] = await Promise.all([import('../boot/phaser-config'), import('./board-save')]);
  const host = el('div');
  host.id = 'game';
  battle.replaceChildren(host);
  return createGame(host, false, false, openBoardRun(seed, fresh));
}

/** Shows the Board in `battle`: a no-WebGL or load failure gets the usual error screen; a result for a screen already left is torn down. */
export function launchBoard(battle: HTMLElement, seed: number, o: { readonly forceNoWebgl: boolean; readonly fresh?: boolean; readonly current: () => boolean; readonly onGame: (g: GameHandle) => void }): void {
  if (!detectWebgl(o.forceNoWebgl)) {
    showWebglError(battle);
    return;
  }
  openBoard(battle, seed, o.fresh)
    .then((g) => {
      if (o.current()) o.onGame(g);
      else destroyGame(g, undefined);
    })
    .catch((e: unknown) => {
      if (o.current()) showErrorScreen(battle, 'The board could not start', e instanceof Error ? e.message : String(e));
    });
}
