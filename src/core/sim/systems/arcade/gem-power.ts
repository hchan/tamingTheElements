import { GEM_TAILWIND_PM, GemAir } from '../../../data/gems';
import { GEM_T, GEM_TEAM_BASE, GemT, type SimState } from '../../state';
import { kindOf, stageOf } from './terrain';

/** Index of team `team`'s gem slot `f` (`GemT`). */
export const gemTeamIdx = (team: number, f: number): number => GEM_TEAM_BASE + team * GEM_T + f;

/**
 * True when fighter `id` (a character) is under power `kind` (0..2) of `element` (stage kind 1..4): the gem block exists
 * (`GEMS_ON`), the stage is of that element and so is the fighter. Pure reads, so movement and hit code may import it.
 */
export function gemPower(s: SimState, id: number, element: number, kind: number): boolean {
  if (s.gems.length === 0 || stageOf(s) !== element || kindOf(s, id) !== element) return false;
  return (s.gems[gemTeamIdx(s.team[id] ?? 0, GemT.active)] ?? 0) === kind + 1;
}

/** Tailwind (air power 1): walk speed permille of `id` (1250 under it, else 1000). Lives here so movement can import it without a cycle. */
export function gemSpeedPm(s: SimState, id: number): number {
  return gemPower(s, id, 4, GemAir.tailwind) ? GEM_TAILWIND_PM : 1000;
}
