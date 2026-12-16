import { AssistEnd, BUFFER_TICKS } from '../../../data/arcade';
import {
  ASSIST_COOLDOWN_TICKS,
  ASSIST_ENABLED,
  ASSIST_ENTRY_TICKS,
  ASSIST_TABLE,
  type AssistRow,
} from '../../../data/arcade-assist';
import { inFight, isFrozen, now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ASSIST_E, ASSIST_T, ASSIST_TEAM_BASE, AssistE, AssistPhase, AssistT, EntityFlag, TEAM_COUNT } from '../../state';
import type { SimWorld } from '../../world';
import { tagTargets, teamMembers } from '../swap';
import { isFree } from './stun';

/**
 * Who may call an assist (docs/FUN-DESIGN.md 2.31, idea `mvc-assists-and-tag`): `team`'s active hero is free (`isFree`), no
 * super freeze holds the clock (`isFrozen`; hit-stop does not block), a living benched hero exists (`tagTargets`; the
 * active hero is the one in play, so a benched hero is never the one entering), and `now >= cooldownReadyAt`. The cooldown is an
 * argument (`assistStep` passes `AssistT.readyAt`). `enabled` defaults to ASSIST_ENABLED (false); `assistStep` passes true, since
 * it runs only with the flag yAssist. Pure: reads state only.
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

/** Index of `team`'s AssistT field `f` in `SimState.assist`. */
const teamAt = (team: number, f: number): number => ASSIST_TEAM_BASE + team * ASSIST_T + f;

/** `team`'s assist press is pending: pressed BUFFER_TICKS or fewer game ticks ago (the buffer's age rule, arcade/buffer.ts). */
function assistPending(world: SimWorld, team: number): boolean {
  const s = world.state;
  const at = s.assist[teamAt(team, AssistT.pressTick)] ?? 0;
  if (at === 0) return false;
  const age = now(s) - (at - 1);
  return age >= 0 && age <= BUFFER_TICKS;
}

/**
 * Stub phase end until the cast slice (S8): `entering` ends at `phaseUntil`, the phase returns to none and `assistEnded`
 * (reason left) is emitted, so a finished call never blocks tags (`SwapBlock.assisting`).
 */
function endAssistPhase(world: SimWorld, sink: EventSink, team: number): void {
  const a = world.state.assist;
  if ((a[teamAt(team, AssistT.phase)] ?? 0) !== AssistPhase.entering) return;
  if (now(world.state) < (a[teamAt(team, AssistT.phaseUntil)] ?? 0)) return;
  const assistant = (a[teamAt(team, AssistT.assistant)] ?? 0) - 1;
  a[teamAt(team, AssistT.phase)] = AssistPhase.none;
  a[teamAt(team, AssistT.phaseUntil)] = 0;
  a[teamAt(team, AssistT.assistant)] = 0;
  sink.emit(assistant, SimEventKind.assistEnded, { team, assistant, reason: AssistEnd.left });
}

/**
 * Assist calls (FUN-DESIGN 2.31; flag yAssist, Arcade only, no-op without the assist block). Runs in the `swap` slot after
 * the tags; `tagged` has bit `team` set for a team that tagged this tick, and that tag wins: the team's press is cleared.
 * A pending press (BUFFER_TICKS) calls when the round is in its fight phase, no assist phase runs and `assistCallAllowed`
 * holds for `AssistT.readyAt`: the press is used, the cooldown is booked (now + ASSIST_COOLDOWN_TICKS), the first living
 * bench hero becomes the assistant (entering for ASSIST_ENTRY_TICKS) and `assistCalled` is emitted. A refused press books
 * nothing and stays pending until it ages out.
 */
export function assistStep(world: SimWorld, sink: EventSink, tagged: number): void {
  const s = world.state;
  const a = s.assist;
  if (a.length === 0) return;
  for (let team = 0; team < TEAM_COUNT; team++) {
    endAssistPhase(world, sink, team);
    if ((tagged & (1 << team)) !== 0) {
      a[teamAt(team, AssistT.pressTick)] = 0;
      continue;
    }
    // teamMembers and tagTargets allocate, so they run only while a press is pending.
    if (!assistPending(world, team) || !inFight(s)) continue;
    if ((a[teamAt(team, AssistT.phase)] ?? 0) !== AssistPhase.none) continue;
    if (!assistCallAllowed(world, team, a[teamAt(team, AssistT.readyAt)] ?? 0, true)) continue;
    const active = teamMembers(world, team).find((id) => ((s.flags[id] ?? 0) & (EntityFlag.dead | EntityFlag.benched)) === 0);
    const assistant = active === undefined ? undefined : tagTargets(world, team, active)[0];
    if (assistant === undefined) continue;
    const g = now(s);
    a[teamAt(team, AssistT.pressTick)] = 0;
    a[teamAt(team, AssistT.readyAt)] = g + ASSIST_COOLDOWN_TICKS;
    a[teamAt(team, AssistT.assistant)] = assistant + 1;
    a[teamAt(team, AssistT.phase)] = AssistPhase.entering;
    a[teamAt(team, AssistT.phaseUntil)] = g + ASSIST_ENTRY_TICKS;
    const variant = a[assistant * ASSIST_E + AssistE.variant] ?? 0;
    sink.emit(assistant, SimEventKind.assistCalled, { team, assistant, variant });
  }
}
