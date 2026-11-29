import type { ArcadeBar } from './action-bar';
import { stunSecs } from './stun-secs';

/**
 * "Why can't I act" line above the action bar (QA r119 N2, N3). Render only: it reads the same `ArcadeBar` flags that
 * shade the Tag and Run tiles. Words, never colour alone. Undefined when nothing blocks the active hero.
 */
export function stunLine(bar: ArcadeBar | undefined, stunTicks = 0): string | undefined {
  if (bar === undefined) return undefined;
  const tagStun = bar.swapBlock?.startsWith('STUN') === true;
  if (!tagStun && bar.runBlock !== 'stunned') return bar.runBlock === 'rooted' ? "Rooted: can't run" : undefined;
  const secs = stunTicks > 0 ? ` ${stunSecs(stunTicks)}` : '';
  return tagStun ? `Stunned${secs}: tag and actions locked` : `Stunned${secs}: actions locked`;
}
