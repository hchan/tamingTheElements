/**
 * Starts loading the battle chunks (arcade setup + Phaser config) while the player reads the stage briefing, so the
 * "Loading..." interstitial between the briefing and the arena is short or absent (QA r120 N9). Memoised: every call
 * returns the same promise; a failed load is forgotten so the next call retries.
 */
import { retryLoad } from '../platform/retry-load';

type Loader = () => Promise<unknown>;
export type BattleModules = {
  arcadeSetup: typeof import('./arcade-setup');
  phaserConfig: typeof import('../boot/phaser-config');
};

let pending: Promise<BattleModules> | undefined;

export function preloadBattleModules(
  load: () => Promise<BattleModules> = () =>
    Promise.all([retryLoad(() => import('./arcade-setup')), retryLoad(() => import('../boot/phaser-config'))]).then(([arcadeSetup, phaserConfig]) => ({ arcadeSetup, phaserConfig })),
): Promise<BattleModules> {
  if (!pending) {
    const p = load();
    pending = p;
    p.catch(() => { if (pending === p) pending = undefined; });
  }
  return pending;
}

export function resetBattlePreload(): void {
  pending = undefined;
}

export type { Loader };
