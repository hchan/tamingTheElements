import { CHIME_RING2_PM, TRAP_BOX_PX, TRAP_TRIGGER_PX } from '../../data/arcade';
import type { Aabb } from '../../math/aabb';
import { Cmd, type Command } from '../../sim/commands';
import type { TrapView } from '../agent';
import { AI_NORMAL, type ArcadeAiLevel } from './arcade-ai-knobs';

/**
 * Resonance Chime ring-2 escape (DARK: ideas/brainstorm/signature-slot3-echo.md, slice echo-chime-ai-ring2-escape). Flag on: while a foe's
 * chime waits on its second ring (`TrapView.ringIn` set), Normal and Hard AI step out of the larger ring square (`CHIME_RING2_PM`) when
 * the exit fits in the ticks left at ARCADE_AI_CHIME_STEP_PX per tick, else guard. Pure, no draw, no memory. Estimate constants.
 */
export const ARCADE_AI_CHIME_ESCAPE_ON = false;
export const ARCADE_AI_CHIME_STEP_PX = 3;

/** Half the side of the ring-2 trigger square, as the sim computes it. */
export const CHIME_RING2_HALF_PX = Math.trunc(((TRAP_BOX_PX + 2 * TRAP_TRIGGER_PX) * CHIME_RING2_PM) / 1000) / 2;

/** The chime ring-2 escape command for a free fighter `self` inside a foe chime's ring square, or undefined to leave `cmd` alone. */
export function chimeEscape(
  level: ArcadeAiLevel, self: Aabb, traps: readonly TrapView[], pf: Aabb, on: boolean = ARCADE_AI_CHIME_ESCAPE_ON,
): Command | undefined {
  if (!on || level < AI_NORMAL) return undefined;
  for (const t of traps) {
    if (t.own || t.ringIn === undefined) continue;
    const cx = t.x + TRAP_BOX_PX / 2;
    const cy = t.y + TRAP_BOX_PX / 2;
    const h = CHIME_RING2_HALF_PX;
    if (!(self.x < cx + h && cx - h < self.x + self.w && self.y < cy + h && cy - h < self.y + self.h)) continue;
    const reach = t.ringIn * ARCADE_AI_CHIME_STEP_PX;
    // Distance to clear the square in each direction (+1 px past the edge), and whether that stays on the field.
    const opts: [number, Command, boolean][] = [
      [cx + h - self.x + 1, Cmd.right, self.x + (cx + h - self.x + 1) + self.w <= pf.x + pf.w],
      [self.x + self.w - (cx - h) + 1, Cmd.left, self.x - (self.x + self.w - (cx - h) + 1) >= pf.x],
      [cy + h - self.y + 1, Cmd.down, self.y + (cy + h - self.y + 1) + self.h <= pf.y + pf.h],
      [self.y + self.h - (cy - h) + 1, Cmd.up, self.y - (self.y + self.h - (cy - h) + 1) >= pf.y],
    ];
    let best: Command | undefined;
    let bestD = Infinity;
    for (const [d, bit, ok] of opts) if (ok && d <= reach && d < bestD) { best = bit; bestD = d; }
    return best ?? Cmd.guard;
  }
  return undefined;
}
