import { Cmd, type RenderView } from '@core/index';
import { tagNotReady, type Announcer } from '../a11y/announcer';

/** The early-tag line, apart from arena-feeds so the online step can use it without loading Phaser. */

const TAG_BITS = Cmd.swap1 | Cmd.swap2;

/**
 * 2v2: a Tag press while the bench cooldown runs gets a live-region "Tag ready in N seconds." (the sim ignores it). `delay`
 * is the online input delay: the press reaches the sim that many ticks from now, so the cooldown has that much longer to run.
 */
export function announceEarlyTag(announcer: Announcer | undefined, view: RenderView | undefined, cmd: number, side: 0 | 1 = 0, delay = 0): void {
  if ((cmd & TAG_BITS) === 0) return;
  const bar = view?.actionBar(side);
  if (!bar || bar.swaps.length === 0) return;
  const line = tagNotReady(bar.swapReadyTick - bar.tick - delay);
  if (line) announcer?.say(line);
}
