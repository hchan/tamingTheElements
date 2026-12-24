import { TRAP_BOX_PX, TrapKind, TrapReason } from '../../../data/arcade-traps';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_WORLD_BASE, TRAP_STRIDE, TRAP_TABLE, TRAP_WORLD_MAX, TrapF, type SimState } from '../../state';

const slotBase = (slot: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE;

/**
 * Area and Charge damage to minions (dark, minion-charge-area-kills-dark-1223): every armed minion of the team opposing `team` whose box
 * overlaps the rectangle (`x`, `y`, `w`, `h`) loses `damage` (whole number, at least 1) of its hp (the slot's `armAt` holds -hp) and ends
 * `broken` (`trapTriggered`) at 0. Own-team and unarmed minions are skipped; with no minion planted (the flag off) nothing changes.
 * Arcade only (a zero-length `arcade` array returns at once). Integer maths. Returns true when it hit at least one minion.
 */
export function minionAreaHit(s: SimState, sink: EventSink, team: number, x: number, y: number, w: number, h: number, damage: number): boolean {
  const a = s.arcade;
  let hit = false;
  if (a.length === 0) return hit;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    if (a[b + TrapF.kind] !== TrapKind.minion || (a[b + TrapF.armAt] ?? 0) >= 0 || a[b + TrapF.team] === team) continue;
    const tx = a[b + TrapF.x] ?? 0;
    const ty = a[b + TrapF.y] ?? 0;
    if (!(x < tx + TRAP_BOX_PX && tx < x + w && y < ty + TRAP_BOX_PX && ty < y + h)) continue;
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
