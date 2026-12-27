import { TRAP_BOX_PX, TRAP_TRIGGER_PX, TrapKind, TrapReason } from '../../../data/arcade-traps';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_WORLD_BASE, TRAP_STRIDE, TRAP_TABLE, TRAP_WORLD_MAX, TrapF, type SimState } from '../../state';

const slotBase = (slot: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE;

/** How far past its own box a minion's touch reaches, on every side. A Cleanse reaches exactly as far. */
export const MINION_TOUCH_REACH_PX = TRAP_TRIGGER_PX;

/** True when the rectangle (`x`, `y`, `w`, `h`) overlaps the box of a minion at (`tx`, `ty`) grown by `reach` px on every side. */
export function minionBoxOverlaps(tx: number, ty: number, reach: number, x: number, y: number, w: number, h: number): boolean {
  return x < tx + TRAP_BOX_PX + reach && tx - reach < x + w && y < ty + TRAP_BOX_PX + reach && ty - reach < y + h;
}

/**
 * Area and Charge damage to minions (minion-charge-area-kills-dark-1223, live since SIM_VERSION 184): every armed minion of the team opposing `team` whose box
 * (grown by `reach` px; 0 for attacks) overlaps the rectangle (`x`, `y`, `w`, `h`) loses `damage` (whole number, at least 1) of its hp (the slot's `armAt` holds -hp) and ends
 * `broken` (`trapTriggered`) at 0. Own-team and unarmed minions are skipped; with no minion planted nothing changes.
 * Arcade only (a zero-length `arcade` array returns at once). Integer maths. Returns true when it hit at least one minion.
 */
export function minionAreaHit(s: SimState, sink: EventSink, team: number, x: number, y: number, w: number, h: number, damage: number, reach = 0): boolean {
  const a = s.arcade;
  let hit = false;
  if (a.length === 0) return hit;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    if (a[b + TrapF.kind] !== TrapKind.minion || (a[b + TrapF.armAt] ?? 0) >= 0 || a[b + TrapF.team] === team) continue;
    const tx = a[b + TrapF.x] ?? 0;
    const ty = a[b + TrapF.y] ?? 0;
    if (!minionBoxOverlaps(tx, ty, reach, x, y, w, h)) continue;
    hit = true;
    const left = -(a[b + TrapF.armAt] ?? 0) - Math.max(1, Math.trunc(damage));
    if (left > 0) {
      a[b + TrapF.armAt] = -left;
      continue;
    }
    sink.emit(a[b + TrapF.owner] ?? 0, SimEventKind.trapTriggered, {
      slot, trap: TrapKind.minion, reason: TrapReason.broken, x: tx, y: ty, team: a[b + TrapF.team] ?? 0,
    });
    a.fill(0, b, b + TRAP_STRIDE);
  }
  return hit;
}
