import { SNAPBACK_COST, SNAPBACK_ENABLED, SNAPBACK_RECOVERY_TICKS, snapbackAllowed } from '../../../data/arcade-snapback';
import { now } from '../../clock';
import type { EventSink } from '../../events';
import { ARCADE_E, ArcadeE, EntityFlag, TEAM_STRIDE, TeamField } from '../../state';
import type { SimWorld } from '../../world';
import { performSwap, tagTargets, teamMembers } from '../swap';
import { meterOf, spendMeter } from './meter';
import { inSuper, isInvulnerable } from './stun';

/** The team's active hero: alive, not dead, not benched; -1 once wiped. */
function activeOf(world: SimWorld, team: number): number {
  const s = world.state;
  for (const id of teamMembers(world, team)) {
    if (((s.flags[id] ?? 0) & (EntityFlag.dead | EntityFlag.benched)) === 0) return id;
  }
  return -1;
}

/**
 * Snapback (data/arcade-snapback.ts, idea `mvc-snapback`): `attackerTeam` spends SNAPBACK_COST meter and forces the other
 * team's active hero to the bench through the Tag path (`performSwap`: the first living bench hero enters with the tag
 * entrance). The victim's tag cooldown is not booked (the previous value is restored), and the attacker's active hero is
 * locked SNAPBACK_RECOVERY_TICKS (`supportCastUntil`, so `isFree` is false). Dark: nothing calls it yet and `enabled`
 * defaults to the flag, so it is a no-op (returns false) while SNAPBACK_ENABLED is false. Returns true when it fired.
 */
export function forceSnapback(
  world: SimWorld,
  sink: EventSink,
  attackerTeam: number,
  enabled: boolean = SNAPBACK_ENABLED,
): boolean {
  if (!enabled) return false;
  const s = world.state;
  const victimTeam = 1 - attackerTeam;
  const victim = activeOf(world, victimTeam);
  const attacker = activeOf(world, attackerTeam);
  if (victim < 0 || attacker < 0) return false;
  const target = tagTargets(world, victimTeam, victim)[0];
  const ok = snapbackAllowed({
    meter: meterOf(s, attackerTeam),
    victimInSuper: inSuper(s, victim),
    victimInvuln: isInvulnerable(s, victim),
    victimHasLivingBench: target !== undefined,
  });
  if (!ok || target === undefined) return false;
  spendMeter(s, sink, attacker, attackerTeam, SNAPBACK_COST);
  const cdIdx = victimTeam * TEAM_STRIDE + TeamField.swapCooldownUntil;
  const cooldown = s.teams[cdIdx] ?? 0;
  performSwap(world, sink, victimTeam, victim, target);
  s.teams[cdIdx] = cooldown;
  s.arcade[attacker * ARCADE_E + ArcadeE.supportCastUntil] = now(s) + SNAPBACK_RECOVERY_TICKS;
  return true;
}
