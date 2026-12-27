import { RUN_BREAK_HOLD_TICKS, RUN_INVULN_TICKS, RunEnd } from '../../../data/arcade';
import { now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ArcadeE, ArcadeT } from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { pending, Press, pressAge, usePress } from './buffer';
import { endRun, isRunning, runBreakOn, runCooldownTicks, runsAway, runTicks } from './run-move';
import { isRooted } from './snag';
import { canAct } from './stun';

/**
 * Starts or stops `team`'s run (FUN-DESIGN 2.29) on a pending run press, for the controlled hero. While running, a press
 * stops the run. A direction that rose on or after the press wins (nothing starts). Otherwise it starts when there is a
 * foe, the hero is ready, can act (not frozen, stunned, guarding...) and is not rooted; else the press stays buffered.
 * A start sets `runUntil` to now + `runTicks` and a provisional `runReadyAt` (`runCooldownTicks` after that end, for the
 * HUD; `endRun` counts the real one), a Run Away also sets `invulnUntil` to max(current, now + RUN_INVULN_TICKS), clears `dirRise` and emits `runStarted {away, until}`. Called by the `input` slot on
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
  const stunUntil = s.arcade[e + ArcadeE.stunUntil] ?? 0;
  const breaking = runBreakOn(s) && stunUntil > g && pressAge(s, team, Press.run) === 0 &&
    (s.arcade[ARCADE_TEAM_BASE + (1 - team) * ARCADE_T + ArcadeT.superState] ?? 0) === 0;
  if (!breaking && (s.arcade[t + ArcadeT.dirRise] ?? 0) >= (s.arcade[t + ArcadeT.pressTick + Press.run] ?? 0)) {
    usePress(s, team, Press.run);
    return;
  }
  if (breaking) s.arcade[e + ArcadeE.stunUntil] = g;
  if (controlledId(world, 1 - team) < 0 || g < (s.arcade[e + ArcadeE.runReadyAt] ?? 0) || !canAct(world, id) || isRooted(s, id)) {
    if (breaking) s.arcade[e + ArcadeE.stunUntil] = stunUntil;
    return;
  }
  const until = g + runTicks(s);
  s.arcade[t + ArcadeT.dirRise] = 0;
  s.arcade[e + ArcadeE.runUntil] = until;
  s.arcade[e + ArcadeE.runReadyAt] = until + runCooldownTicks(s);
  usePress(s, team, Press.run);
  const away = runsAway(s, id);
  if (away && !breaking) s.arcade[e + ArcadeE.invulnUntil] = Math.max(s.arcade[e + ArcadeE.invulnUntil] ?? 0, g + RUN_INVULN_TICKS);
  sink.emit(id, SimEventKind.runStarted, { away: away ? 1 : 0, until });
}
