import { Cmd, hasCmd, type Command } from '../../commands';
import { isArcade, now } from '../../clock';
import { freeEntity } from '../../alloc';
import { EntityFlag, EntityKind, MAX_ENTITIES } from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { releaseCount, SUPER_BULLET } from '../ability-info';
import { ALL_ABILITIES } from '../../../data/abilities-all';
import { Press, pressAge } from './buffer';

/**
 * Guard feint (Firebird abort, slice of archon-special-piece-behaviours), live since SIM_VERSION 182. A fresh Guard press
 * cancels your own melee wind-up if it has not hit yet (the swing is removed and the caster can move again), or a shot you
 * have just fired. A held Guard cancels nothing. The cooldown stays spent. Arcade only; no state slot.
 */
export const CAST_ABORT_ENABLED = true;

/**
 * True when `team`'s Guard press began on this game tick: down now, and the input slot recorded its rising edge (the
 * buffer's `pressTick`; `prevCmd` already holds this tick's command). A held Guard is not fresh. A press during hit-stop
 * stays fresh on the first unfrozen tick, as the game clock stood still.
 */
const freshGuard = (world: SimWorld, team: number, cmd: Command): boolean =>
  hasCmd(cmd, Cmd.guard) && pressAge(world.state, team, Press.guard) === 0;

/**
 * Cancels `team`'s unhit melee swings that freeze the caster (a wind-up) on a fresh Guard press. Returns how many were
 * cancelled. `enabled` is the test seam, defaulting to CAST_ABORT_ENABLED.
 */
export function abortSwings(world: SimWorld, team: number, cmd: Command, enabled: boolean = CAST_ABORT_ENABLED): number {
  const s = world.state;
  if (!enabled || !isArcade(s) || !freshGuard(world, team, cmd)) return 0;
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

/**
 * Ticks after spawn during which a Guard press still removes the caster's own shot (the Firebird in-flight abort).
 * ESTIMATE, not measured: about 6 ticks (120 ms at 50 Hz); a design number to tune once the flag is evaluated.
 */
export const CAST_ABORT_SHOT_WINDOW_TICKS = 6;

/**
 * Removes `team`'s caster's own bullets still alive (a bullet that hit or left the arena is already freed, so alive
 * means not hit yet) at most CAST_ABORT_SHOT_WINDOW_TICKS after spawn on a fresh Guard press, releasing the active count
 * like `abortSwings` does. Super bullets never held a count (SUPER_BULLET), so they are left alone. Returns how many were
 * removed. `enabled` is the test seam, defaulting to CAST_ABORT_ENABLED.
 */
export function abortShots(world: SimWorld, team: number, cmd: Command, enabled: boolean = CAST_ABORT_ENABLED): number {
  const s = world.state;
  if (!enabled || !isArcade(s) || !freshGuard(world, team, cmd)) return 0;
  const caster = controlledId(world, team);
  if (caster < 0) return 0;
  const tick = now(s);
  let n = 0;
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (((s.flags[id] ?? 0) & EntityFlag.alive) === 0 || s.kind[id] !== EntityKind.projectile) continue;
    if (s.owner[id] !== caster || (s.hitMask[id] ?? 0) === SUPER_BULLET) continue;
    if (tick - (s.spawnTick[id] ?? 0) > CAST_ABORT_SHOT_WINDOW_TICKS) continue;
    releaseCount(s, caster, s.defId[id] ?? 0);
    freeEntity(s, id);
    n++;
  }
  return n;
}
