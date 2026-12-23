import {
  DELAYED_HYPER_ENABLED, delayedHyperAllowed, type DelayedHyperContext,
} from '../../../data/arcade-delayed-hyper';
import { isFrozen, now } from '../../clock';
import { ARCADE_T, ARCADE_TEAM_BASE, ASSIST_T, ASSIST_TEAM_BASE, ArcadeT, AssistPhase, AssistT } from '../../state';
import type { SimWorld } from '../../world';
import { teamMembers, tagTargets } from '../swap';
import { CHORD_FLAG, Press, pending, pressAge } from './buffer';
import { meterOf } from './meter';

const teamBase = (team: number): number => ARCADE_TEAM_BASE + team * ARCADE_T;

/** The team's live super effect entity, or -1 (`ArcadeT.superState` holds the id + 1). */
function liveSuper(world: SimWorld, team: number): number {
  return (world.state.arcade[teamBase(team) + ArcadeT.superState] ?? 0) - 1;
}

/**
 * The hero a chain from `caster` brings in (design D5): the next living teammate in CYCLIC roster order after `caster`, so 3v3 goes
 * A to B to C then B to C to A, and 2v2 goes A to B to A. -1 for a solo hero or when no teammate lives.
 */
export function chainTarget(world: SimWorld, team: number, caster: number): number {
  const living = new Set(tagTargets(world, team, caster));
  const roster = teamMembers(world, team);
  const at = roster.indexOf(caster);
  if (at < 0) return -1;
  for (let i = 1; i < roster.length; i++) {
    const id = roster[(at + i) % roster.length] ?? -1;
    if (living.has(id)) return id;
  }
  return -1;
}

/**
 * True when `team` holds a fresh Super press for a chain (D3): the press is pending (a rising edge not yet used, so a held button
 * never counts), did not come from a primary plus secondary chord, and was made no earlier than the current link's start. Pure.
 */
export function chainPressReady(world: SimWorld, team: number): boolean {
  const s = world.state;
  const fx = liveSuper(world, team);
  if (fx < 0 || !pending(s, team, Press.super)) return false;
  if (((s.arcade[teamBase(team) + ArcadeT.pressUsed] ?? 0) & CHORD_FLAG) !== 0) return false;
  return pressAge(s, team, Press.super) <= now(s) - (s.spawnTick[fx] ?? 0);
}

/**
 * Builds the delayed-hyper context (data/arcade-delayed-hyper.ts) for `team` from world state. The link start is read from the live
 * super effect (`spawnTick` = start + 1), so no SimState field is needed (D10). Dark: nothing in the sim pipeline calls this.
 */
export function delayedHyperContextOf(world: SimWorld, team: number): DelayedHyperContext {
  const s = world.state;
  const fx = liveSuper(world, team);
  const caster = fx >= 0 ? (s.owner[fx] ?? -1) : -1;
  return {
    meter: meterOf(s, team),
    superActive: fx >= 0,
    // A frozen tick never counts: the next link waits in the buffer (D4).
    ticksSinceLinkStart: fx >= 0 && !isFrozen(s) ? now(s) - (s.spawnTick[fx] ?? 0) : -1,
    hasLivingBench: caster >= 0 && chainTarget(world, team, caster) >= 0,
    // An assist of this team is on screen (R10, Tag rule 6): read as swap.ts does; false without the assist block (flag yAssist off).
    duringAssist: s.assist.length > 0 && (s.assist[ASSIST_TEAM_BASE + team * ASSIST_T + AssistT.phase] ?? 0) !== AssistPhase.none,
  };
}

/** True when `team` may chain a delayed hyper now. Dark: `enabled` defaults to the flag, so false while it is off. */
export function delayedHyperReady(world: SimWorld, team: number, enabled: boolean = DELAYED_HYPER_ENABLED): boolean {
  if (!enabled) return false;
  return delayedHyperAllowed(delayedHyperContextOf(world, team));
}
