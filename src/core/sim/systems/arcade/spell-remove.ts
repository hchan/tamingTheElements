import { REMOVE_RANGE } from '../../../data/arcade-magic';
import { TRAP_BOX_PX, TrapReason } from '../../../data/arcade-traps';
import { type EventSink } from '../../events';
import { TRAP_WORLD_MAX, TrapF } from '../../state';
import type { SimWorld } from '../../world';
import { removeTrapEntry, trapEntryBase } from './trap';

/**
 * Remove (design archon-magic.md decision 10, slice M5): destroys the nearest FOE trap-table entry (any kind) within
 * REMOVE_RANGE px Manhattan of the caster's centre. Entries are scanned in index order and only a strictly nearer one
 * replaces the best, so a tie goes to the lowest index. `removeTarget` is a pure check returning the slot, or -1 when
 * the cast is refused (no foe entry in range), so the caller spends nothing on a refusal.
 */
export function removeTarget(world: SimWorld, team: number, id: number): number {
  const s = world.state;
  // Centre to centre: the caster's box centre against the trap square's centre.
  const half = Math.trunc(TRAP_BOX_PX / 2);
  const cx = (s.x[id] ?? 0) + Math.trunc((s.w[id] ?? 0) / 2) - half;
  const cy = (s.y[id] ?? 0) + Math.trunc((s.h[id] ?? 0) / 2) - half;
  let best = -1;
  let bestD = REMOVE_RANGE + 1;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = trapEntryBase(slot);
    if ((s.arcade[b + TrapF.kind] ?? 0) === 0 || s.arcade[b + TrapF.team] === team) continue;
    const d = Math.abs((s.arcade[b + TrapF.x] ?? 0) - cx) + Math.abs((s.arcade[b + TrapF.y] ?? 0) - cy);
    if (d <= REMOVE_RANGE && d < bestD) {
      best = slot;
      bestD = d;
    }
  }
  return best;
}

/** Ends the trap `slot` (from `removeTarget`) with the normal `trapTriggered` doused event, no effect on anyone. */
export function applyRemove(world: SimWorld, sink: EventSink, slot: number): void {
  removeTrapEntry(world.state, sink, slot, TrapReason.doused);
}
