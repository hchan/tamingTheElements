import { CHIME_RING2_PM, TRAP_BOX_PX, TRAP_TRIGGER_PX, TrapKind } from '../../data/arcade';
import { CHIME_OWNER, RESONANCE_CHIME_ENABLED, TRAP_PLACE_PX } from '../../data/arcade-traps';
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

/** Dark (AI usage rule for the Resonance Chime, signature-slot3-echo): Echo's AI plants the chime where a closing foe will step. */
export const ARCADE_AI_CHIME_ON = false;
/** Nearest and farthest foe centre distance (px, Chebyshev) that still plants: the chime lands TRAP_PLACE_PX ahead; the far edge adds its box and trigger margin. Estimate. */
export const ARCADE_AI_CHIME_MIN_PX = TRAP_PLACE_PX;
export const ARCADE_AI_CHIME_MAX_PX = TRAP_PLACE_PX + TRAP_BOX_PX + TRAP_TRIGGER_PX;

/**
 * True when Echo (`selfHero === CHIME_OWNER`) should plant slot 3 now: both flags on, the foe is not guarding (the ring is guardable),
 * no own Gust (the chime's trap kind) is live, and the foe is between ARCADE_AI_CHIME_MIN_PX and ARCADE_AI_CHIME_MAX_PX of self.
 * The caller still checks canPlant. The flags default to the constants (test seam).
 */
export function chimePlantWanted(
  selfHero: string | undefined, self: Aabb, opp: Aabb, oppGuarding: boolean, traps: readonly TrapView[],
  chimeFlag: boolean = RESONANCE_CHIME_ENABLED, aiFlag: boolean = ARCADE_AI_CHIME_ON,
): boolean {
  if (!chimeFlag || !aiFlag || selfHero !== CHIME_OWNER || oppGuarding) return false;
  if (traps.some((t) => t.own && t.kind === TrapKind.gust)) return false;
  const d = Math.max(Math.abs(opp.x + opp.w / 2 - (self.x + self.w / 2)), Math.abs(opp.y + opp.h / 2 - (self.y + self.h / 2)));
  return d >= ARCADE_AI_CHIME_MIN_PX && d <= ARCADE_AI_CHIME_MAX_PX;
}
