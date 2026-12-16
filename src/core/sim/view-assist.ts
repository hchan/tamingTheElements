import { now } from './clock';
import { ASSIST_T, ASSIST_TEAM_BASE, AssistT, TEAM_COUNT, type SimState } from './state';

/**
 * Read-only view of the assist block (FUN-DESIGN 2.31b; view only, nothing here is sim state, no SIM_VERSION).
 * One entry per team; the shared empty array when the block is absent (no Arcade or no yAssist).
 */
export interface AssistTeamView {
  /** AssistPhase value: none, entering or staying. */
  phase: number;
  /** Game ticks until a call is allowed again; 0 = ready. */
  readyIn: number;
  /** Assistant entity id, or -1 when none. */
  assistant: number;
  /** A call press is stored (pressTick set). */
  pressPending: boolean;
}

const NONE: readonly AssistTeamView[] = Object.freeze([]);

/** Per-team assist view, indexed by team. Empty (no entries) when `s.assist.length === 0`. Never mutates `s`. */
export function assistView(s: SimState): readonly AssistTeamView[] {
  if (s.assist.length === 0) return NONE;
  const g = now(s);
  const out: AssistTeamView[] = [];
  for (let team = 0; team < TEAM_COUNT; team++) {
    const base = ASSIST_TEAM_BASE + team * ASSIST_T;
    out.push({
      phase: s.assist[base + AssistT.phase] ?? 0,
      readyIn: Math.max(0, (s.assist[base + AssistT.readyAt] ?? 0) - g),
      assistant: (s.assist[base + AssistT.assistant] ?? 0) - 1,
      pressPending: (s.assist[base + AssistT.pressTick] ?? 0) !== 0,
    });
  }
  return out;
}
