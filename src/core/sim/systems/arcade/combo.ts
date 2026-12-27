import { Q4_ONE, SUPER_COMBO_LIFE_CAP_ON, SUPER_COMBO_LIFE_CAP_PM, SUPER_COMBO_LIFE_CAP_TEAM_PM } from '../../../data/arcade';
import { flagBit } from '../../../flags';
import { now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_T, ARCADE_TEAM_BASE, ArcadeT, EntityFlag, EntityKind, MAX_ENTITIES, TEAM_COUNT, World as W, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { SUPER_BULLET } from '../ability-info';
import { controlledId } from '../movement';
import { inSuper, inWeatherRecovery, isStunned } from './stun';

const teamBase = (team: number): number => ARCADE_TEAM_BASE + team * ARCADE_T;

/** Emits `comboEnded {team, hits, damage}` for `team`'s live combo and clears its counter. */
function endCombo(s: SimState, sink: EventSink, source: number, team: number): void {
  const b = teamBase(team);
  const a = s.arcade;
  sink.emit(source, SimEventKind.comboEnded, {
    team, hits: a[b + ArcadeT.comboHits] ?? 0, damage: (a[b + ArcadeT.comboDamageQ4] ?? 0) / Q4_ONE,
  });
  a[b + ArcadeT.comboHits] = 0;
  a[b + ArcadeT.comboDamageQ4] = 0;
  a[b + ArcadeT.comboStart] = 0;
}

/**
 * Counts a hit by `team` on `victim` (FUN-DESIGN 2.4) and returns its 1-based combo index. Call it before the hit's
 * stun: a hit on a stunned victim continues the combo, any other hit ends the live one (`comboEnded`) and starts at 1.
 */
export function comboHit(world: SimWorld, sink: EventSink, source: number, team: number, victim: number): number {
  const s = world.state;
  const b = teamBase(team);
  let hits = s.arcade[b + ArcadeT.comboHits] ?? 0;
  if (!isStunned(s, victim)) {
    if (hits > 0) endCombo(s, sink, source, team);
    hits = 0;
  }
  if (hits === 0) s.arcade[b + ArcadeT.comboStart] = now(s);
  s.arcade[b + ArcadeT.comboHits] = hits + 1;
  return hits + 1;
}

/** Adds a hit's (scaled) damage to `team`'s combo total, kept in Q4 so it stays an Int32. */
export function addComboDamage(s: SimState, team: number, amount: number): void {
  const i = teamBase(team) + ArcadeT.comboDamageQ4;
  s.arcade[i] = (s.arcade[i] ?? 0) + Math.round(amount * Q4_ONE);
}

const CAP_BIT = flagBit('zSuperComboCap');

/** True for a shot fired by a Super (Hailstorm icicles). Gem water shards share SUPER_BULLET but always carry an `expireTick`. */
export const isSuperShot = (s: SimState, source: number): boolean =>
  s.kind[source] === EntityKind.projectile && s.hitMask[source] === SUPER_BULLET && s.expireTick[source] === 0;

/** The limit in pm of the victim's max life: the team one when its team fields 2 or more heroes (KO'd and benched ones count). */
function superCapPm(s: SimState, victim: number): number {
  let heroes = 0;
  for (let id = 0; id < MAX_ENTITIES; id++) if (s.kind[id] === EntityKind.character && s.team[id] === s.team[victim]) heroes++;
  return heroes > 1 ? SUPER_COMBO_LIFE_CAP_TEAM_PM : SUPER_COMBO_LIFE_CAP_PM;
}

/**
 * Super combo life limit (FUN-DESIGN 2.4, dark: SUPER_COMBO_LIFE_CAP_ON or the sim flag zSuperComboCap): the damage an unguarded
 * hit of `amount` may still do. A Super hit (`sup`, or a Super's shot) takes at most what is left of `superCapPm` of
 * the victim's max life after the combo's damage so far, down to 0. Call it after `comboHit` and before `addComboDamage`: the
 * total is then 0 on a combo's first hit, so it never holds an ended combo's damage or another victim's.
 * A combo made only of one Super's own hits is not limited (the Super entity's `hp` counts the hits it landed, this one included).
 */
export function capSuperDamage(s: SimState, team: number, source: number, victim: number, combo: number, sup: boolean, amount: number): number {
  if (!SUPER_COMBO_LIFE_CAP_ON && ((s.world[W.flags] ?? 0) & CAP_BIT) === 0) return amount;
  if (!sup && !isSuperShot(s, source)) return amount;
  if (s.kind[source] === EntityKind.effect && combo <= (s.hp[source] ?? 0)) return amount;
  const capQ4 = Math.trunc(((s.maxHp[victim] ?? 0) * Q4_ONE * superCapPm(s, victim)) / 1000);
  const leftQ4 = Math.max(0, capQ4 - (s.arcade[teamBase(team) + ArcadeT.comboDamageQ4] ?? 0));
  return Math.min(amount, leftQ4 / Q4_ONE);
}

/**
 * True when the victim was in its own cast recovery (melee `delayAfterAttack`, the `frozen` flag in Arcade, or a
 * weather cast) or casting a super (it cannot act until `superEnded`).
 */
export function isCounterHit(s: SimState, victim: number): boolean {
  return ((s.flags[victim] ?? 0) & EntityFlag.frozen) !== 0 || inSuper(s, victim) || inWeatherRecovery(s, victim);
}

/** Ends every combo whose victim (the opposing team's controlled character) is no longer stunned. */
export function expireCombos(world: SimWorld, sink: EventSink): void {
  const s = world.state;
  for (let team = 0; team < TEAM_COUNT; team++) {
    if ((s.arcade[teamBase(team) + ArcadeT.comboHits] ?? 0) === 0) continue;
    const victim = controlledId(world, 1 - team);
    if (victim >= 0 && isStunned(s, victim)) continue;
    endCombo(s, sink, Math.max(victim, 0), team);
  }
}

/** Ends every live combo (the round reset, arcade/round.ts), so each combo still ends exactly once. */
export function endLiveCombos(world: SimWorld, sink: EventSink): void {
  const s = world.state;
  for (let team = 0; team < TEAM_COUNT; team++) {
    if ((s.arcade[teamBase(team) + ArcadeT.comboHits] ?? 0) !== 0) endCombo(s, sink, Math.max(controlledId(world, 1 - team), 0), team);
  }
}
