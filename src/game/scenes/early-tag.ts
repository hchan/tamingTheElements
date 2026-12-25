import { Cmd, type RenderView } from '@core/index';
import { tagNotReady, type Announcement, type Announcer } from '../a11y/announcer';
import { playerName } from '../platform/local-side';

/** The early-tag line, apart from arena-feeds so the online step can use it without loading Phaser. */

const TAG_BITS = Cmd.swap1 | Cmd.swap2;

/**
 * 2v2: a Tag press while the bench cooldown runs gets a live-region "Tag ready in N seconds." (the sim ignores it). `delay`
 * is the online input delay: the press reaches the sim that many ticks from now, so the cooldown has that much longer to run.
 */
export function announceEarlyTag(announcer: Announcer | undefined, view: RenderView | undefined, cmd: number, side: 0 | 1 = 0, delay = 0): void {
  const line = earlyTagLine(view, cmd, side, delay);
  if (line) announcer?.say(line);
}

function earlyTagLine(view: RenderView | undefined, cmd: number, side: 0 | 1, delay: number): Announcement | undefined {
  if ((cmd & TAG_BITS) === 0) return undefined;
  const bar = view?.actionBar(side);
  if (!bar || bar.swaps.length === 0) return undefined;
  return tagNotReady(bar.swapReadyTick - bar.tick - delay);
}

/** This tick's presses (`final`, by team): the local side's line, or with two players each one's own line, named. */
export function announceEarlyTags(announcer: Announcer | undefined, view: RenderView | undefined, final: readonly number[], side: 0 | 1, localTwo: boolean): void {
  if (!localTwo) {
    announceEarlyTag(announcer, view, final[side] ?? 0, side);
    return;
  }
  for (const team of [0, 1] as const) {
    const line = earlyTagLine(view, final[team] ?? 0, team, 0);
    if (line) announcer?.say({ ...line, key: `${line.key}${String(team + 1)}`, text: `${playerName(team)}: ${line.text}` });
  }
}
