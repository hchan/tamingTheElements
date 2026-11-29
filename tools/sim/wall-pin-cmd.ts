// Which command bits make `wallHoldStep` (src/core/agents/scripted-ai/arcade-movement.ts) return `cmd` unchanged, so a hero can
// walk into a pinned foe's wall gap without the hold seeing it. Used by `wall-pin-probe.ts` to tally the AI's command on
// overlapping-at-the-wall ticks (ideas/brainstorm/wall-hold-ouroth-vortigal-pax-echo.md).
import { Cmd } from '../../src/core/sim/commands';

/** The bits wallHoldStep skips (dash, guard, super, charge, trap), in a fixed order. */
export const WALL_HOLD_BYPASS_BITS = [
  ['dash', Cmd.dash],
  ['guard', Cmd.guard],
  ['super', Cmd.super],
  ['charge', Cmd.charge],
  ['trap', Cmd.trap],
] as const;

/** Name of the first bypass bit set in `cmd`, or 'none' when the hold sees the command. */
export function wallHoldBypass(cmd: number): string {
  for (const [name, bit] of WALL_HOLD_BYPASS_BITS) if ((cmd & bit) !== 0) return name;
  return 'none';
}
