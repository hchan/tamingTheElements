import { RUN_BREAK_HOLD_TICKS, RUN_INVULN_TICKS, RunEnd } from '../../../data/arcade';
import { now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ArcadeE, ArcadeT, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { pending, Press, pressAge, usePress } from './buffer';
import { endRun, isRunning, runBreakOn, runCooldownTicks, runsAway, runTicks } from './run-move';
import { isRooted } from './snag';
import { canActButStun, isStunned } from './stun';

/** A stun that Run may break: flag experimentalRunStunBreak, `id` hit-stunned and no foe's Super running. */
function breakableStun(s: SimState, team: number, id: number): boolean {
  return runBreakOn(s) && isStunned(s, id) && (s.arcade[ARCADE_TEAM_BASE + (1 - team) * ARCADE_T + ArcadeT.superState] ?? 0) === 0;
}

/** What a run start needs besides its press and no hit-stun: a foe, Run ready, `id` otherwise able to act and not rooted. */
function mayStart(world: SimWorld, team: number, id: number): boolean {
  const s = world.state;
  return controlledId(world, 1 - team) >= 0 && now(s) >= (s.arcade[id * ARCADE_E + ArcadeE.runReadyAt] ?? 0) &&
    canActButStun(world, id) && !isRooted(s, id);
}

/**
 * Whether a Run pressed now would break `id`'s stun: `startRun`'s own test, also the view's read-out. Only for a team's
 * controlled hero that is not running (a running hero's press stops the run). Pure: it writes nothing.
 */
export function runBreakReady(world: SimWorld, id: number): boolean {
  const s = world.state;
  const team = s.team[id] ?? 0;
  return breakableStun(s, team, id) && !isRunning(s, id) && controlledId(world, team) === id && mayStart(world, team, id);
}

/**
 * Starts or stops `team`'s run (FUN-DESIGN 2.29) on a pending run press, for the controlled hero. While running, a press
 * stops the run. A direction that rose on or after the press wins (nothing starts). Otherwise it starts when there is a
 * foe, the hero is ready, can act (not frozen, stunned, guarding...) and is not rooted; else the press stays buffered.
 * A start sets `runUntil` to now + `runTicks` and a provisional `runReadyAt` (`runCooldownTicks` after that end, for the
 * HUD; `endRun` counts the real one), a Run Away also sets `invulnUntil` to max(current, now + RUN_INVULN_TICKS), clears `dirRise` and emits `runStarted {away, until, broke}` (`broke`: 1 when this start ended a stun). Called by the `input` slot on
 * unfrozen ticks; movement (arcade/run-move.ts `runTick`) ends it and steps it.
 *
 * Flag experimentalRunStunBreak: a press made after the hit (age 0, so one made during the hit-stop counts) also starts
 * the run of a stunned hero and ends the stun (`stunUntil` = now; `expireStuns` reports it next tick), unless the foe's
 * Super is running or the run would be refused for another reason; a Super's stun keeps the run on cooldown
 * (`holdRunThroughStun`). That start skips the direction rule and grants no invulnerability, and no press stops a run
 * in its first RUN_BREAK_HOLD_TICKS (players mash Run while stunned).
 */
export function startRun(world: SimWorld, sink: EventSink, team: number): void {
  const s = world.state;
  const id = controlledId(world, team);
  if (id < 0 || !pending(s, team, Press.run)) return;
  const e = id * ARCADE_E;
  const t = ARCADE_TEAM_BASE + team * ARCADE_T;
  const g = now(s);
  if (isRunning(s, id)) {
    usePress(s, team, Press.run);
    const age = g - ((s.arcade[e + ArcadeE.runUntil] ?? 0) - runTicks(s));
    if (!runBreakOn(s) || age >= RUN_BREAK_HOLD_TICKS) endRun(s, sink, id, RunEnd.broken);
    return;
  }
  const breaking = pressAge(s, team, Press.run) === 0 && breakableStun(s, team, id);
  if (!breaking && (s.arcade[t + ArcadeT.dirRise] ?? 0) >= (s.arcade[t + ArcadeT.pressTick + Press.run] ?? 0)) {
    usePress(s, team, Press.run);
    return;
  }
  if (breaking ? !runBreakReady(world, id) : isStunned(s, id) || !mayStart(world, team, id)) return;
  if (breaking) s.arcade[e + ArcadeE.stunUntil] = g;
  const until = g + runTicks(s);
  s.arcade[t + ArcadeT.dirRise] = 0;
  s.arcade[e + ArcadeE.runUntil] = until;
  s.arcade[e + ArcadeE.runReadyAt] = until + runCooldownTicks(s);
  usePress(s, team, Press.run);
  const away = runsAway(s, id);
  if (away && !breaking) s.arcade[e + ArcadeE.invulnUntil] = Math.max(s.arcade[e + ArcadeE.invulnUntil] ?? 0, g + RUN_INVULN_TICKS);
  sink.emit(id, SimEventKind.runStarted, { away: away ? 1 : 0, until, broke: breaking ? 1 : 0 });
}
