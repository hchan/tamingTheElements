import { el } from '@ui/dom';
import { focusHeading } from '@ui/keyboard';
import { screenBackdrop } from '@ui/screens/screen-backdrop';
import { menuLink, showCrashScreen, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { retryLoad } from '../platform/retry-load';
import type { GameHandle } from './game-handle';
import type { ArcadeAiLevel } from './arcade-pick';

/**
 * Starts the Board scene in a fresh `#game` host inside `battle` (lazy Phaser chunk) and returns the game for teardown. It resumes
 * a saved unfinished game unless `fresh`; `level` is for a new game, a resumed one keeps its own. `current` is asked once the
 * chunks have arrived: a screen left while they loaded gets no game, and its saved game is not read.
 */
export async function openBoard(battle: HTMLElement, seed: number, fresh = false, level?: ArcadeAiLevel, current: () => boolean = () => true): Promise<GameHandle | undefined> {
  const [{ createGame }, { openBoardRun }] = await Promise.all([retryLoad(() => import('../boot/phaser-config')), retryLoad(() => import('./board-save'))]);
  if (!current()) return undefined;
  const host = el('div');
  host.id = 'game';
  // A mouse has nothing else to leave by: the Board itself is worked by keyboard or pad. The fight runner puts it away.
  const back = menuLink();
  back.dataset['boardBack'] = '';
  back.style.cssText = 'position:fixed;bottom:12px;right:12px;z-index:6';
  host.append(back);
  battle.replaceChildren(host);
  const run = openBoardRun(seed, fresh);
  return createGame(host, false, false, run.resumed || !level ? run : { ...run, level });
}

/** The wait for the Board's code, said as a fight's is: `loading-back.ts` adds the way back to this heading. */
function showLoading(battle: HTMLElement): void {
  const heading = el('h1', 'heading', 'Loading...');
  screenBackdrop(heading, 'loading');
  battle.append(heading);
  focusHeading(battle);
}

/** Shows the Board in `battle`: a no-WebGL or load failure gets the usual error screen; a screen already left gets nothing. */
export function launchBoard(battle: HTMLElement, seed: number, o: { readonly forceNoWebgl: boolean; readonly fresh?: boolean; readonly level?: ArcadeAiLevel; readonly current: () => boolean; readonly onGame: (g: GameHandle) => void }): void {
  if (!detectWebgl(o.forceNoWebgl)) {
    showWebglError(battle);
    return;
  }
  showLoading(battle);
  openBoard(battle, seed, o.fresh, o.level, o.current)
    .then((g) => {
      if (g) o.onGame(g);
    })
    .catch((e: unknown) => {
      if (o.current()) showCrashScreen(battle, 'The board could not start', e);
    });
}
