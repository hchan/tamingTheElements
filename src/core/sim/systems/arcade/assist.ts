import { ASSIST_ENABLED, ASSIST_TABLE, type AssistRow } from '../../../data/arcade-assist';
import { isFrozen, now } from '../../clock';
import { EntityFlag } from '../../state';
import type { SimWorld } from '../../world';
import { tagTargets, teamMembers } from '../swap';
import { isFree } from './stun';

/**
 * Who may call an assist (docs/FUN-DESIGN.md 2.31, idea `mvc-assists-and-tag`): `team`'s active hero is free (`isFree`), no
 * super freeze holds the clock (`isFrozen`; hit-stop does not block), a living benched hero exists (`tagTargets`; the
 * active hero is the one in play, so a benched hero is never the one entering), and `now >= cooldownReadyAt`. The cooldown is an
 * argument because the dark `AssistT.readyAt` slot (flag yAssist) is not read here yet. Dark: nothing calls it and `enabled` defaults to ASSIST_ENABLED
 * (false), so it returns false. Pure: reads state only.
 */
export function assistCallAllowed(
  world: SimWorld,
  team: number,
  cooldownReadyAt: number,
  enabled: boolean = ASSIST_ENABLED,
): boolean {
  if (!enabled) return false;
  const s = world.state;
  if (isFrozen(s) || now(s) < cooldownReadyAt) return false;
  const active = teamMembers(world, team).find((id) => ((s.flags[id] ?? 0) & (EntityFlag.dead | EntityFlag.benched)) === 0);
  if (active === undefined || !isFree(s, active)) return false;
  return tagTargets(world, team, active).length > 0;
}

/** The ASSIST_TABLE row for a hero key (e.g. 'pax'), or undefined when the hero has none. */
export function assistRowFor(heroKey: string): AssistRow | undefined {
  return ASSIST_TABLE.find((r) => r.hero === heroKey);
}
