import { Cmd, hasCmd, type Command } from '../../commands';
import { isArcade } from '../../clock';
import { freeEntity } from '../../alloc';
import { EntityFlag, EntityKind, MAX_ENTITIES } from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { releaseCount } from '../ability-info';
import { ALL_ABILITIES } from '../../../data/abilities-all';

/**
 * Firebird abort (slice of archon-special-piece-behaviours), built DARK: while false nothing changes and goldens stay.
 * With it on, a Guard press during a melee wind-up cancels the swing if it has not hit yet (the swing is removed and the
 * caster can move again). The cooldown stays spent. Arcade only; no state slot.
 */
export const CAST_ABORT_ENABLED = false;

/**
 * Cancels `team`'s unhit melee swings that freeze the caster (a wind-up) when `cmd` holds Guard. Returns how many were
 * cancelled. `enabled` is the test seam, defaulting to CAST_ABORT_ENABLED.
 */
export function abortSwings(world: SimWorld, team: number, cmd: Command, enabled: boolean = CAST_ABORT_ENABLED): number {
  const s = world.state;
  if (!enabled || !isArcade(s) || !hasCmd(cmd, Cmd.guard)) return 0;
  const caster = controlledId(world, team);
  if (caster < 0) return 0;
  let n = 0;
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (((s.flags[id] ?? 0) & EntityFlag.alive) === 0 || s.kind[id] !== EntityKind.melee) continue;
    if (s.owner[id] !== caster || (s.hitMask[id] ?? 0) !== 0) continue;
    if ((ALL_ABILITIES[s.defId[id] ?? 0]?.delayAfterAttackTicks ?? 0) === 0) continue;
    releaseCount(s, caster, s.defId[id] ?? 0);
    freeEntity(s, id);
    n++;
  }
  if (n > 0) s.flags[caster] = (s.flags[caster] ?? 0) & ~EntityFlag.frozen;
  return n;
}
