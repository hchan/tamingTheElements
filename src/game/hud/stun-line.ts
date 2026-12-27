import type { ArcadeBar } from './action-bar';
import { stunSecs } from './stun-secs';

/**
 * "Why can't I act" line above the action bar (QA r119 N2, N3). Render only: it reads the same `ArcadeBar` flags that
 * shade the Tag and Run tiles. Words, never colour alone. Undefined when nothing blocks the active hero.
 */
export function stunLine(bar: ArcadeBar | undefined, hasTag = true): string | undefined {
  if (bar === undefined) return undefined;
  const tagStun = hasTag && bar.swapBlock?.startsWith('STUN') === true;
  if (!tagStun && bar.runBlock !== 'stunned') return bar.runBlock === 'rooted' ? "Rooted: can't run" : undefined;
  const ticks = bar.stunTicks ?? 0;
  const secs = Number.isFinite(ticks) && ticks > 0 ? ` ${stunSecs(ticks)}` : '';
  if (bar.runBreak === true) return tagStun ? `Stunned${secs}: tag locked, Run breaks free` : `Stunned${secs}: Run breaks free`;
  return tagStun ? `Stunned${secs}: tag and actions locked` : `Stunned${secs}: actions locked`;
}
