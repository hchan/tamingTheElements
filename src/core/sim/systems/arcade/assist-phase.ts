import { AssistEnd } from '../../../data/arcade';
import { SimEventKind, type EventSink } from '../../events';
import { ASSIST_T, ASSIST_TEAM_BASE, AssistPhase, AssistT, TEAM_COUNT, type SimState } from '../../state';
import type { SimWorld } from '../../world';

/**
 * Assist phase helpers (dark, flag yAssist). Import-light on purpose (state and events only): `rest.ts` imports this, and
 * `rest.ts` is imported by `swap.ts`, which `assist.ts` imports.
 */

/** Index of `team`'s AssistT field `f` in `SimState.assist`. */
export const assistAt = (team: number, f: number): number => ASSIST_TEAM_BASE + team * ASSIST_T + f;

/** The entity id `team`'s running assist phase has on screen, or -1 (no assist block, or phase none). */
export function assistantOf(s: SimState, team: number): number {
  if (s.assist.length === 0 || (s.assist[assistAt(team, AssistT.phase)] ?? 0) === AssistPhase.none) return -1;
  return (s.assist[assistAt(team, AssistT.assistant)] ?? 0) - 1;
}

/** True while `id` is the assistant of a running assist phase of either team. */
export function isAssisting(s: SimState, id: number): boolean {
  if (s.assist.length === 0) return false;
  for (let team = 0; team < TEAM_COUNT; team++) if (assistantOf(s, team) === id) return true;
  return false;
}

/** Ends `team`'s running assist phase: clears the phase, its deadline and the assistant, emits `assistEnded` with `reason`. */
export function endAssist(s: SimState, sink: EventSink, team: number, reason: number): void {
  const assistant = assistantOf(s, team);
  s.assist[assistAt(team, AssistT.phase)] = AssistPhase.none;
  s.assist[assistAt(team, AssistT.phaseUntil)] = 0;
  s.assist[assistAt(team, AssistT.assistant)] = 0;
  sink.emit(assistant, SimEventKind.assistEnded, { team, assistant, reason });
}

/**
 * Round reset: a running phase ends (`assistEnded`, reason roundReset), then each team's AssistT block is zeroed (the
 * cooldown too); the per-entity variants stay. No-op without the assist block.
 */
export function resetAssists(world: SimWorld, sink: EventSink): void {
  const s = world.state;
  if (s.assist.length === 0) return;
  for (let team = 0; team < TEAM_COUNT; team++) {
    if (assistantOf(s, team) >= 0) endAssist(s, sink, team, AssistEnd.roundReset);
    s.assist.fill(0, assistAt(team, 0), assistAt(team, ASSIST_T));
  }
}
